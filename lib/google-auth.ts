import { safeNextPath } from "@/lib/customer-auth";

/**
 * Google sends the customer straight back to this site, so its sign-in screen
 * names our domain and not the one of Supabase. The page at GOOGLE_RETURN_PATH
 * hands the token to Supabase. Its address must be listed in the Google client
 * under "Authorized redirect URIs".
 */
const GOOGLE_RETURN_PATH = "/auth/google";

/** Public: every visitor can read it in the address of the Google page. */
const GOOGLE_CLIENT_ID =
  "388289432473-984uertusoc9iichf8vb4hrjumj3d977.apps.googleusercontent.com";

const STORAGE_KEY = "catchus:google-sign-in";

interface PendingSignIn {
  state: string;
  nonce: string;
  next: string;
}

function randomValue(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Remembers this attempt in the tab and returns the address of the Google page. */
export async function startGoogleSignIn(nextPath: string | null): Promise<string> {
  const pending: PendingSignIn = {
    state: randomValue(),
    nonce: randomValue(),
    next: safeNextPath(nextPath),
  };
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pending));

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${window.location.origin}${GOOGLE_RETURN_PATH}`,
    response_type: "id_token",
    scope: "openid email profile",
    state: pending.state,
    // Supabase gets the plain nonce and compares its hash with the token.
    nonce: await sha256(pending.nonce),
  }).toString();
  return url.href;
}

/** The answer from Google, or null when it does not belong to this tab. */
export function finishGoogleSignIn(
  hash: string
): { token: string; nonce: string; next: string } | null {
  const answer = new URLSearchParams(hash.replace(/^#/, ""));
  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);

  const token = answer.get("id_token");
  if (!stored || !token) return null;
  const pending = JSON.parse(stored) as PendingSignIn;
  if (answer.get("state") !== pending.state) return null;
  return { token, nonce: pending.nonce, next: safeNextPath(pending.next) };
}
