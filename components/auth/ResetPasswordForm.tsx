"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import AuthButton from "@/components/auth/AuthButton";
import AuthStatus from "@/components/auth/AuthStatus";
import PasswordInput from "@/components/auth/PasswordInput";
import shared from "@/components/jalanan/Jalanan.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import { validatePassword } from "@/lib/customer-auth";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Auth.module.css";

interface ResetPasswordFormProps { callbackError?: boolean; }

export default function ResetPasswordForm({ callbackError }: ResetPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [checking, setChecking] = useState(!callbackError);
  const [validSession, setValidSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(callbackError ? "This reset link has expired or is invalid." : null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (callbackError) return;
    const supabase = createCustomerBrowserClient();
    supabase.auth.getUser().then(({ data, error: userError }) => {
      setValidSession(Boolean(data.user) && !userError);
      if (!data.user || userError) setError("This reset link has expired or is invalid.");
      setChecking(false);
    });
  }, [callbackError]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const passwordResult = validatePassword(password);
    if (!passwordResult.valid) {
      setError(passwordResult.message);
      return;
    }
    if (password !== confirmation) {
      setError("Ulangi sandinya, belum sama.");
      return;
    }

    setLoading(true);
    setError(null);
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Catchus-Action": "reset-password",
      },
      credentials: "same-origin",
      body: JSON.stringify({ password }),
    });
    if (!response.ok) {
      const result: { error?: string } = await response.json().catch(() => ({}));
      setError(result.error ?? "Something went wrong. Please try again.");
      setLoading(false);
      return;
    }
    setSuccess("Sandi sudah diganti.");
    setPassword("");
    setConfirmation("");
    setLoading(false);
  }

  return (
    <PaperCard title="Sandi baru" isPageTitle>
      {checking ? (
        <p role="status">Mengecek link...</p>
      ) : validSession ? (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <PasswordInput
            id="reset-password"
            name="password"
            label="Sandi baru"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            disabled={loading}
            helper="Minimal 8 karakter, ada huruf besar, huruf kecil, angka, dan simbol."
          />
          <PasswordInput
            id="reset-confirmation"
            name="confirmation"
            label="Ulangi sandi baru"
            value={confirmation}
            onChange={setConfirmation}
            autoComplete="new-password"
            disabled={loading}
          />
          {error && <AuthStatus message={error} type="error" />}
          {success && <AuthStatus message={success} type="success" />}
          <AuthButton loading={loading} idleText="Ganti sandi" loadingText="Mengganti..." />
        </form>
      ) : (
        <>
          {error && <AuthStatus message={error} type="error" />}
          <Link href="/forgot-password" className={shared.cta}>Minta link baru</Link>
        </>
      )}
      {success && (
        <p className={styles.switch}>
          <Link href="/account" className={styles.link}>Lanjut ke akun</Link>
        </p>
      )}
    </PaperCard>
  );
}
