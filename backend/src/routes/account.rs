use axum::{
    body::Bytes,
    extract::State,
    http::{header, HeaderMap},
    response::IntoResponse,
    Json,
};
use serde_json::{json, Value};

use super::Shared;
use crate::{
    error::{ApiError, ApiResult},
    session::{self, RECOVERY_COOKIE},
    validate,
};

fn check_action(headers: &HeaderMap, action: &str, message: &str) -> ApiResult<()> {
    match headers.get("x-catchus-action") {
        Some(value) if value == action => Ok(()),
        _ => Err(ApiError::new(403, message)),
    }
}

pub async fn remove(State(app): Shared, headers: HeaderMap) -> ApiResult {
    const INVALID: &str = "Invalid account deletion request.";
    session::check_origin(&app, &headers, INVALID)?;
    check_action(&headers, "delete-account", INVALID)?;
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Your session has expired. Please sign in again."))?;

    let avatars = app
        .supabase
        .list_objects("avatars", &user.id)
        .await
        .unwrap_or_default();
    if !avatars.is_empty() {
        app.supabase.remove_objects("avatars", &avatars).await;
    }
    app.supabase
        .delete_user(&user.id)
        .await
        .map_err(|_| ApiError::new(500, "Unable to delete your account right now."))?;
    app.supabase.sign_out(&user.token).await;

    let mut response = Json(json!({ "success": true })).into_response();
    for cookie in session::expired_session(&app, &headers) {
        response.headers_mut().append(header::SET_COOKIE, cookie);
    }
    Ok(response)
}

pub async fn reset_password(State(app): Shared, headers: HeaderMap, body: Bytes) -> ApiResult {
    const INVALID: &str = "Invalid password reset request.";
    session::check_origin(&app, &headers, INVALID)?;
    check_action(&headers, "reset-password", INVALID)?;

    let expired = || ApiError::new(401, "This reset link has expired or is invalid.");
    if session::cookie(&headers, RECOVERY_COOKIE).as_deref() != Some("1") {
        return Err(expired());
    }
    let body: Value = serde_json::from_slice(&body).unwrap_or(Value::Null);
    let password = body["password"].as_str().unwrap_or("");
    validate::password(password).map_err(|message| ApiError::new(400, message))?;

    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(expired)?;
    app.supabase
        .set_password(&user.token, password)
        .await
        .map_err(|_| ApiError::new(400, "Unable to update your password."))?;

    let mut response = Json(json!({ "success": true })).into_response();
    response.headers_mut().append(
        header::SET_COOKIE,
        session::expired_cookie(&app, RECOVERY_COOKIE, true),
    );
    Ok(response)
}
