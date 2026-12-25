//! Order notifications. Failures are logged and never fail the order.

use std::time::Duration;

use chrono::{DateTime, Datelike, FixedOffset, SecondsFormat, Timelike, Utc};
use reqwest::{Client, Method};
use serde_json::{json, Value};
use url::Url;

use crate::{config::Config, js};

const TIMEOUT: Duration = Duration::from_secs(10);

const STEPS: [(&str, &str); 6] = [
    ("pending_payment", "Menunggu Pembayaran"),
    ("waiting_verification", "Menunggu Verifikasi"),
    ("paid", "Sudah Dibayar"),
    ("processing", "Sedang Diproses"),
    ("shipped", "Sedang Dikirim"),
    ("completed", "Selesai"),
];

const MONTHS: [(&str, &str); 12] = [
    ("Jan", "Januari"),
    ("Feb", "Februari"),
    ("Mar", "Maret"),
    ("Apr", "April"),
    ("Mei", "Mei"),
    ("Jun", "Juni"),
    ("Jul", "Juli"),
    ("Agu", "Agustus"),
    ("Sep", "September"),
    ("Okt", "Oktober"),
    ("Nov", "November"),
    ("Des", "Desember"),
];

pub struct Discord {
    http: Client,
    webhook_url: Option<String>,
    notify_user_id: Option<String>,
}

fn text<'a>(order: &'a Value, key: &str) -> &'a str {
    order[key].as_str().unwrap_or("")
}

fn color(order: &Value) -> u32 {
    if order["payment_status"] == "rejected" {
        return 0xe74c3c;
    }
    match text(order, "order_status") {
        "waiting_verification" => 0xf1c40f,
        "paid" => 0x2ecc71,
        "processing" | "shipped" => 0xe67e22,
        "completed" => 0x9b59b6,
        "cancelled" => 0x4f545c,
        _ => 0x3498db,
    }
}

fn progress(order: &Value) -> String {
    let status = text(order, "order_status");
    let heading = if order["payment_status"] == "rejected" {
        Some("🔴 Pembayaran Ditolak")
    } else if status == "cancelled" {
        Some("⚫ Pesanan Dibatalkan")
    } else {
        None
    };
    let current = STEPS.iter().position(|(step, _)| *step == status);
    let mut lines: Vec<String> = heading
        .map(|heading| vec![heading.to_owned(), String::new()])
        .unwrap_or_default();
    lines.extend(STEPS.iter().enumerate().map(|(index, (_, label))| {
        let icon = match current {
            Some(current) if heading.is_none() && index < current => "🟢",
            Some(current) if heading.is_none() && index == current => "🟡",
            _ => "⬜",
        };
        format!("{icon} {label}")
    }));
    lines.join("\n")
}

fn jakarta_date(value: &str, long: bool) -> String {
    let Ok(date) = DateTime::parse_from_rfc3339(value) else {
        return value.to_owned();
    };
    let date = date.with_timezone(&FixedOffset::east_opt(7 * 3600).expect("valid offset"));
    let (short_month, long_month) = MONTHS[date.month0() as usize];
    let (month, separator) = if long {
        (long_month, " pukul ")
    } else {
        (short_month, ", ")
    };
    format!(
        "{} {month} {}{separator}{:02}.{:02}",
        date.day(),
        date.year(),
        date.hour(),
        date.minute()
    )
}

