//! API.co.id client: Indonesian regions and courier prices.

use std::time::Duration;

use moka::future::Cache;
use reqwest::{header, Client};
use serde::Serialize;
use serde_json::Value;

use crate::{
    config::Config,
    error::{ApiError, ApiResult},
    js,
    validate::{DIGITS, VILLAGE_CODE},
};

const TIMEOUT: Duration = Duration::from_secs(12);
const REGION_TTL: Duration = Duration::from_secs(86_400);
const PRICE_TTL: Duration = Duration::from_secs(60);

#[derive(Clone, Copy, PartialEq)]
pub enum Level {
    Province,
    City,
    District,
    Village,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Region {
    code: String,
    name: String,
    postal_codes: Vec<String>,
    is_courier_supported: Option<bool>,
}

pub struct Village {
    pub code: String,
    pub name: String,
    pub district_code: String,
    pub district_name: String,
    pub city_code: String,
    pub city_name: String,
    pub province_code: String,
    pub province_name: String,
    pub is_courier_supported: Option<bool>,
}

pub struct Courier {
    pub code: String,
    pub name: String,
    pub cost: f64,
    pub estimation: Option<String>,
    pub weight: f64,
}

pub struct Apico {
    http: Client,
    base_url: String,
    api_key: Option<String>,
    origin_village: Option<String>,
    regions: Cache<String, Value>,
    prices: Cache<String, Value>,
}

fn incomplete() -> ApiError {
    ApiError::new(502, "Respons API.co.id tidak lengkap.")
}

fn text(value: &Value, key: &str) -> Option<String> {
    value[key].as_str().map(str::to_owned)
}

impl Apico {
    pub fn new(http: Client, config: &Config) -> Self {
        let cache = |ttl| {
            Cache::builder()
                .max_capacity(5_000)
                .time_to_live(ttl)
                .build()
        };
        Self {
            http,
            base_url: config.apico_base_url.clone(),
            api_key: config.apico_api_key.clone(),
            origin_village: config.apico_origin_village.clone(),
            regions: cache(REGION_TTL),
            prices: cache(PRICE_TTL),
        }
    }

    /// Fetches the `data` member of a response, caching successes only.
    async fn data(&self, cache: &Cache<String, Value>, path: &str) -> ApiResult<Value> {
        if let Some(value) = cache.get(path).await {
            return Ok(value);
        }
        let api_key = self.api_key.as_deref().ok_or_else(|| {
            ApiError::new(503, "Layanan wilayah dan pengiriman belum dikonfigurasi.")
        })?;
        let response = self
            .http
            .get(format!("{}{path}", self.base_url))
            .header("x-api-co-id", api_key)
            .header(header::ACCEPT, "application/json")
            .timeout(TIMEOUT)
            .send()
            .await
            .map_err(|error| {
                tracing::error!(%error, "API.co.id request failed");
                ApiError::new(
                    503,
                    "Layanan API.co.id tidak dapat dijangkau. Silakan coba lagi.",
                )
            })?;

        let status = response.status();
        let retry_after = response.headers().get(header::RETRY_AFTER).cloned();
        let mut payload: Value = response.json().await.unwrap_or(Value::Null);
        if !status.is_success() || payload["is_success"] == Value::Bool(false) {
            let upstream = payload["message"].as_str().unwrap_or("").to_lowercase();
            let message = match status.as_u16() {
                401 | 402 => "Layanan API.co.id belum aktif atau kredensialnya tidak valid.",
                429 => "Batas permintaan API.co.id tercapai. Silakan tunggu dan coba lagi.",
                404 => "Wilayah yang dipilih tidak ditemukan.",
                _ if upstream.contains("not supported") => {
                    "Kelurahan ini belum didukung oleh layanan kurir."
                }
                400..=499 => "Data pengiriman tidak valid. Silakan pilih ulang alamat.",
                _ => "Data API.co.id tidak dapat dimuat. Silakan coba lagi.",
            };
            // A failure reported with a 2xx status must not reach the client as a success.
            let code = if status.as_u16() >= 400 {
                status.as_u16()
            } else {
                502
            };
            let mut error = ApiError::new(code, message);
            error.retry_after = retry_after;
            return Err(error);
        }

        let data = payload
            .get_mut("data")
            .map(Value::take)
            .ok_or_else(incomplete)?;
        cache.insert(path.to_owned(), data.clone()).await;
        Ok(data)
    }

