# Catchus backend

Rust (Axum) implementation of the storefront's `/api/*` endpoints.
`app/api/[...path]` in the storefront forwards every request here unchanged.

It talks to Supabase over HTTP (PostgREST, Auth, Storage) rather than opening a
direct Postgres connection. Row level security and the `auth.uid()` checks in
the SQL functions therefore keep working, and nothing in `supabase/` changes.

## What stays in Next.js

- `middleware.ts`: refreshes the customer session cookie.
- `app/api/[...path]`: forwards `/api/*` to this service.
- `app/auth/callback`: exchanges the login code for a session cookie.
- Pages and browser code that query Supabase directly, including most of the admin.

## Run locally

Set the variables listed in `.env.example`, using
`ALLOWED_ORIGINS=http://localhost:3000`, then:

    cargo run

Start Next.js with `BACKEND_URL=http://localhost:8080`. `GET /health` returns `ok`.

## Deploy on Vercel

`vercel.json` at the repository root declares two services in one Vercel
project: `web` (Next.js, public) and `api` (this service, private). Vercel
builds both on every push and sets `BACKEND_URL` for the storefront from the
service binding, so do not add that variable by hand.

Vercel ignores the `images` settings of `next.config.js` in a project with
services, and `/_next/image` then answers 404. `images` in `vercel.json` repeats
them, so change both together.

Both services read the project's environment variables:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are used when
  `SUPABASE_URL` and `SUPABASE_ANON_KEY` are not set.
- `ALLOWED_ORIGINS` falls back to `NEXT_PUBLIC_SITE_URL`. Set it when customers
  use more than one origin. Other origins get a 403 on writes.
- `SUPABASE_SERVICE_ROLE_KEY` is required. Without it the service does not
  start, so an environment that lacks it, such as Preview, has no working API.

To roll back, promote the previous deployment in Vercel.

## Checks

    cargo fmt --check
    cargo clippy --all-targets -- -D warnings
    cargo test
