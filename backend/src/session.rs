//! Reads the customer session cookie written by `@supabase/ssr`. The Next.js
//! middleware refreshes that cookie before a request is forwarded here, so
//! this service only ever consumes the access token.

use axum::http::{header, HeaderMap, HeaderValue};
use base64::{
    alphabet,
    engine::{DecodePaddingMode, GeneralPurpose, GeneralPurposeConfig},
    Engine,
};
use percent_encoding::percent_decode_str;
use serde_json::Value;

use crate::{
    error::{ApiError, ApiResult},
    supabase::Access,
    App,
};

const AUTH_COOKIE: &str = "catchus-customer-auth";
pub const RECOVERY_COOKIE: &str = "catchus-password-recovery";

const BASE64_URL: GeneralPurpose = GeneralPurpose::new(
    &alphabet::URL_SAFE,
    GeneralPurposeConfig::new().with_decode_padding_mode(DecodePaddingMode::Indifferent),
);

pub struct Customer {
    pub id: String,
    pub token: String,
}

impl Customer {
    pub fn access(&self) -> Access<'_> {
        Access::User(&self.token)
    }
}

fn cookies(headers: &HeaderMap) -> impl Iterator<Item = (&str, &str)> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(';'))
        .filter_map(|pair| pair.trim().split_once('='))
}

pub fn cookie(headers: &HeaderMap, name: &str) -> Option<String> {
    let (_, value) = cookies(headers).find(|(key, _)| *key == name)?;
    let value = percent_decode_str(value.trim_matches('"'))
        .decode_utf8()
        .ok()?;
    (!value.is_empty()).then(|| value.into_owned())
}

fn access_token(headers: &HeaderMap) -> Option<String> {
    let raw = cookie(headers, AUTH_COOKIE).or_else(|| {
        let joined: String = (0..)
            .map_while(|index| cookie(headers, &format!("{AUTH_COOKIE}.{index}")))
            .collect();
        (!joined.is_empty()).then_some(joined)
    })?;
    let session: Value = match raw.strip_prefix("base64-") {
        Some(encoded) => serde_json::from_slice(&BASE64_URL.decode(encoded).ok()?).ok()?,
        None => serde_json::from_str(&raw).ok()?,
    };
    session["access_token"].as_str().map(str::to_owned)
}

pub async fn customer(app: &App, headers: &HeaderMap) -> Option<Customer> {
    let token = access_token(headers)?;
    let id = app.supabase.user_id(&token).await?;
    Some(Customer { id, token })
}

/// Returns the bearer token when it belongs to an admin.
pub async fn admin(app: &App, headers: &HeaderMap) -> Option<String> {
    let token = headers
        .get(header::AUTHORIZATION)?
        .to_str()
        .ok()?
        .strip_prefix("Bearer ")?
        .trim()
        .to_owned();
    if token.is_empty() {
        return None;
    }
    app.supabase.user_id(&token).await?;
    let is_admin = app
        .supabase
        .rpc(Access::User(&token), "is_admin", serde_json::json!({}))
        .await
        .ok()?;
    (is_admin == Value::Bool(true)).then_some(token)
}

/// CSRF guard: the browser-sent `Origin` must be the storefront's.
pub fn check_origin(app: &App, headers: &HeaderMap, message: &str) -> ApiResult<()> {
    let origin = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok());
    match origin {
        Some(origin) if app.config.allowed_origins.iter().any(|o| o == origin) => Ok(()),
        _ => Err(ApiError::new(403, message)),
    }
}

pub fn expired_cookie(app: &App, name: &str, http_only: bool) -> HeaderValue {
    let mut value = format!("{name}=; Path=/; Max-Age=0; SameSite=Lax");
    if app.config.secure_cookies {
        value.push_str("; Secure");
    }
    if http_only {
        value.push_str("; HttpOnly");
    }
    HeaderValue::from_str(&value).expect("cookie names are validated before use")
}

fn is_session_cookie(name: &str) -> bool {
    match name.strip_prefix(AUTH_COOKIE) {
        Some("" | "-code-verifier" | "-user") => true,
        Some(rest) => rest
            .strip_prefix('.')
            .is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())),
        None => false,
    }
}

/// `Set-Cookie` values that clear every session cookie present on the request.
pub fn expired_session(app: &App, headers: &HeaderMap) -> Vec<HeaderValue> {
    cookies(headers)
        .filter(|(name, _)| is_session_cookie(name))
        .map(|(name, _)| expired_cookie(app, name, false))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn headers(cookie: &str) -> HeaderMap {
        let mut headers = HeaderMap::new();
        headers.insert(header::COOKIE, cookie.parse().unwrap());
        headers
    }

    #[test]
    fn reads_plain_and_chunked_sessions() {
        let encoded = format!(
            "base64-{}",
            BASE64_URL.encode(r#"{"access_token":"tok","user":{"name":"Zoë"}}"#)
        );
        let encoded = encoded.trim_end_matches('=');
        let (head, tail) = encoded.split_at(20);
        for cookie in [
            format!("a=1; {AUTH_COOKIE}={encoded}"),
            format!("{AUTH_COOKIE}.1={tail}; {AUTH_COOKIE}.0={head}"),
            format!("{AUTH_COOKIE}=%7B%22access_token%22%3A%22tok%22%7D"),
        ] {
            assert_eq!(access_token(&headers(&cookie)).as_deref(), Some("tok"));
        }
    }

    #[test]
    fn rejects_malformed_sessions() {
        for value in ["base64-!!", "base64-e30", "nope", ""] {
            assert_eq!(
                access_token(&headers(&format!("{AUTH_COOKIE}={value}"))),
                None
            );
        }
    }

    #[test]
    fn recognises_only_session_cookies() {
        assert!(is_session_cookie("catchus-customer-auth.12"));
        assert!(is_session_cookie("catchus-customer-auth-code-verifier"));
        assert!(!is_session_cookie("catchus-customer-auth.x"));
        assert!(!is_session_cookie("catchus-session-only"));
    }
}