    pub async fn regions(&self, level: Level, parent: Option<&str>) -> ApiResult<Vec<Region>> {
        let parent = match (level, parent.filter(|code| !code.is_empty())) {
            (Level::Province, _) => "",
            (_, None) => return Err(ApiError::new(400, "Wilayah induk wajib dipilih.")),
            // The code becomes part of the upstream path.
            (_, Some(code)) if !DIGITS.is_match(code) => {
                return Err(ApiError::new(400, "Kode wilayah induk tidak valid."))
            }
            (_, Some(code)) => code,
        };
        let path = match level {
            Level::Province => "/regional/indonesia/provinces".to_owned(),
            Level::City => format!("/regional/indonesia/provinces/{parent}/regencies"),
            Level::District => format!("/regional/indonesia/regencies/{parent}/districts"),
            Level::Village => format!("/regional/indonesia/districts/{parent}/villages"),
        };
        let data = self.data(&self.regions, &path).await?;
        Ok(data
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|region| {
                Some(Region {
                    code: text(region, "code")?,
                    name: text(region, "name")?,
                    postal_codes: region["postal_codes"]
                        .as_array()
                        .into_iter()
                        .flatten()
                        .filter_map(|code| code.as_str().map(str::to_owned))
                        .collect(),
                    is_courier_supported: region["is_courier_support"].as_bool(),
                })
            })
            .collect())
    }

    pub async fn village(&self, code: &str) -> ApiResult<Village> {
        if !VILLAGE_CODE.is_match(code) {
            return Err(ApiError::new(400, "Kode kelurahan tidak valid."));
        }
        let path = format!("/regional/indonesia/villages/{code}");
        let data = self.data(&self.regions, &path).await?;
        let village = || {
            Some(Village {
                code: text(&data, "code")?,
                name: text(&data, "name")?,
                district_code: text(&data, "district_code")?,
                district_name: text(&data, "district")?,
                city_code: text(&data, "regency_code")?,
                city_name: text(&data, "regency")?,
                province_code: text(&data, "province_code")?,
                province_name: text(&data, "province")?,
                is_courier_supported: data["is_courier_support"].as_bool(),
            })
        };
        village().ok_or_else(|| ApiError::new(502, "Data kelurahan dari API.co.id tidak lengkap."))
    }

    pub async fn couriers(&self, destination: &str, weight: f64) -> ApiResult<Vec<Courier>> {
        let origin = self
            .origin_village
            .as_deref()
            .filter(|code| VILLAGE_CODE.is_match(code))
            .ok_or_else(|| {
                ApiError::new(503, "Kode kelurahan asal pengiriman belum dikonfigurasi.")
            })?;
        let path = format!(
            "/expedition/shipping-cost?origin_village_code={origin}&destination_village_code={destination}&weight={weight}"
        );
        let data = self.data(&self.prices, &path).await?;
        Ok(data["couriers"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|courier| {
                let cost = js::to_number(courier.get("price"));
                let quoted = js::to_number(courier.get("weight"));
                let positive = |value: f64| value.is_finite() && value > 0.0;
                Some(Courier {
                    code: text(courier, "courier_code")?,
                    name: text(courier, "courier_name")?,
                    cost: positive(cost).then_some(cost)?,
                    estimation: text(courier, "estimation").filter(|e| !e.trim().is_empty()),
                    weight: if positive(quoted) { quoted } else { weight },
                })
            })
            .collect())
    }
}
