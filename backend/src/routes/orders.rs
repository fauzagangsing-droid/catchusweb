use axum::{
    body::Bytes,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use serde_json::{json, Value};

use super::Shared;
use crate::{
    error::{ApiError, ApiResult},
    js, quotes, session,
    supabase::Access,
    validate::is_uuid,
};

/// Maps database exceptions to messages safe to show to a customer. The first
/// match wins, so the order of these rules matters.
pub fn friendly_error(message: &str) -> String {
    const RULES: [(&[&str], &str); 16] = [
        (
            &["authentication required", "silakan masuk"],
            "Sesi Anda telah berakhir. Silakan masuk kembali.",
        ),
        (&["cart is empty"], "Keranjang Anda kosong."),
        (
            &["size must be selected"],
            "Pilih ukuran untuk setiap produk sebelum checkout.",
        ),
        (
            &["selected size is not available"],
            "Ukuran produk di keranjang sudah tidak tersedia. Periksa keranjang lalu coba lagi.",
        ),
        (
            &["no longer available"],
            "Produk di keranjang Anda sudah tidak tersedia.",
        ),
        (
            &["exceeds available stock", "jumlah produk melebihi stok"],
            "Jumlah produk melebihi stok yang tersedia. Periksa keranjang lalu coba lagi.",
        ),
        // An empty replacement passes the database message through.
        (&["voucher"], ""),
        (
            &["alasan penolakan"],
            "Alasan penolakan pembayaran wajib diisi.",
        ),
        (
            &["payment method is not configured"],
            "Metode pembayaran yang dipilih sedang tidak tersedia.",
        ),
        (
            &["shipping information"],
            "Lengkapi seluruh informasi pengiriman sebelum membuat pesanan.",
        ),
        (
            &["berat keranjang", "pilih ulang opsi"],
            "Keranjang berubah sejak ongkir dihitung. Pilih alamat dan kurir kembali.",
        ),
        (
            &["pilihan pengiriman", "alamat pengiriman"],
            "Alamat atau opsi pengiriman tidak valid. Silakan pilih kembali.",
        ),
        (
            &["status transition"],
            "Tindakan tersebut tidak sesuai dengan status pesanan saat ini.",
        ),
        (
            &["kurir", "nomor resi"],
            "Kurir dan nomor resi wajib diisi sebelum pesanan dikirim.",
        ),
        (
            &["informasi pengiriman"],
            "Informasi pengiriman hanya dapat disimpan saat pesanan sedang diproses.",
        ),
        (&[""], "Pesanan tidak dapat diproses. Silakan coba lagi."),
    ];
    let normalized = message.to_lowercase();
    let reply = RULES
        .iter()
        .find(|(needles, _)| needles.iter().any(|needle| normalized.contains(needle)))
        .map_or("", |(_, reply)| *reply);
    if reply.is_empty() { message } else { reply }.to_owned()
}

struct Checkout<'a> {
    address_id: &'a str,
    quote_token: &'a str,
    voucher_code: Option<&'a str>,
    payment_method: &'a str,
}

fn parse_checkout(body: &Value) -> Option<Checkout<'_>> {
    const FIELDS: [&str; 4] = [
        "addressId",
        "shippingQuoteToken",
        "voucherCode",
        "paymentMethod",
    ];
    let fields = body.as_object()?;
    if fields.keys().any(|key| !FIELDS.contains(&key.as_str())) {
        return None;
    }
    let voucher_code = match fields.get("voucherCode") {
        None => None,
        Some(value) => Some(value.as_str()?.trim()),
    };
    let checkout = Checkout {
        address_id: fields.get("addressId")?.as_str()?,
        quote_token: fields.get("shippingQuoteToken")?.as_str()?,
        voucher_code: voucher_code.filter(|code| !code.is_empty()),
        payment_method: fields.get("paymentMethod")?.as_str()?,
    };
    let valid = is_uuid(checkout.address_id)
        && (1..=4096).contains(&checkout.quote_token.len())
        && voucher_code.is_none_or(|code| js::len(code) <= 50)
        && ["qris", "dana", "bank_transfer"].contains(&checkout.payment_method);
    valid.then_some(checkout)
}

