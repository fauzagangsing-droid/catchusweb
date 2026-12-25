"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import AuthButton from "@/components/auth/AuthButton";
import AuthStatus from "@/components/auth/AuthStatus";
import fields from "@/components/jalanan/Form.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import { emailPattern, friendlyAuthError } from "@/lib/customer-auth";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Auth.module.css";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emailPattern.test(email.trim())) {
      setError("Isi email yang benar.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createCustomerBrowserClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (resetError) {
        setError(friendlyAuthError(resetError.message));
      } else {
        setSuccess("Kalau email itu punya akun, link ganti sandinya sudah dikirim.");
      }
    } catch {
      setError("Nggak bisa nyambung. Cek koneksi, lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PaperCard title="Lupa sandi" isPageTitle>
      <p>Isi email akunnya. Link buat ganti sandi dikirim ke sana.</p>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={fields.field}>
          <label htmlFor="forgot-email">Email</label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            disabled={loading}
            required
          />
        </div>
        {error && <AuthStatus message={error} type="error" />}
        {success && <AuthStatus message={success} type="success" />}
        <AuthButton loading={loading} idleText="Kirim link" loadingText="Mengirim..." />
      </form>
      <p className={styles.switch}>
        Sudah ingat? <Link href="/login" className={styles.link}>Masuk</Link>
      </p>
    </PaperCard>
  );
}
