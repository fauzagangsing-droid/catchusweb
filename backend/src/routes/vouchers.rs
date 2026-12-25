use axum::{body::Bytes, extract::State, http::HeaderMap, response::IntoResponse, Json};
use chrono::{DateTime, Utc};
use serde_json::{json, Value};

use super::Shared;
use crate::{
    error::{ApiError, ApiResult},
    js, session,
    supabase::Access,
};

fn parse_code(body: &[u8]) -> Option<String> {
    let body: Value = serde_json::from_slice(body).ok()?;
    let fields = body.as_object()?;
    // Accepted for compatibility with the checkout client, never trusted.
    if let Some(subtotal) = fields.get("subtotal") {
        subtotal.as_f64().filter(|subtotal| *subtotal >= 0.0)?;
    }
    let code = fields.get("code")?.as_str()?.trim();
    (1..=50).contains(&js::len(code)).then(|| code.to_owned())
}

/// Case-insensitive exact match. Wildcards are escaped so that a customer
/// cannot discover codes with patterns; PostgREST offers no escape for `*`.
fn exact_ilike(code: &str) -> Option<String> {
    if code.contains('*') {
        return None;
    }
    let mut pattern = String::from("ilike.");
    for c in code.chars() {
        if matches!(c, '%' | '_' | '\\') {
            pattern.push('\\');
        }
        pattern.push(c);
    }
    Some(pattern)
}

fn date(value: &Value) -> Option<DateTime<Utc>> {
    DateTime::parse_from_rfc3339(value.as_str()?)
        .ok()
        .map(|date| date.to_utc())
}

/// Returns the discount for `subtotal`, or why the voucher cannot be used.
fn discount(voucher: &Value, subtotal: f64, now: DateTime<Utc>) -> ApiResult<f64> {
    let bad = |message: String| Err(ApiError::new(400, message));
    let amount = |key: &str| voucher[key].as_f64();
    if voucher["is_active"] != true {
        return Err(ApiError::new(404, "Voucher tidak aktif."));
    }
    if date(&voucher["starts_at"]).is_some_and(|start| start > now) {
        return bad("Voucher belum berlaku.".into());
    }
    if date(&voucher["expires_at"]).is_some_and(|end| end <= now) {
        return bad("Voucher sudah kedaluwarsa.".into());
    }
    if amount("usage_limit").is_some_and(|limit| amount("used_count").unwrap_or(0.0) >= limit) {
        return bad("Batas penggunaan voucher telah tercapai.".into());
    }
    let minimum = amount("minimum_purchase").unwrap_or(0.0);
    if subtotal < minimum {
        return bad(format!(
            "Minimum pembelian voucher adalah {}.",
            js::rupiah(minimum)
        ));
    }

    let value = amount("value").unwrap_or(0.0);
    let discount = if voucher["type"] == "percentage" {
        subtotal * value / 100.0
    } else {
        value
    };
    let capped = discount
        .min(amount("maximum_discount").unwrap_or(f64::INFINITY))
        .min(subtotal);
    Ok(js::round(capped * 100.0) / 100.0)
}

pub async fn validate(State(app): Shared, headers: HeaderMap, body: Bytes) -> ApiResult {
    session::check_origin(&app, &headers, "Permintaan voucher tidak valid.")?;
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Silakan masuk kembali."))?;
    let code = parse_code(&body).ok_or_else(|| ApiError::new(400, "Kode voucher tidak valid."))?;

    let cart = app
        .supabase
        .from(user.access(), "carts")
        .select("id")
        .eq("user_id", &user.id)
        .maybe_one()
        .await
        .ok()
        .flatten()
        .ok_or_else(|| ApiError::new(400, "Keranjang Anda kosong."))?;
    let rows = app
        .supabase
        .from(user.access(), "cart_items")
        .select("quantity,product:products(price,status)")
        .eq("cart_id", cart["id"].as_str().unwrap_or(""))
        .rows()
        .await
        .unwrap_or_default();
    if rows.is_empty() || rows.iter().any(|row| row["product"]["status"] != "active") {
        return Err(ApiError::new(
            400,
            "Keranjang berubah. Muat ulang halaman checkout.",
        ));
    }
    let subtotal: f64 = rows
        .iter()
        .map(|row| {
            row["product"]["price"].as_f64().unwrap_or(0.0)
                * row["quantity"].as_f64().unwrap_or(0.0)
        })
        .sum();

    let voucher = match exact_ilike(&code) {
        Some(pattern) => app
            .supabase
            .from(Access::Service, "vouchers")
            .select("*")
            .param("code", pattern)
            .maybe_one()
            .await
            .ok()
            .flatten(),
        None => None,
    }
    .unwrap_or(Value::Null);
    let discount = discount(&voucher, subtotal, Utc::now())?;
    Ok(Json(json!({ "code": voucher["code"], "discount": js::number(discount) })).into_response())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escapes_wildcards() {
        assert_eq!(
            exact_ilike("HEMAT_10%").as_deref(),
            Some(r"ilike.HEMAT\_10\%")
        );
        assert_eq!(exact_ilike("H*"), None);
    }

    #[test]
    fn computes_discounts() {
        let mut voucher = json!({
            "is_active": true, "type": "percentage", "value": 10,
            "minimum_purchase": 100000, "maximum_discount": 15000,
            "usage_limit": 5, "used_count": 4,
        });
        let now = Utc::now();
        assert_eq!(discount(&voucher, 123456.0, now).unwrap(), 12345.6);
        assert_eq!(discount(&voucher, 900000.0, now).unwrap(), 15000.0);
        assert_eq!(
            discount(&voucher, 5.0, now).unwrap_err().message,
            "Minimum pembelian voucher adalah Rp 100.000."
        );
        voucher["used_count"] = json!(5);
        assert!(discount(&voucher, 123456.0, now).is_err());
        voucher["used_count"] = json!(0);
        voucher["expires_at"] = json!("2020-01-01T00:00:00+00:00");
        assert!(discount(&voucher, 123456.0, now).is_err());
        assert!(discount(&Value::Null, 1.0, now).is_err());
    }
}