fn embed(order: &Value) -> Value {
    let field = |name: &str, value: String, inline: bool| json!({ "name": name, "value": value, "inline": inline });
    let amount = |key: &str| js::rupiah(js::to_number(order.get(key)));
    let present = |key: &str| Some(text(order, key)).filter(|value| !value.is_empty());

    let mut fields = vec![
        field(
            "👤 Pelanggan",
            format!(
                "{}\n{}",
                text(order, "shipping_full_name"),
                text(order, "customer_email")
            ),
            false,
        ),
        field("🧾 Nomor Pesanan", text(order, "order_number").into(), true),
        field("💰 Total Pembayaran", amount("total"), true),
    ];
    if let Some(code) = present("voucher_code") {
        let value = format!("{code} (-{})", amount("discount_amount"));
        fields.push(field("Voucher", value, true));
    }
    let payment_method = match text(order, "payment_method") {
        "qris" => "QRIS",
        "dana" => "DANA",
        "bank_transfer" => "Transfer Bank",
        other => other,
    };
    let payment_status = match text(order, "payment_status") {
        "pending" => "Menunggu Pembayaran",
        "waiting_verification" => "Menunggu Verifikasi",
        "paid" => "Sudah Dibayar",
        "rejected" => "Pembayaran Ditolak",
        other => other,
    };
    let order_status = match text(order, "order_status") {
        "cancelled" => "Dibatalkan",
        status => STEPS
            .iter()
            .find(|(step, _)| *step == status)
            .map_or(status, |(_, label)| label),
    };
    fields.push(field("💳 Metode Pembayaran", payment_method.into(), true));
    fields.push(field("💵 Status Pembayaran", payment_status.into(), true));
    fields.push(field("📦 Status Pesanan", order_status.into(), true));
    if let Some(uploaded_at) = present("payment_uploaded_at") {
        let mut value = format!("Diunggah {}", jakarta_date(uploaded_at, false));
        if let Some(notes) = present("payment_notes") {
            value.push_str(&format!("\nCatatan: {notes}"));
        }
        fields.push(field("Bukti Pembayaran", value, false));
    }
    if let Some(reason) = present("payment_rejection_reason") {
        fields.push(field("Alasan Penolakan", reason.into(), false));
    }
    let created_at = jakarta_date(text(order, "created_at"), true);
    fields.push(field("🕒 Dibuat Pada", created_at, false));

    json!({
        "title": "🛒 Pesanan Baru",
        "description": progress(order),
        "color": color(order),
        "fields": fields,
        "footer": { "text": "Catchus Official • https://www.catchus.my.id" },
        "timestamp": Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true),
    })
}

fn webhook_url(base: &str, message_id: Option<&str>) -> Option<Url> {
    let mut url = Url::parse(base).ok()?;
    match message_id {
        Some(id) => {
            url.set_query(None);
            url.path_segments_mut()
                .ok()?
                .pop_if_empty()
                .extend(["messages", id]);
        }
        None => {
            url.query_pairs_mut().append_pair("wait", "true");
        }
    }
    Some(url)
}

impl Discord {
    pub fn new(http: Client, config: &Config) -> Self {
        Self {
            http,
            webhook_url: config.discord_webhook_url.clone(),
            notify_user_id: config.discord_notify_user_id.clone(),
        }
    }

    async fn send(&self, method: Method, url: Url, body: Value) -> Option<Value> {
        let request = self.http.request(method, url).timeout(TIMEOUT).json(&body);
        match request.send().await {
            Ok(response) if response.status().is_success() => {
                Some(response.json().await.unwrap_or(Value::Null))
            }
            Ok(response) => {
                tracing::error!(status = %response.status(), "Discord rejected the notification");
                None
            }
            Err(error) => {
                // The webhook URL is a credential, so keep it out of the logs.
                tracing::error!(error = %error.without_url(), "Discord request failed");
                None
            }
        }
    }

    /// Posts a new order message and returns its Discord id.
    pub async fn create(&self, order: &Value) -> Option<String> {
        let Some(url) = self
            .webhook_url
            .as_deref()
            .and_then(|base| webhook_url(base, None))
        else {
            tracing::warn!(
                "Discord notification skipped: DISCORD_WEBHOOK_URL is missing or invalid"
            );
            return None;
        };
        let mention = self.notify_user_id.as_ref();
        let body = json!({
            "content": mention.map(|id| format!("<@{id}>")).unwrap_or_default(),
            "embeds": [embed(order)],
            "allowed_mentions": { "users": mention.into_iter().collect::<Vec<_>>() },
        });
        let message = self.send(Method::POST, url, body).await?;
        message["id"].as_str().map(str::to_owned)
    }

    pub async fn update(&self, order: &Value) {
        let url = self
            .webhook_url
            .as_deref()
            .zip(order["discord_message_id"].as_str())
            .and_then(|(base, id)| webhook_url(base, Some(id)));
        let Some(url) = url else {
            tracing::warn!("Discord update skipped: webhook URL or message id is missing");
            return;
        };
        let body = json!({
            "content": "",
            "embeds": [embed(order)],
            "allowed_mentions": { "users": [] },
        });
        self.send(Method::PATCH, url, body).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_dates_in_jakarta_time() {
        let date = "2026-08-05T17:05:00.123456+00:00";
        assert_eq!(jakarta_date(date, false), "6 Agu 2026, 00.05");
        assert_eq!(jakarta_date(date, true), "6 Agustus 2026 pukul 00.05");
    }

    #[test]
    fn builds_webhook_urls() {
        let base = "https://discord.test/api/webhooks/1/t?thread_id=9";
        assert_eq!(
            webhook_url(base, None).unwrap().as_str(),
            "https://discord.test/api/webhooks/1/t?thread_id=9&wait=true"
        );
        assert_eq!(
            webhook_url(base, Some("42")).unwrap().as_str(),
            "https://discord.test/api/webhooks/1/t/messages/42"
        );
    }
}
