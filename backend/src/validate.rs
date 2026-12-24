use std::sync::LazyLock;

use regex::Regex;
use serde_json::{json, Value};

use crate::js;

macro_rules! pattern {
    ($name:ident, $regex:literal) => {
        pub static $name: LazyLock<Regex> =
            LazyLock::new(|| Regex::new($regex).expect("valid pattern"));
    };
}

pattern!(VILLAGE_CODE, r"\A[0-9]{10}\z");
pattern!(DIGITS, r"\A[0-9]+\z");
pattern!(PHONE, r"\A[0-9+()\-\s]{8,20}\z");
pattern!(POSTAL_CODE, r"\A[0-9]{4,10}\z");
pattern!(
    UUID,
    r"\A(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)\z"
);

pub fn is_uuid(value: &str) -> bool {
    UUID.is_match(value)
}

pub fn password(value: &str) -> Result<(), &'static str> {
    let has = |test: fn(&u8) -> bool| value.as_bytes().iter().any(test);
    if js::len(value) < 8 {
        Err("Password must be at least 8 characters.")
    } else if !has(u8::is_ascii_lowercase) || !has(u8::is_ascii_uppercase) {
        Err("Include both uppercase and lowercase letters.")
    } else if !has(u8::is_ascii_digit) {
        Err("Include at least one number.")
    } else if !has(|b| !b.is_ascii_alphanumeric()) {
        Err("Include at least one special character.")
    } else {
        Ok(())
    }
}

/// Validates a review body and returns the columns to store.
pub fn review(body: &[u8]) -> Option<Value> {
    let body: Value = serde_json::from_slice(body).ok()?;
    let fields = body.as_object()?;
    let rating = fields.get("rating")?.as_f64()?;
    let review = fields.get("review")?.as_str()?.trim();
    let images = match fields.get("images") {
        None => &Vec::new(),
        Some(images) => images.as_array()?,
    };
    let is_url = |image: &Value| {
        image
            .as_str()
            .is_some_and(|image| url::Url::parse(image.trim()).is_ok())
    };
    let valid = rating.fract() == 0.0
        && (1.0..=5.0).contains(&rating)
        && (3..=2000).contains(&js::len(review))
        && images.len() <= 5
        && images.iter().all(is_url);
    valid.then(|| json!({ "rating": rating as i64, "review": review, "images": images }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_rules() {
        assert!(password("Abcdef1!").is_ok());
        assert!(password("Abc1!").is_err());
        assert!(password("abcdef1!").is_err());
        assert!(password("Abcdefg!").is_err());
        assert!(password("Abcdefg1").is_err());
    }

    #[test]
    fn uuid_rules() {
        assert!(is_uuid("7f9c24e8-3b12-4fef-91e0-5d6a3c0b2a11"));
        assert!(!is_uuid("7f9c24e8-3b12-0fef-91e0-5d6a3c0b2a11"));
        assert!(!is_uuid("7f9c24e8-3b12-4fef-91e0-5d6a3c0b2a11\n"));
    }

    #[test]
    fn review_is_trimmed_and_stripped() {
        let body = br#"{"rating":5,"review":"  bagus  ","user_id":"someone-else"}"#;
        assert_eq!(
            review(body),
            Some(json!({ "rating": 5, "review": "bagus", "images": [] }))
        );
        assert_eq!(review(br#"{"rating":6,"review":"bagus"}"#), None);
    }
}
