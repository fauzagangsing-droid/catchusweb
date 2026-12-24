# Catchus backend

Rust (Axum) implementation of the storefront's `/api/*` endpoints. It replaces
the route handlers in `app/api` with the same URLs, bodies and status codes.

It talks to Supabase over HTTP (PostgREST, Auth, Storage) rather than opening a
direct Postgres connection. Row level security and the `auth.uid()` checks in
the SQL functions therefore keep working, and nothing in `supabase/` changes.

## What stays in Next.js

- `middleware.ts`: refreshes the customer session cookie, then forwards `/api/*`.
- `app/auth/callback`: exchanges the login code for a session cookie.
- Pages and browser code that query Supabase directly, including most of the admin.

## Run locally

Set the variables listed in `.env.example`, using
`ALLOWED_ORIGINS=http://localhost:3000`, then:

    cargo run

Start Next.js with `BACKEND_URL=http://localhost:8080`. `GET /health` returns `ok`.

## Cut over

1. Deploy this directory with its `Dockerfile`, behind HTTPS.
2. Set `ALLOWED_ORIGINS` to every origin customers use, for example both the
   `www` and bare domains. Other origins get a 403 on writes.
3. Use the same `APICO_API_KEY` as Next.js: it also signs shipping quotes.
4. Set `BACKEND_URL` on the Next.js deployment and redeploy.

To roll back, clear `BACKEND_URL` and redeploy. Delete `app/api` only once the
Rust service has proven itself, since that removes the rollback path.

## Checks

    cargo fmt --check
    cargo clippy --all-targets -- -D warnings
    cargo test
