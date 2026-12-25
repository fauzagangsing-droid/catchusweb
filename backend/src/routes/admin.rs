use axum::{
    body::Bytes,
    extract::{Path, State},
    http::HeaderMap,
    response::IntoResponse,
    Json,
};
use serde_json::{json, Value};

use super::{orders::friendly_error, Shared};
use crate::{
    error::{ApiError, ApiResult},
    session,
    supabase::Access,
};

const ACTIONS: [&str; 6] = [
    "approve_payment",
    "reject_payment",
    "mark_processing",
    "mark_shipped",
    "mark_completed",
    "cancel_order",
];

const SHIPPING_STATUSES: [&str; 6] = [
    "pending",
    "ready_to_ship",
    "shipped",
    "delivered",
    "returned",
    "cancelled",
];

fn unauthorized() -> ApiError {
    ApiError::new(401, "Akses admin diperlukan.")
}

/// Trimmed text, or null when it is missing or blank.
fn optional_text(value: &Value) -> Option<&str> {
    value
        .as_str()
        .map(str::trim)
        .filter(|text| !text.is_empty())
}

pub async fn proof(
    State(app): Shared,
    Path(order_id): Path<String>,
    headers: HeaderMap,
) -> ApiResult {
    let token = session::admin(&app, &headers)
        .await
        .ok_or_else(unauthorized)?;
    let order = app
        .supabase
        .from(Access::User(&token), "orders")
        .select("id,payment_proof_url")
        .eq("id", &order_id)
        .maybe_one()
        .await
        .ok()
        .flatten()
        .ok_or_else(|| ApiError::new(404, "Pesanan tidak ditemukan."))?;
    let Some(path) = optional_text(&order["payment_proof_url"]) else {
        return Ok(Json(json!({ "url": null })).into_response());
    };
    let url = app
        .supabase
        .signed_url("payment-proofs", path, 600)
        .await
        .map_err(|_| ApiError::new(500, "Bukti tidak dapat dimuat."))?;
    Ok(Json(json!({ "url": url })).into_response())
}

pub async fn update(
    State(app): Shared,
    Path(order_id): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> ApiResult {
    session::check_origin(&app, &headers, "Permintaan admin tidak valid.")?;
    let token = session::admin(&app, &headers)
        .await
        .ok_or_else(unauthorized)?;

    let body: Value = serde_json::from_slice(&body).unwrap_or(Value::Null);
    let action = body["action"].as_str().unwrap_or("");
    let (function, args) = if action == "save_shipping" {
        let status = body["shippingStatus"]
            .as_str()
            .filter(|status| SHIPPING_STATUSES.contains(status));
        let (Some(status), true) = (status, body["trackingNumber"].is_string()) else {
            return Err(ApiError::new(400, "Informasi pengiriman tidak valid."));
        };
        (
            "admin_save_order_shipping",
            json!({
                "p_order_id": order_id,
                "p_tracking_number": optional_text(&body["trackingNumber"]),
                "p_shipping_status": status,
            }),
        )
    } else if ACTIONS.contains(&action) {
        (
            "admin_update_order",
            json!({
                "p_order_id": order_id,
                "p_action": action,
                "p_rejection_reason": optional_text(&body["rejectionReason"]),
            }),
        )
    } else {
        return Err(ApiError::new(400, "Tindakan pesanan tidak valid."));
    };

    let order = app
        .supabase
        .rpc(Access::User(&token), function, args)
        .await
        .map_err(|error| ApiError::new(400, friendly_error(&error.message)))?;
    if order.is_null() {
        return Err(ApiError::new(400, friendly_error("")));
    }
    app.discord.update(&order).await;
    Ok(Json(json!({ "order": order })).into_response())
}
