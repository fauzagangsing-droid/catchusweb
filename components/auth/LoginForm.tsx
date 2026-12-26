"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import AuthButton from "@/components/auth/AuthButton";
import AuthStatus from "@/components/auth/AuthStatus";
import GoogleButton from "@/components/auth/GoogleButton";
import LegalNote from "@/components/auth/LegalNote";
import PasswordInput from "@/components/auth/PasswordInput";
import { translateAuthMessage } from "@/components/auth/messages";
import fields from "@/components/jalanan/Form.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import {
  authPageHref,
  emailPattern,
  friendlyAuthError,
  getVerificationResendRemainingSeconds,
  isEmailNotConfirmedError,
  recordVerificationEmailSent,
  safeNextPath,
  UNVERIFIED_EMAIL_MESSAGE,
  verificationRedirectUrl,
} from "@/lib/customer-auth";
import {
  createCustomerBrowserClient,
  setRememberMe,
} from "@/lib/supabase/customer-browser";
import styles from "./Auth.module.css";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string | null;
}

export default function LoginForm({ nextPath, initialError }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailPattern.test(email.trim())) {
      setError("Isi email yang benar.");
      return;
    }
    if (!password) {
      setError("Isi sandinya dulu.");
      return;
    }

    setLoading(true);
    setError(null);
    setRememberMe(remember);

    try {
      const supabase = createCustomerBrowserClient();
      const normalizedEmail = email.trim();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInError) {
        if (isEmailNotConfirmedError(signInError)) {
          const resendIsCoolingDown =
            getVerificationResendRemainingSeconds(normalizedEmail) > 0;

          if (!resendIsCoolingDown) {
            const { error: resendError } = await supabase.auth.resend({
              type: "signup",
              email: normalizedEmail,
              options: {
                emailRedirectTo: verificationRedirectUrl(nextPath),
              },
            });

            if (resendError) {
              setError(
                `Email ini belum diverifikasi.\n\n${translateAuthMessage(friendlyAuthError(resendError.message))}\n\nPakai email verifikasi yang terakhir masuk, atau coba lagi sebentar lagi.`
              );
              setLoading(false);
              return;
            }

            recordVerificationEmailSent(normalizedEmail);
          }

          setError(UNVERIFIED_EMAIL_MESSAGE);
          setLoading(false);
          return;
        }

        setError(friendlyAuthError(signInError.message));
        setLoading(false);
        return;
      }

      router.replace(safeNextPath(nextPath ?? null));
      router.refresh();
    } catch {
      setError("Nggak bisa nyambung. Cek koneksi, lalu coba lagi.");
      setLoading(false);
    }
  }

  return (
    <PaperCard title="Masuk" isPageTitle>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={fields.field}>
          <label htmlFor="customer-email">Email</label>
          <input
            id="customer-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            disabled={loading}
            required
          />
        </div>
        <PasswordInput
          id="customer-password"
          name="password"
          label="Sandi"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          disabled={loading}
        />
        <div className={styles.actions}>
          <label className={fields.check}>
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              disabled={loading}
            />
            Tetap masuk
          </label>
          <Link href="/forgot-password" className={styles.link}>Lupa sandi?</Link>
        </div>
        {error && <AuthStatus message={error} type="error" />}
        <AuthButton loading={loading} idleText="Masuk" loadingText="Lagi masuk..." />
      </form>
      <GoogleButton
        label="Masuk pakai Google"
        nextPath={nextPath}
        remember={remember}
        disabled={loading}
        onError={setError}
      />
      <p className={styles.switch}>
        Belum punya akun? <Link href={authPageHref("/register", nextPath)} className={styles.link}>Daftar</Link>
      </p>
      <LegalNote action="masuk" />
    </PaperCard>
  );
}
