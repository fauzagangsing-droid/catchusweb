use std::collections::HashMap;

use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use serde_json::{json, Value};

use super::Shared;
use crate::{
    error::{ApiError, ApiResult},
    js, session,
    supabase::Access,
    validate, App,
};

fn product_not_found() -> ApiError {
    ApiError::new(404, "Produk tidak ditemukan.")
}

fn review_not_found() -> ApiError {
    ApiError::new(404, "Review tidak ditemukan.")
}

fn invalid_review() -> ApiError {
    ApiError::new(400, "Review tidak valid.")
}

/// The latest paid order of this user that contains the product.
async fn purchase(app: &App, product_id: &str, user_id: &str) -> Option<String> {
    let rows = app
        .supabase
        .from(Access::Service, "order_items")
        .select("order_id,orders!inner(user_id,payment_status,created_at)")
        .eq("product_id", product_id)
        .eq("orders.user_id", user_id)
        .eq("orders.payment_status", "paid")
        .param("order", "created_at.desc")
        .param("limit", "1")
        .rows()
        .await
        .ok()?;
    rows.first()?["order_id"].as_str().map(str::to_owned)
}

pub async fn list(
    State(app): Shared,
    Path(product_id): Path<String>,
    Query(params): Query<HashMap<String, String>>,
    headers: HeaderMap,
) -> ApiResult {
    if !validate::is_uuid(&product_id) {
        return Err(product_not_found());
    }
    let user = session::customer(&app, &headers).await;
    app.supabase
        .from(Access::Service, "products")
        .select("id")
        .eq("id", &product_id)
        .param("status", "in.(active,out_of_stock)")
        .maybe_one()
        .await
        .ok()
        .flatten()
        .ok_or_else(product_not_found)?;

    let order = match params.get("sort").map(String::as_str) {
        Some("highest") => "rating.desc,created_at.desc",
        Some("lowest") => "rating.asc,created_at.desc",
        _ => "created_at.desc",
    };
    let rows = app
        .supabase
        .from(Access::Service, "product_reviews")
        .select("id,product_id,user_id,rating,review,images,created_at,updated_at")
        .eq("product_id", &product_id)
        .param("order", order)
        .rows()
        .await
        .map_err(|_| ApiError::new(500, "Review tidak dapat dimuat."))?;

    let is_own = |row: &Value| user.as_ref().is_some_and(|user| row["user_id"] == user.id);
    let can_review = match &user {
        Some(user) if !rows.iter().any(is_own) => {
            purchase(&app, &product_id, &user.id).await.is_some()
        }
        _ => false,
    };
    let total: f64 = rows.iter().filter_map(|row| row["rating"].as_f64()).sum();
    let average = total / rows.len().max(1) as f64;
    let reviews: Vec<Value> = rows
        .iter()
        .map(|row| {
            json!({
                "id": row["id"],
                "product_id": row["product_id"],
                "rating": row["rating"],
                "review": row["review"],
                "images": row["images"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"],
                "reviewerName": "Pembeli terverifikasi",
                "isOwn": is_own(row),
            })
        })
        .collect();
    Ok(Json(json!({
        "averageRating": js::number(js::to_fixed(average, 1)),
        "reviewCount": rows.len(),
        "canReview": can_review,
        "reviews": reviews,
    }))
    .into_response())
}

pub async fn create(
    State(app): Shared,
    Path(product_id): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> ApiResult {
    session::check_origin(&app, &headers, "Permintaan review tidak valid.")?;
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Silakan masuk untuk memberi review."))?;
    if !validate::is_uuid(&product_id) {
        return Err(product_not_found());
    }
    let mut row = validate::review(&body).ok_or_else(invalid_review)?;
    let order_id = purchase(&app, &product_id, &user.id).await.ok_or_else(|| {
        ApiError::new(
            403,
            "Hanya pembeli terverifikasi yang dapat memberi review.",
        )
    })?;
    row["product_id"] = json!(product_id);
    row["user_id"] = json!(user.id);
    row["order_id"] = json!(order_id);

    let review = app
        .supabase
        .insert(Access::Service, "product_reviews", row)
        .select("*")
        .one()
        .await
        .map_err(|error| match error.code.as_str() {
            "23505" => ApiError::new(409, "Produk ini sudah pernah Anda review."),
            _ => ApiError::new(500, "Review tidak dapat disimpan."),
        })?;
    Ok((StatusCode::CREATED, Json(json!({ "review": review }))).into_response())
}

async fn owner(app: &App, headers: &HeaderMap, review_id: &str) -> ApiResult<String> {
    session::check_origin(app, headers, "Permintaan tidak valid.")?;
    let user = session::customer(app, headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Silakan masuk kembali."))?;
    if !validate::is_uuid(review_id) {
        return Err(review_not_found());
    }
    Ok(user.id)
}

pub async fn update(
    State(app): Shared,
    Path(review_id): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> ApiResult {
    let user_id = owner(&app, &headers, &review_id).await?;
    let row = validate::review(&body).ok_or_else(invalid_review)?;
    let review = app
        .supabase
        .update(Access::Service, "product_reviews", row)
        .eq("id", &review_id)
        .eq("user_id", &user_id)
        .select("*")
        .one()
        .await
        .map_err(|_| review_not_found())?;
    Ok(Json(json!({ "review": review })).into_response())
}

pub async fn remove(
    State(app): Shared,
    Path(review_id): Path<String>,
    headers: HeaderMap,
) -> ApiResult {
    let user_id = owner(&app, &headers, &review_id).await?;
    app.supabase
        .delete(Access::Service, "product_reviews")
        .eq("id", &review_id)
        .eq("user_id", &user_id)
        .select("id")
        .one()
        .await
        .map_err(|_| review_not_found())?;
    Ok(Json(json!({ "success": true })).into_response())
}
