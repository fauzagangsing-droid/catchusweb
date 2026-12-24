use std::collections::HashMap;

use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use serde_json::{json, Value};
use unicode_normalization::UnicodeNormalization;

use super::Shared;
use crate::{
    apico::Level,
    error::{ApiError, ApiResult},
    js,
    quotes::{self, Quote},
    session::{self, Customer},
    validate, App,
};

const DEFAULT_WEIGHT_KG: f64 = 0.3;
const REGION_CACHE: &str = "private, max-age=300, stale-while-revalidate=86400";

type Params = Query<HashMap<String, String>>;

async fn signed_in(app: &App, headers: &HeaderMap) -> ApiResult<Customer> {
    session::customer(app, headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Silakan masuk kembali."))
}

fn cacheable(body: Value) -> Response {
    let mut response = Json(body).into_response();
    response.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static(REGION_CACHE),
    );
    response
}

/// Shared by `/api/regions/*`, whose failures use a wider envelope.
async fn region_list(
    app: &App,
    headers: &HeaderMap,
    level: Level,
    parent: Option<&String>,
    code_lengths: std::ops::RangeInclusive<usize>,
) -> Response {
    let load = async {
        signed_in(app, headers).await?;
        let parent = parent.map(|code| code.trim()).unwrap_or("");
        if level != Level::Province
            && !(code_lengths.contains(&parent.len()) && validate::DIGITS.is_match(parent))
        {
            return Err(ApiError::new(400, "Kode wilayah induk tidak valid."));
        }
        app.apico.regions(level, Some(parent)).await
    };
    match load.await {
        Ok(regions) => cacheable(json!({ "success": true, "data": regions, "regions": regions })),
        Err(error) => {
            let body = json!({
                "success": false, "data": [], "regions": [], "error": error.message,
            });
            let mut response = (error.status, Json(body)).into_response();
            if let Some(value) = error.retry_after {
                response.headers_mut().insert(header::RETRY_AFTER, value);
            }
            response
        }
    }
}

pub async fn provinces(State(app): Shared, headers: HeaderMap) -> Response {
    region_list(&app, &headers, Level::Province, None, 0..=0).await
}

pub async fn cities(State(app): Shared, Query(q): Params, headers: HeaderMap) -> Response {
    region_list(&app, &headers, Level::City, q.get("province_code"), 2..=2).await
}

pub async fn districts(State(app): Shared, Query(q): Params, headers: HeaderMap) -> Response {
    region_list(&app, &headers, Level::District, q.get("city_code"), 4..=4).await
}

pub async fn villages(State(app): Shared, Query(q): Params, headers: HeaderMap) -> Response {
    region_list(
        &app,
        &headers,
        Level::Village,
        q.get("district_code"),
        6..=7,
    )
    .await
}

pub async fn regions(State(app): Shared, Query(params): Params, headers: HeaderMap) -> ApiResult {
    signed_in(&app, &headers).await?;
    let level = match params.get("level").map(String::as_str) {
        Some("province") => Level::Province,
        Some("city") => Level::City,
        Some("district") => Level::District,
        Some("village") => Level::Village,
        _ => return Err(ApiError::new(400, "Tingkat wilayah tidak valid.")),
    };
    let parent = params.get("parentCode").map(|code| code.trim());
    let regions = app.apico.regions(level, parent).await?;
    Ok(cacheable(json!({ "regions": regions })))
}

/// Validates an address and fills in region names from the village code, so
/// clients cannot submit a region that does not match the shipping price.
async fn normalize_address(app: &App, body: &Value) -> ApiResult<Value> {
    let bad = |message: &str| Err(ApiError::new(400, message));
    if !body.is_object() && !body.is_array() {
        return bad("Data alamat tidak valid.");
    }
    let field = |key: &str| body[key].as_str().unwrap_or("").trim();
    let (recipient, phone, postal_code, address, label) = (
        field("recipient_name"),
        field("phone"),
        field("postal_code"),
        field("full_address"),
        field("label"),
    );
    if js::len(recipient) < 2 {
        return bad("Nama penerima wajib diisi.");
    }
    if !validate::PHONE.is_match(phone) {
        return bad("Nomor telepon tidak valid.");
    }
    if js::len(address) < 8 {
        return bad("Alamat lengkap wajib diisi.");
    }
    if !validate::POSTAL_CODE.is_match(postal_code) {
        return bad("Kode pos tidak valid.");
    }
    if !["home", "office", "other"].contains(&label) {
        return bad("Label alamat tidak valid.");
    }
    let village = app.apico.village(field("village_code")).await?;
    if village.is_courier_supported == Some(false) {
        return bad("Kelurahan ini belum didukung oleh layanan kurir.");
    }
    Ok(json!({
        "recipient_name": recipient,
        "phone": phone,
        "postal_code": postal_code,
        "full_address": address,
        "label": label,
        "province_code": village.province_code,
        "province_name": village.province_name,
        "city_code": village.city_code,
        "city_name": village.city_name,
        "district_code": village.district_code,
        "district_name": village.district_name,
        "village_code": village.code,
        "village_name": village.name,
        "is_default": body["is_default"] == true,
    }))
}

