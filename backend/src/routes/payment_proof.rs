use axum::{
    body::{Body, Bytes},
    extract::{DefaultBodyLimit, FromRequest, Multipart, Path, State},
    http::{header, HeaderMap, Request},
    response::IntoResponse,
    Json,
};
use chrono::{SecondsFormat, Utc};
use serde_json::{json, Value};
use uuid::Uuid;

use super::Shared;
use crate::{
    error::{ApiError, ApiResult},
    js, session,
    supabase::Access,
};

const BUCKET: &str = "payment-proofs";
const MAX_FILE_SIZE: usize = 5 * 1024 * 1024;

fn not_found() -> ApiError {
    ApiError::new(404, "Pesanan tidak ditemukan.")
}

pub async fn show(State(app): Shared, Path(id): Path<String>, headers: HeaderMap) -> ApiResult {
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Silakan masuk kembali."))?;
    let order = app
        .supabase
        .from(user.access(), "orders")
        .select("id,payment_proof_url")
        .eq("id", &id)
        .eq("user_id", &user.id)
        .maybe_one()
        .await
        .ok()
        .flatten()
        .ok_or_else(not_found)?;
    let Some(path) = order["payment_proof_url"]
        .as_str()
        .filter(|p| !p.is_empty())
    else {
        return Ok(Json(json!({ "url": null })).into_response());
    };
    let url = app
        .supabase
        .signed_url(BUCKET, path, 600)
        .await
        .map_err(|_| ApiError::new(500, "Bukti pembayaran tidak dapat dimuat."))?;
    Ok(Json(json!({ "url": url })).into_response())
}

struct Proof {
    content_type: String,
    bytes: Bytes,
}

/// Returns the first `proof` file and the first `notes` text of the form.
async fn parse_form(headers: &HeaderMap, body: Bytes) -> Option<(Option<Proof>, String)> {
    let mut request = Request::new(Body::from(body));
    request.headers_mut().insert(
        header::CONTENT_TYPE,
        headers.get(header::CONTENT_TYPE)?.clone(),
    );
    // Size was already limited when the body was read. Without this, a rebuilt
    // request would fall back to axum's 2 MB default.
    DefaultBodyLimit::disable().apply(&mut request);
    let mut form = Multipart::from_request(request, &()).await.ok()?;

    let (mut proof, mut notes) = (None, None);
    while let Some(field) = form.next_field().await.ok()? {
        match field.name() {
            Some("proof") if proof.is_none() => {
                let is_file = field.file_name().is_some();
                let content_type = field.content_type().unwrap_or("").to_lowercase();
                let bytes = field.bytes().await.ok()?;
                proof = Some(is_file.then_some(Proof {
                    content_type,
                    bytes,
                }));
            }
            Some("notes") if notes.is_none() => {
                let is_file = field.file_name().is_some();
                let text = field.text().await.ok()?;
                notes = Some(if is_file { String::new() } else { text });
            }
            _ => {}
        }
    }
    let notes = notes.unwrap_or_default().trim().to_owned();
    Some((proof.flatten(), notes))
}

/// Detects the real image type from its signature: `(mime, extension)`.
fn detect_image(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
    if bytes.starts_with(b"\xff\xd8\xff") {
        Some(("image/jpeg", "jpg"))
    } else if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(("image/png", "png"))
    } else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        Some(("image/webp", "webp"))
    } else {
        None
    }
}

