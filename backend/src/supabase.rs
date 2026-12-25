//! Minimal client for the Supabase REST surfaces this service uses: PostgREST,
//! Auth and Storage. Going through PostgREST with the caller's token keeps the
//! database's row level security and `auth.uid()` checks in force.

use reqwest::{Client, Method, RequestBuilder};
use serde_json::{json, Value};

use crate::config::Config;

#[derive(Clone, Copy)]
pub enum Access<'a> {
    /// Acts as the signed-in user; row level security applies.
    User(&'a str),
    /// Bypasses row level security. Callers must filter by owner themselves.
    Service,
}

#[derive(Debug, Default)]
pub struct DbError {
    pub code: String,
    pub message: String,
}

type DbResult<T> = Result<T, DbError>;

pub struct Supabase {
    http: Client,
    url: String,
    anon_key: String,
    service_key: String,
}

pub struct Query<'a> {
    client: &'a Supabase,
    access: Access<'a>,
    table: &'a str,
    method: Method,
    params: Vec<(&'a str, String)>,
    body: Option<Value>,
}

impl<'a> Query<'a> {
    pub fn select(mut self, columns: &str) -> Self {
        self.params.push(("select", columns.to_owned()));
        self
    }

    pub fn eq(mut self, column: &'a str, value: &str) -> Self {
        self.params.push((column, format!("eq.{value}")));
        self
    }

    /// Any other PostgREST parameter, passed through as written.
    pub fn param(mut self, name: &'a str, value: impl Into<String>) -> Self {
        self.params.push((name, value.into()));
        self
    }

    pub async fn rows(self) -> DbResult<Vec<Value>> {
        let url = format!("{}/rest/v1/{}", self.client.url, self.table);
        let mut request = self
            .client
            .request(self.method.clone(), &url, self.access)
            .query(&self.params);
        if self.method != Method::GET {
            request = request.header("Prefer", "return=representation");
        }
        if let Some(body) = &self.body {
            request = request.json(body);
        }
        match send(request).await? {
            Value::Array(rows) => Ok(rows),
            _ => Err(DbError::default()),
        }
    }

    /// Zero or one row; more than one is an error.
    pub async fn maybe_one(self) -> DbResult<Option<Value>> {
        let mut rows = self.rows().await?;
        if rows.len() > 1 {
            return Err(DbError {
                code: "PGRST116".into(),
                message: "Multiple rows returned.".into(),
            });
        }
        Ok(rows.pop())
    }

    pub async fn one(self) -> DbResult<Value> {
        self.maybe_one().await?.ok_or_else(|| DbError {
            code: "PGRST116".into(),
            message: "No rows returned.".into(),
        })
    }
}

async fn send(request: RequestBuilder) -> DbResult<Value> {
    let failed = |error: reqwest::Error| {
        let error = error.without_url();
        tracing::error!(%error, "Supabase request failed");
        DbError::default()
    };
    let response = request.send().await.map_err(failed)?;
    let status = response.status();
    let bytes = response.bytes().await.map_err(failed)?;
    let body: Value = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
    if status.is_success() {
        return Ok(body);
    }
    let text = |key: &str| body[key].as_str().unwrap_or_default().to_owned();
    let error = DbError {
        code: text("code"),
        message: text("message"),
    };
    tracing::warn!(%status, code = error.code, message = error.message, "Supabase returned an error");
    Err(error)
}

impl Supabase {
    pub fn new(http: Client, config: &Config) -> Self {
        Self {
            http,
            url: config.supabase_url.clone(),
            anon_key: config.anon_key.clone(),
            service_key: config.service_key.clone(),
        }
    }

    fn request(&self, method: Method, url: &str, access: Access) -> RequestBuilder {
        let (api_key, token) = match access {
            Access::User(token) => (self.anon_key.as_str(), token),
            Access::Service => (self.service_key.as_str(), self.service_key.as_str()),
        };
        self.http
            .request(method, url)
            .header("apikey", api_key)
            .bearer_auth(token)
    }

