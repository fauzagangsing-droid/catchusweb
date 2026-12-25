mod account;
mod admin;
mod orders;
mod payment_proof;
mod reviews;
mod shipping;
mod vouchers;

use std::sync::Arc;

use axum::{
    extract::DefaultBodyLimit,
    http::{header, HeaderValue},
    middleware::map_response,
    response::Response,
    routing::{delete, get, patch, post},
    Router,
};

use crate::App;

type Shared = axum::extract::State<Arc<App>>;

const JSON_LIMIT: usize = 256 * 1024;
/// Above the 5 MB image limit so oversized images get the specific message.
const UPLOAD_LIMIT: usize = 10 * 1024 * 1024;

pub fn router(app: Arc<App>) -> Router {
    Router::new()
        .route("/api/account", delete(account::remove))
        .route("/api/auth/reset-password", post(account::reset_password))
        .route(
            "/api/admin/orders/{order_id}",
            get(admin::proof).patch(admin::update),
        )
        .route("/api/orders", post(orders::create))
        .route("/api/orders/{id}/paid", post(orders::mark_paid))
        .route(
            "/api/orders/{id}/payment-proof",
            get(payment_proof::show)
                .post(payment_proof::upload)
                .layer(DefaultBodyLimit::max(UPLOAD_LIMIT)),
        )
        .route(
            "/api/products/{product_id}/reviews",
            get(reviews::list).post(reviews::create),
        )
        .route(
            "/api/reviews/{review_id}",
            patch(reviews::update).delete(reviews::remove),
        )
        .route("/api/regions/provinces", get(shipping::provinces))
        .route("/api/regions/cities", get(shipping::cities))
        .route("/api/regions/districts", get(shipping::districts))
        .route("/api/regions/villages", get(shipping::villages))
        .route("/api/shipping/regions", get(shipping::regions))
        .route(
            "/api/shipping/addresses",
            get(shipping::list_addresses).post(shipping::create_address),
        )
        .route(
            "/api/shipping/addresses/{address_id}",
            patch(shipping::update_address).delete(shipping::delete_address),
        )
        .route("/api/shipping/quote", post(shipping::quote))
        .route("/api/vouchers/validate", post(vouchers::validate))
        .route("/health", get(|| async { "ok" }))
        .layer(DefaultBodyLimit::max(JSON_LIMIT))
        .layer(map_response(no_store))
        .with_state(app)
}

/// Responses are per-user; nothing in between may cache them by default.
async fn no_store(mut response: Response) -> Response {
    response
        .headers_mut()
        .entry(header::CACHE_CONTROL)
        .or_insert(HeaderValue::from_static("private, no-store"));
    response
}
