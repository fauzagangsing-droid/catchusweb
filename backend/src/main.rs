mod apico;
mod config;
mod discord;
mod error;
mod js;
mod quotes;
mod routes;
mod session;
mod supabase;
mod validate;

use std::{sync::Arc, time::Duration};

use tracing_subscriber::EnvFilter;

pub struct App {
    config: config::Config,
    supabase: supabase::Supabase,
    apico: apico::Apico,
    discord: discord::Discord,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let config = config::Config::from_env()?;
    let port = config.port;
    let http = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(30))
        .build()?;
    let app = Arc::new(App {
        supabase: supabase::Supabase::new(http.clone(), &config),
        apico: apico::Apico::new(http.clone(), &config),
        discord: discord::Discord::new(http, &config),
        config,
    });

    let listener = tokio::net::TcpListener::bind(("0.0.0.0", port)).await?;
    tracing::info!(port, "Listening");
    axum::serve(listener, routes::router(app))
        .with_graceful_shutdown(shutdown())
        .await?;
    Ok(())
}

async fn shutdown() {
    let interrupt = tokio::signal::ctrl_c();
    #[cfg(unix)]
    {
        let mut terminate =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
                .expect("install SIGTERM handler");
        tokio::select! {
            _ = interrupt => {}
            _ = terminate.recv() => {}
        }
    }
    #[cfg(not(unix))]
    let _ = interrupt.await;
}
