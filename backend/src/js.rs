//! Number and string semantics the JavaScript backend relied on. Clients and
//! already-issued tokens depend on these exact results.

use serde_json::Value;

/// `Math.round`: ties go towards positive infinity.
pub fn round(value: f64) -> f64 {
    (value + 0.5).floor()
}

/// `Number(value.toFixed(digits))` for non-negative values: exact decimal
/// ties round up, unlike Rust's formatter, which rounds them to even.
pub fn to_fixed(value: f64, digits: usize) -> f64 {
    let exact = format!("{value:.80}");
    let cut = exact.find('.').unwrap_or(exact.len()) + 1 + digits;
    let truncated: f64 = exact[..cut].parse().unwrap_or(value);
    if exact.as_bytes()[cut] < b'5' {
        return truncated;
    }
    let step = 10f64.powi(-(digits as i32));
    format!("{:.*}", digits, truncated + step)
        .parse()
        .unwrap_or(value)
}

/// Serializes integral numbers without a trailing `.0`, as `JSON.stringify` does.
pub fn number(value: f64) -> Value {
    if value.fract() == 0.0 && value.abs() < 9_007_199_254_740_992.0 {
        Value::from(value as i64)
    } else {
        Value::from(value)
    }
}

/// `Number(value)` for the JSON types an upstream API may send.
pub fn to_number(value: Option<&Value>) -> f64 {
    match value {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::String(s)) if s.trim().is_empty() => 0.0,
        Some(Value::String(s)) => s.trim().parse().unwrap_or(f64::NAN),
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => f64::from(u8::from(*b)),
        _ => f64::NAN,
    }
}

/// `string.length`, which counts UTF-16 code units.
pub fn len(value: &str) -> usize {
    value.encode_utf16().count()
}

/// `Math.round(value).toLocaleString("id-ID")`.
pub fn format_id(value: f64) -> String {
    let rounded = round(value) as i64;
    let digits = rounded.unsigned_abs().to_string();
    let mut output = String::from(if rounded < 0 { "-" } else { "" });
    for (index, digit) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index).is_multiple_of(3) {
            output.push('.');
        }
        output.push(digit);
    }
    output
}

pub fn rupiah(value: f64) -> String {
    format!("Rp {}", format_id(value))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn to_fixed_matches_javascript() {
        assert_eq!(to_fixed(4.25, 1), 4.3);
        assert_eq!(to_fixed(1.005, 2), 1.0);
        assert_eq!(to_fixed(0.3 * 3.0, 3), 0.9);
        assert_eq!(to_fixed(4.96, 1), 5.0);
        assert_eq!(to_fixed(13.0 / 3.0, 1), 4.3);
        assert_eq!(to_fixed(0.0, 1), 0.0);
    }

    #[test]
    fn formats_rupiah() {
        assert_eq!(rupiah(1234567.5), "Rp 1.234.568");
        assert_eq!(rupiah(999.0), "Rp 999");
        assert_eq!(rupiah(0.0), "Rp 0");
    }

    #[test]
    fn integral_numbers_have_no_fraction() {
        assert_eq!(number(12000.0).to_string(), "12000");
        assert_eq!(number(0.3).to_string(), "0.3");
    }
}
