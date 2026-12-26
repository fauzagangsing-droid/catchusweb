"use client";

import { useEffect, useState } from "react";
import { friendlyAuthError, safeNextPath } from "@/lib/customer-auth";
import {
  createCustomerBrowserClient,
  setRememberMe,
} from "@/lib/supabase/customer-browser";
import styles from "./Auth.module.css";

interface GoogleButtonProps {
  label: string;
  nextPath?: string;
  remember?: boolean;
  disabled: boolean;
  onError: (message: string | null) => void;
}

export default function GoogleButton({
  label,
  nextPath,
  remember = true,
  disabled,
  onError,
}: GoogleButtonProps) {
  const [opening, setOpening] = useState(false);

  // The browser can restore this page as it was when the customer goes back.
  useEffect(() => {
    const reset = () => setOpening(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function openGoogle() {
    setOpening(true);
    onError(null);
    setRememberMe(remember);

    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", safeNextPath(nextPath ?? null));
    callback.searchParams.set("via", "google");

    try {
      const { error } = await createCustomerBrowserClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback.href },
      });
      if (!error) return;
      onError(friendlyAuthError(error.message));
    } catch {
      onError("Nggak bisa nyambung. Cek koneksi, lalu coba lagi.");
    }
    setOpening(false);
  }

  return (
    <>
      <p className={styles.divider}>atau</p>
      <button
        type="button"
        className={styles.google}
        onClick={openGoogle}
        disabled={disabled || opening}
      >
        <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        {opening ? "Membuka Google..." : label}
      </button>
    </>
  );
}