const INVALID_ADDRESS_REQUEST: &str = "Permintaan alamat tidak valid.";

pub async fn list_addresses(State(app): Shared, headers: HeaderMap) -> ApiResult {
    let user = signed_in(&app, &headers).await?;
    let addresses = app
        .supabase
        .from(user.access(), "shipping_addresses")
        .select("*")
        .param("order", "is_default.desc,created_at.asc")
        .rows()
        .await
        .map_err(|_| ApiError::new(500, "Alamat tidak dapat dimuat."))?;
    Ok(Json(json!({ "addresses": addresses })).into_response())
}

pub async fn create_address(State(app): Shared, headers: HeaderMap, body: Bytes) -> ApiResult {
    let failed = || ApiError::new(400, "Alamat tidak dapat disimpan.");
    session::check_origin(&app, &headers, INVALID_ADDRESS_REQUEST)?;
    let user = signed_in(&app, &headers).await?;
    let body: Value = serde_json::from_slice(&body).map_err(|_| failed())?;
    let mut row = normalize_address(&app, &body).await?;
    row["user_id"] = json!(user.id);
    let address = app
        .supabase
        .insert(user.access(), "shipping_addresses", row)
        .select("*")
        .one()
        .await
        .map_err(|_| failed())?;
    Ok((StatusCode::CREATED, Json(json!({ "address": address }))).into_response())
}

pub async fn update_address(
    State(app): Shared,
    Path(address_id): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> ApiResult {
    let failed = || ApiError::new(400, "Alamat tidak dapat diperbarui.");
    session::check_origin(&app, &headers, INVALID_ADDRESS_REQUEST)?;
    let user = signed_in(&app, &headers).await?;
    let body: Value = serde_json::from_slice(&body).map_err(|_| failed())?;
    let row = normalize_address(&app, &body).await?;
    let address = app
        .supabase
        .update(user.access(), "shipping_addresses", row)
        .eq("id", &address_id)
        .eq("user_id", &user.id)
        .select("*")
        .one()
        .await
        .map_err(|_| failed())?;
    Ok(Json(json!({ "address": address })).into_response())
}

pub async fn delete_address(
    State(app): Shared,
    Path(address_id): Path<String>,
    headers: HeaderMap,
) -> ApiResult {
    session::check_origin(&app, &headers, INVALID_ADDRESS_REQUEST)?;
    let user = signed_in(&app, &headers).await?;
    app.supabase
        .delete(user.access(), "shipping_addresses")
        .eq("id", &address_id)
        .eq("user_id", &user.id)
        .rows()
        .await
        .map_err(|_| ApiError::new(400, "Alamat tidak dapat dihapus."))?;
    Ok(Json(json!({ "success": true })).into_response())
}

/// Catchus offers JNE and J&T express delivery only. Cargo is rejected first
/// because some cargo products reuse the parent brand code (for example
/// `jne`) and would otherwise pass the brand check.
fn allowed_courier(code: &str, name: &str) -> Option<&'static str> {
    let compact = |value: &str| -> String {
        value
            .nfkd()
            .flat_map(char::to_lowercase)
            .filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
            .collect()
    };
    let (code, name) = (compact(code), compact(name));
    let identity = format!("{code}{name}");
    if ["cargo", "trucking", "freight"]
        .iter()
        .any(|word| identity.contains(word))
        || code.contains("jtr")
    {
        return None;
    }
    if ["jne", "jneexpress"].contains(&code.as_str())
        || name.starts_with("jne")
        || name.contains("jalurnugrahaekakurir")
    {
        return Some("JNE Express");
    }
    let jnt_codes = [
        "jnt",
        "jt",
        "jntexpress",
        "jtexpress",
        "jandt",
        "jandtexpress",
    ];
    let jnt_names = ["jnt", "jtexpress", "jandt"];
    (jnt_codes.contains(&code.as_str()) || jnt_names.iter().any(|p| name.starts_with(p)))
        .then_some("J&T Express")
}