pub async fn upload(
    State(app): Shared,
    Path(id): Path<String>,
    headers: HeaderMap,
    // Read before any check so that a rejected upload still gets a clean
    // response instead of a connection reset at the proxy.
    body: Bytes,
) -> ApiResult {
    let bad = |message: &str| ApiError::new(400, message);
    session::check_origin(&app, &headers, "Permintaan upload tidak valid.")?;
    let user = session::customer(&app, &headers)
        .await
        .ok_or_else(|| ApiError::new(401, "Sesi Anda telah berakhir."))?;
    let order = app
        .supabase
        .from(user.access(), "orders")
        .select("*")
        .eq("id", &id)
        .eq("user_id", &user.id)
        .maybe_one()
        .await
        .ok()
        .flatten()
        .ok_or_else(not_found)?;
    let payable = order["payment_status"] == "pending" || order["payment_status"] == "rejected";
    if order["order_status"] != "pending_payment" || !payable {
        return Err(ApiError::new(
            409,
            "Bukti pembayaran hanya dapat diunggah untuk pesanan yang menunggu pembayaran.",
        ));
    }

    let (proof, notes) = parse_form(&headers, body)
        .await
        .ok_or_else(|| bad("Form upload tidak valid."))?;
    let proof = proof.ok_or_else(|| bad("Pilih gambar bukti pembayaran."))?;
    if !["image/jpeg", "image/png", "image/webp"].contains(&proof.content_type.as_str()) {
        return Err(bad("Format harus JPG, JPEG, PNG, atau WEBP."));
    }
    if proof.bytes.is_empty() || proof.bytes.len() > MAX_FILE_SIZE {
        return Err(bad("Ukuran gambar maksimal 5 MB."));
    }
    if js::len(&notes) > 500 {
        return Err(bad("Catatan maksimal 500 karakter."));
    }
    let (mime, extension) = detect_image(&proof.bytes)
        .filter(|(mime, _)| *mime == proof.content_type)
        .ok_or_else(|| bad("Isi file tidak sesuai dengan format gambar yang dipilih."))?;

    let order_id = order["id"].as_str().ok_or_else(not_found)?;
    let path = format!("{}/{order_id}/{}.{extension}", user.id, Uuid::new_v4());
    app.supabase
        .upload(BUCKET, &path, mime, proof.bytes)
        .await
        .map_err(|_| ApiError::new(500, "Bukti pembayaran gagal diunggah."))?;

    let updated = app
        .supabase
        .update(
            Access::Service,
            "orders",
            json!({
                "payment_proof_url": path,
                "payment_uploaded_at": Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true),
                "payment_notes": Some(&notes).filter(|notes| !notes.is_empty()),
                "payment_rejection_reason": null,
                "payment_status": "waiting_verification",
                "order_status": "waiting_verification",
            }),
        )
        .eq("id", order_id)
        .eq("user_id", &user.id)
        // The order may have expired while the picture was uploading.
        .eq("order_status", "pending_payment")
        .select("*")
        .one()
        .await;
    let updated: Value = match updated {
        Ok(order) => order,
        Err(_) => {
            app.supabase.remove_objects(BUCKET, &[path]).await;
            return Err(ApiError::new(500, "Pesanan gagal diperbarui."));
        }
    };

    if let Some(previous) = order["payment_proof_url"]
        .as_str()
        .filter(|p| !p.is_empty())
    {
        app.supabase
            .remove_objects(BUCKET, &[previous.to_owned()])
            .await;
    }
    if updated["discord_message_id"].is_string() {
        app.discord.update(&updated).await;
    } else if let Some(message_id) = app.discord.create(&updated).await {
        let _ = app
            .supabase
            .update(
                Access::Service,
                "orders",
                json!({ "discord_message_id": message_id }),
            )
            .eq("id", order_id)
            .rows()
            .await;
    }

    let url = app.supabase.signed_url(BUCKET, &path, 600).await.ok();
    Ok(Json(json!({ "success": true, "url": url })).into_response())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_images_by_signature() {
        assert_eq!(detect_image(b"\xff\xd8\xff\xe0").unwrap().1, "jpg");
        assert_eq!(detect_image(b"\x89PNG\r\n\x1a\n.").unwrap().1, "png");
        assert_eq!(detect_image(b"RIFF1234WEBPVP8 ").unwrap().1, "webp");
        assert_eq!(detect_image(b"RIFF1234WAVE"), None);
        assert_eq!(detect_image(b"<svg>"), None);
        assert_eq!(detect_image(b""), None);
    }
}
