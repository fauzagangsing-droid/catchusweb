use std::env;

pub struct Config {
    pub supabase_url: String,
    pub anon_key: String,
    pub service_key: String,
    pub allowed_origins: Vec<String>,
    pub secure_cookies: bool,
    pub apico_base_url: String,
    pub apico_api_key: Option<String>,
    pub apico_origin_village: Option<String>,
    pub discord_webhook_url: Option<String>,
    pub discord_notify_user_id: Option<String>,
    pub port: u16,
}

fn optional(name: &str) -> Option<String> {
    env::var(name)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

/// Reads `name`, falling back to the variable name the Next.js app uses.
fn required(name: &str, fallback: &str) -> Result<String, String> {
    optional(name)
        .or_else(|| optional(fallback))
        .ok_or_else(|| format!("Missing environment variable {name}."))
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let allowed_origins = required("ALLOWED_ORIGINS", "NEXT_PUBLIC_SITE_URL")?
            .split(',')
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(|value| {
                url::Url::parse(value)
                    .ok()
                    .filter(|url| matches!(url.scheme(), "http" | "https"))
                    .map(|url| url.origin().ascii_serialization())
                    .ok_or_else(|| format!("Invalid origin in ALLOWED_ORIGINS: {value}"))
            })
            .collect::<Result<Vec<_>, _>>()?;
        if allowed_origins.is_empty() {
            return Err("ALLOWED_ORIGINS must list at least one origin.".into());
        }
        let port = match optional("PORT") {
            Some(value) => value.parse().map_err(|_| "PORT must be a number.")?,
            None => 8080,
        };

        Ok(Self {
            supabase_url: required("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL")?
                .trim_end_matches('/')
                .to_owned(),
            anon_key: required("SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY")?,
            service_key: required("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SERVICE_ROLE_KEY")?,
            secure_cookies: allowed_origins.iter().any(|o| o.starts_with("https://")),
            allowed_origins,
            apico_base_url: optional("APICO_BASE_URL")
                .unwrap_or_else(|| "https://use.api.co.id".into())
                .trim_end_matches('/')
                .to_owned(),
            apico_api_key: optional("APICO_API_KEY"),
            apico_origin_village: optional("APICO_ORIGIN_VILLAGE_CODE"),
            discord_webhook_url: optional("DISCORD_WEBHOOK_URL"),
            discord_notify_user_id: optional("DISCORD_NOTIFY_USER_ID"),
            port,
        })
    }
}