pub async fn quote(State(app): Shared, headers: HeaderMap, body: Bytes) -> ApiResult {
    let empty_cart = || ApiError::new(400, "Keranjang Anda kosong.");
    session::check_origin(&app, &headers, "Permintaan ongkir tidak valid.")?;
    let user = signed_in(&app, &headers).await?;
    let body: Value = serde_json::from_slice(&body).unwrap_or(Value::Null);
    let address_id = body["addressId"]
        .as_str()
        .filter(|id| !id.is_empty())
        .ok_or_else(|| ApiError::new(400, "Pilih alamat pengiriman."))?;

    let (address, cart) = tokio::join!(
        app.supabase
            .from(user.access(), "shipping_addresses")
            .select("id,village_code")
            .eq("id", address_id)
            .maybe_one(),
        app.supabase
            .from(user.access(), "carts")
            .select("id")
            .eq("user_id", &user.id)
            .maybe_one(),
    );
    let address = address
        .ok()
        .flatten()
        .ok_or_else(|| ApiError::new(404, "Alamat tidak ditemukan."))?;
    let cart = cart.ok().flatten().ok_or_else(empty_cart)?;
    let village_code = address["village_code"].as_str().unwrap_or("");

    let rows = app
        .supabase
        .from(user.access(), "cart_items")
        .select("quantity,product:products(weight,status)")
        .eq("cart_id", cart["id"].as_str().unwrap_or(""))
        .rows()
        .await
        .map_err(|_| empty_cart())?;
    if rows.is_empty() {
        return Err(empty_cart());
    }
    if rows.iter().any(|row| row["product"]["status"] != "active") {
        return Err(ApiError::new(400, "Ada produk yang sudah tidak tersedia."));
    }
    let total: f64 = rows
        .iter()
        .map(|row| {
            let weight = row["product"]["weight"]
                .as_f64()
                .filter(|weight| *weight >= 0.0)
                .unwrap_or(DEFAULT_WEIGHT_KG);
            weight * row["quantity"].as_f64().unwrap_or(0.0)
        })
        .sum();
    let weight = js::to_fixed(total.max(DEFAULT_WEIGHT_KG), 3);

    let couriers = app.apico.couriers(village_code, weight).await?;
    let api_key = app.config.apico_api_key.as_deref().unwrap_or_default();
    let options: Vec<Value> = couriers
        .into_iter()
        .filter_map(|courier| {
            let name = allowed_courier(&courier.code, &courier.name)?;
            let token = quotes::sign(
                api_key,
                Quote {
                    user_id: user.id.clone(),
                    destination_village_code: village_code.to_owned(),
                    weight,
                    courier_code: courier.code.clone(),
                    courier_name: name.to_owned(),
                    shipping_cost: courier.cost,
                    estimation: courier.estimation.clone(),
                },
            );
            Some(json!({
                "courierCode": courier.code,
                "courierName": name,
                "cost": js::number(courier.cost),
                "estimation": courier.estimation,
                "weight": js::number(courier.weight),
                "quoteToken": token,
            }))
        })
        .collect();
    if options.is_empty() {
        return Err(ApiError::new(
            404,
            "Tidak ada layanan kurir untuk alamat ini.",
        ));
    }
    Ok(Json(json!({
        "destinationVillageCode": village_code,
        "weight": js::number(weight),
        "options": options,
    }))
    .into_response())
}

#[cfg(test)]
mod tests {
    use super::allowed_courier;

    #[test]
    fn filters_couriers() {
        assert_eq!(allowed_courier("JNE", "JNE Reguler"), Some("JNE Express"));
        assert_eq!(allowed_courier("J&T", "J&T Express"), Some("J&T Express"));
        assert_eq!(allowed_courier("x", "J&T Express"), Some("J&T Express"));
        assert_eq!(allowed_courier("jne", "JNE Cargo"), None);
        assert_eq!(allowed_courier("JTR", "JNE Trucking"), None);
        assert_eq!(allowed_courier("sicepat", "SiCepat"), None);
    }
}