    fn query<'a>(
        &'a self,
        access: Access<'a>,
        method: Method,
        table: &'a str,
        body: Option<Value>,
    ) -> Query<'a> {
        Query {
            client: self,
            access,
            table,
            method,
            params: Vec::new(),
            body,
        }
    }

    pub fn from<'a>(&'a self, access: Access<'a>, table: &'a str) -> Query<'a> {
        self.query(access, Method::GET, table, None)
    }

    pub fn insert<'a>(&'a self, access: Access<'a>, table: &'a str, row: Value) -> Query<'a> {
        self.query(access, Method::POST, table, Some(row))
    }

    pub fn update<'a>(&'a self, access: Access<'a>, table: &'a str, row: Value) -> Query<'a> {
        self.query(access, Method::PATCH, table, Some(row))
    }

    pub fn delete<'a>(&'a self, access: Access<'a>, table: &'a str) -> Query<'a> {
        self.query(access, Method::DELETE, table, None)
    }

    pub async fn rpc(&self, access: Access<'_>, name: &str, args: Value) -> DbResult<Value> {
        let url = format!("{}/rest/v1/rpc/{name}", self.url);
        send(self.request(Method::POST, &url, access).json(&args)).await
    }

    /// Resolves the user id behind an access token, as verified by Supabase Auth.
    pub async fn user_id(&self, token: &str) -> Option<String> {
        let url = format!("{}/auth/v1/user", self.url);
        let user = send(self.request(Method::GET, &url, Access::User(token)))
            .await
            .ok()?;
        user["id"].as_str().map(str::to_owned)
    }

    pub async fn set_password(&self, token: &str, password: &str) -> DbResult<()> {
        let url = format!("{}/auth/v1/user", self.url);
        let request = self
            .request(Method::PUT, &url, Access::User(token))
            .json(&json!({ "password": password }));
        send(request).await.map(drop)
    }

    pub async fn sign_out(&self, token: &str) {
        let url = format!("{}/auth/v1/logout?scope=global", self.url);
        // The account may already be gone, so a rejected logout is expected.
        let _ = send(self.request(Method::POST, &url, Access::User(token))).await;
    }

    pub async fn delete_user(&self, user_id: &str) -> DbResult<()> {
        let url = format!("{}/auth/v1/admin/users/{user_id}", self.url);
        let request = self
            .request(Method::DELETE, &url, Access::Service)
            .json(&json!({ "should_soft_delete": false }));
        send(request).await.map(drop)
    }

    pub async fn list_objects(&self, bucket: &str, prefix: &str) -> DbResult<Vec<String>> {
        let url = format!("{}/storage/v1/object/list/{bucket}", self.url);
        let request = self
            .request(Method::POST, &url, Access::Service)
            .json(&json!({
                "prefix": prefix,
                "limit": 100,
                "offset": 0,
                "sortBy": { "column": "name", "order": "asc" },
            }));
        let files = send(request).await?;
        Ok(files
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|file| file["name"].as_str())
            .map(|name| format!("{prefix}/{name}"))
            .collect())
    }

    pub async fn remove_objects(&self, bucket: &str, paths: &[String]) {
        let url = format!("{}/storage/v1/object/{bucket}", self.url);
        let request = self
            .request(Method::DELETE, &url, Access::Service)
            .json(&json!({ "prefixes": paths }));
        // Best-effort cleanup; `send` logs the failure.
        let _ = send(request).await;
    }

    pub async fn upload(
        &self,
        bucket: &str,
        path: &str,
        content_type: &str,
        bytes: axum::body::Bytes,
    ) -> DbResult<()> {
        let url = format!("{}/storage/v1/object/{bucket}/{path}", self.url);
        let request = self
            .request(Method::POST, &url, Access::Service)
            .header("content-type", content_type)
            .header("cache-control", "max-age=3600")
            .header("x-upsert", "false")
            .body(bytes);
        send(request).await.map(drop)
    }

    pub async fn signed_url(&self, bucket: &str, path: &str, seconds: u32) -> DbResult<String> {
        let url = format!("{}/storage/v1/object/sign/{bucket}/{path}", self.url);
        let request = self
            .request(Method::POST, &url, Access::Service)
            .json(&json!({ "expiresIn": seconds }));
        let signed = send(request).await?;
        let suffix = signed["signedURL"].as_str().ok_or_else(DbError::default)?;
        Ok(format!("{}/storage/v1{suffix}", self.url))
    }
}
