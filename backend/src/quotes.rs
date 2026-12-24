//! Signed, short-lived shipping quotes. The token format matches the one the
//! Next.js backend issued, so quotes survive a switch in either direction.

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chrono::Utc;
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;

use crate::validate::VILLAGE_CODE;

const TTL_MS: i64 = 10 * 60 * 1000;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quote {
    pub user_id: String,
    pub destination_village_code: String,
    pub weight: f64,
    pub courier_code: String,
    pub courier_name: String,
    pub shipping_cost: f64,
    pub estimation: Option<String>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Payload {
    #[serde(flatten)]
    quote: Quote,
    expires_at: f64,
}

fn mac(api_key: &str, payload: &str) -> Hmac<Sha256> {
    let key = format!("catchus-shipping-quote:{api_key}");
    let mut mac = Hmac::<Sha256>::new_from_slice(key.as_bytes()).expect("any key length works");
    mac.update(payload.as_bytes());
    mac
}

fn sign_until(api_key: &str, quote: Quote, expires_at: i64) -> String {
    let payload = Payload {
        quote,
        expires_at: expires_at as f64,
    };
    let encoded = URL_SAFE_NO_PAD.encode(serde_json::to_vec(&payload).expect("serializable"));
    let signature = mac(api_key, &encoded).finalize().into_bytes();
    format!("{encoded}.{}", URL_SAFE_NO_PAD.encode(signature))
}

pub fn sign(api_key: &str, quote: Quote) -> String {
    sign_until(api_key, quote, Utc::now().timestamp_millis() + TTL_MS)
}

pub fn verify(api_key: &str, token: &str) -> Option<Quote> {
    let (encoded, signature) = token.split_once('.')?;
    let signature = URL_SAFE_NO_PAD.decode(signature).ok()?;
    // Constant-time comparison.
    mac(api_key, encoded).verify_slice(&signature).ok()?;

    let payload: Payload = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(encoded).ok()?).ok()?;
    let quote = payload.quote;
    let valid = VILLAGE_CODE.is_match(&quote.destination_village_code)
        && quote.weight > 0.0
        && quote.shipping_cost >= 0.0
        && payload.expires_at > Utc::now().timestamp_millis() as f64;
    valid.then_some(quote)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn quote() -> Quote {
        Quote {
            user_id: "u1".into(),
            destination_village_code: "3205021003".into(),
            weight: 0.3,
            courier_code: "jne".into(),
            courier_name: "JNE Express".into(),
            shipping_cost: 12000.0,
            estimation: None,
        }
    }

    #[test]
    fn round_trips() {
        assert_eq!(verify("k", &sign("k", quote())), Some(quote()));
    }

    #[test]
    fn rejects_wrong_key_tampering_and_expiry() {
        let token = sign("k", quote());
        assert_eq!(verify("other", &token), None);
        assert_eq!(verify("k", &format!("A{token}")), None);
        assert_eq!(verify("k", &format!("{token}.x")), None);
        assert_eq!(verify("k", ""), None);
        let expired = sign_until("k", quote(), Utc::now().timestamp_millis() - 1);
        assert_eq!(verify("k", &expired), None);
    }
}