pub async fn create(State(app): Shared, headers: HeaderMap, body: Bytes) -> ApiResult {
    const INVALID: &str = "Permintaan checkout tidak valid.";
    session::check_origin(&app, &headers, INVALID)?;
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Sesi Anda telah berakhir. Silakan masuk kembali."))?;
    let body: Value = serde_json::from_slice(&body).map_err(|_| ApiError::new(400, INVALID))?;
    let checkout = parse_checkout(&body)
        .ok_or_else(|| ApiError::new(400, "Lengkapi seluruh data checkout."))?;

    let api_key = app.config.apico_api_key.as_deref().ok_or_else(|| {
        tracing::error!("APICO_API_KEY is not configured");
        ApiError::new(500, friendly_error(""))
    })?;
    let quote = quotes::verify(api_key, checkout.quote_token)
        .filter(|quote| quote.user_id == user.id)
        .ok_or_else(|| {
            ApiError::new(
                400,
                "Opsi pengiriman telah kedaluwarsa. Pilih kurir kembali.",
            )
        })?;

    app.supabase
        .from(user.access(), "shipping_addresses")
        .select("id,village_code")
        .eq("id", checkout.address_id)
        .eq("user_id", &user.id)
        .maybe_one()
        .await
        .ok()
        .flatten()
        .filter(|address| address["village_code"] == quote.destination_village_code)
        .ok_or_else(|| ApiError::new(400, "Alamat pengiriman tidak valid."))?;

    let order = app
        .supabase
        .rpc(
            Access::Service,
            "place_order_with_shipping",
            json!({
                "p_user_id": user.id,
                "p_payment_method": checkout.payment_method,
                "p_address_id": checkout.address_id,
                "p_courier_code": quote.courier_code,
                "p_courier_name": quote.courier_name,
                "p_shipping_cost": js::number(quote.shipping_cost),
                "p_shipping_estimation": quote.estimation,
                "p_shipping_weight": js::number(quote.weight),
                "p_destination_village_code": quote.destination_village_code,
                "p_voucher_code": checkout.voucher_code,
            }),
        )
        .await
        .map_err(|error| ApiError::new(400, friendly_error(&error.message)))?;
    let (Some(order_id), Some(order_number)) =
        (order["id"].as_str(), order["order_number"].as_str())
    else {
        return Err(ApiError::new(400, friendly_error("")));
    };

    if let Some(message_id) = app.discord.create(&order).await {
        // `Query` logs a failure; the order itself is already placed.
        let _ = app
            .supabase
            .update(
                Access::Service,
                "orders",
                json!({ "discord_message_id": message_id }),
            )
            .eq("id", order_id)
            .eq("user_id", &user.id)
            .param("discord_message_id", "is.null")
            .rows()
            .await;
    }
    let body = Json(json!({ "orderNumber": order_number }));
    Ok((StatusCode::CREATED, body).into_response())
}

/// The path segment is an order number here, unlike the sibling routes.
pub async fn mark_paid(
    State(app): Shared,
    Path(order_number): Path<String>,
    headers: HeaderMap,
) -> ApiResult {
    session::check_origin(&app, &headers, "Permintaan pembayaran tidak valid.")?;
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Sesi Anda telah berakhir. Silakan masuk kembali."))?;
    let order = app
        .supabase
        .rpc(
            user.access(),
            "mark_order_paid",
            json!({ "p_order_number": order_number }),
        )
        .await
        .map_err(|error| ApiError::new(400, friendly_error(&error.message)))?;
    if order.is_null() {
        return Err(ApiError::new(400, friendly_error("")));
    }
    app.discord.update(&order).await;
    Ok(Json(json!({ "success": true })).into_response())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_database_errors() {
        assert_eq!(friendly_error("Cart is empty."), "Keranjang Anda kosong.");
        assert_eq!(friendly_error("Voucher habis."), "Voucher habis.");
        assert_eq!(
            friendly_error("relation secret does not exist"),
            "Pesanan tidak dapat diproses. Silakan coba lagi."
        );
        assert_eq!(friendly_error(""), friendly_error("unknown"));
    }

    #[test]
    fn checkout_is_strict() {
        let mut body = json!({
            "addressId": "7f9c24e8-3b12-4fef-91e0-5d6a3c0b2a11",
            "shippingQuoteToken": "t",
            "paymentMethod": "qris",
        });
        assert!(parse_checkout(&body).is_some());
        body["voucherCode"] = json!("  ");
        assert_eq!(parse_checkout(&body).unwrap().voucher_code, None);
        body["voucherCode"] = Value::Null;
        assert!(parse_checkout(&body).is_none());
        body["voucherCode"] = json!("A");
        body["total"] = json!(1);
        assert!(parse_checkout(&body).is_none());
    }
}
