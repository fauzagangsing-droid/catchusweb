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

## Deploy on Vercel

The API is a second Vercel project built from the same repository. The
storefront project keeps its current settings.

1. Import the repository again as a new project and set **Root Directory** to
   `backend`. `vercel.json` selects the Rust framework preset.
2. Add the variables from `.env.example`, except `PORT`, which Vercel sets.
   - `ALLOWED_ORIGINS`: every origin customers use, for example both the `www`
     and bare domains. Other origins get a 403 on writes.
   - `APICO_API_KEY`: the same value as the storefront, because it also signs
     shipping quotes.
3. Set the function region to the one closest to the Supabase project.
4. Deploy, then check that `/health` on the production domain returns `ok`.
5. Set `BACKEND_URL` on the storefront project to that production domain, for
   example `https://catchus-api.vercel.app`, and redeploy it.

To roll back, remove `BACKEND_URL` and redeploy the storefront. Delete `app/api`
only once the Rust service has proven itself, since that removes the rollback
path.

## Checks

    cargo fmt --check
    cargo clippy --all-targets -- -D warnings
    cargo test
