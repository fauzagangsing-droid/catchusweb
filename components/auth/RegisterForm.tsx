"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import AuthButton from "@/components/auth/AuthButton";
import AuthStatus from "@/components/auth/AuthStatus";
import GoogleButton from "@/components/auth/GoogleButton";
import LegalNote from "@/components/auth/LegalNote";
import PasswordInput from "@/components/auth/PasswordInput";
import fields from "@/components/jalanan/Form.module.css";
import shared from "@/components/jalanan/Jalanan.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import {
  authPageHref,
  emailPattern,
  friendlyAuthError,
  getVerificationResendRemainingSeconds,
  recordVerificationEmailSent,
  validatePassword,
  verificationRedirectUrl,
} from "@/lib/customer-auth";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Auth.module.css";

export default function RegisterForm({ nextPath }: { nextPath?: string }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (!registeredEmail) return;

    const updateCooldown = () => {
      setCooldownSeconds(
        getVerificationResendRemainingSeconds(registeredEmail)
      );
    };

    updateCooldown();
    const timer = window.setInterval(updateCooldown, 1_000);
    return () => window.clearInterval(timer);
  }, [registeredEmail]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = fullName.trim();
    if (name.length < 2 || name.length > 100) {
      setError("Nama harus 2 sampai 100 karakter.");
      return;
    }
    if (!emailPattern.test(email.trim())) {
      setError("Isi email yang benar.");
      return;
    }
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

    try {
      const supabase = createCustomerBrowserClient();
      const normalizedEmail = email.trim();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: verificationRedirectUrl(nextPath),
        },
      });
      if (signUpError) {
        setError(friendlyAuthError(signUpError.message));
        setLoading(false);
        return;
      }
      // Email-confirmation projects return no session. If confirmation was
      // disabled accidentally, still honor this flow and require an explicit
      // login after registration.
      if (data.session) await supabase.auth.signOut();

      recordVerificationEmailSent(normalizedEmail);
      setRegisteredEmail(normalizedEmail);
      setCooldownSeconds(getVerificationResendRemainingSeconds(normalizedEmail));
      setLoading(false);
      setPassword("");
      setConfirmation("");
    } catch {
      setError("Nggak bisa nyambung. Cek koneksi, lalu coba lagi.");
      setLoading(false);
    }
  }

  async function resendVerificationEmail() {
    if (!registeredEmail || resending) return;

    const remainingSeconds =
      getVerificationResendRemainingSeconds(registeredEmail);
    if (remainingSeconds > 0) {
      setCooldownSeconds(remainingSeconds);
      return;
    }

    setResending(true);
    setResendError(null);
    setResendSuccess(null);

    try {
      const supabase = createCustomerBrowserClient();
      const { error: resendVerificationError } = await supabase.auth.resend({
        type: "signup",
        email: registeredEmail,
        options: {
          emailRedirectTo: verificationRedirectUrl(nextPath),
        },
      });

      if (resendVerificationError) {
        setResendError(friendlyAuthError(resendVerificationError.message));
        return;
      }

      recordVerificationEmailSent(registeredEmail);
      setCooldownSeconds(getVerificationResendRemainingSeconds(registeredEmail));
      setResendSuccess("Email verifikasi baru sudah dikirim.");
    } catch {
      setResendError("Nggak bisa nyambung. Cek koneksi, lalu coba lagi.");
    } finally {
      setResending(false);
    }
  }

  if (registeredEmail) {
    return (
      <PaperCard title="Cek email" isPageTitle>
        <p>Link verifikasi sudah dikirim ke:</p>
        <p className={styles.registeredEmail}>{registeredEmail}</p>
        <p>Buka link itu dulu, baru masuk.</p>
        <ul className={styles.notes}>
          <li>Emailnya bisa telat beberapa menit.</li>
          <li>Nggak ada? Cek folder Spam atau Junk.</li>
          <li>Akun yang belum diverifikasi dihapus otomatis setelah 1 jam.</li>
        </ul>

        {resendError && <AuthStatus message={resendError} type="error" />}
        {resendSuccess && <AuthStatus message={resendSuccess} type="success" />}

        <Link href={authPageHref("/login", nextPath)} className={shared.cta}>Ke halaman masuk</Link>
        <button
          type="button"
          className={`${fields.textButton} ${styles.resend}`}
          onClick={resendVerificationEmail}
          disabled={resending || cooldownSeconds > 0}
        >
          {resending
            ? "Mengirim email..."
            : cooldownSeconds > 0
              ? `Kirim ulang email (${cooldownSeconds} detik lagi)`
              : "Kirim ulang email"}
        </button>
      </PaperCard>
    );
  }

  return (
    <PaperCard title="Daftar" isPageTitle>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={fields.field}>
          <label htmlFor="register-name">Nama lengkap</label>
          <input
            id="register-name"
            name="fullName"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            autoComplete="name"
            disabled={loading}
            required
          />
        </div>
        <div className={fields.field}>
          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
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
          id="register-password"
          name="password"
          label="Sandi"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          disabled={loading}
          helper="Minimal 8 karakter, ada huruf besar, huruf kecil, angka, dan simbol."
        />
        <PasswordInput
          id="register-confirmation"
          name="confirmation"
          label="Ulangi sandi"
          value={confirmation}
          onChange={setConfirmation}
          autoComplete="new-password"
          disabled={loading}
        />
        {error && <AuthStatus message={error} type="error" />}
        <AuthButton loading={loading} idleText="Daftar" loadingText="Bikin akun..." />
      </form>
      <GoogleButton
        label="Daftar pakai Google"
        nextPath={nextPath}
        disabled={loading}
        onError={setError}
      />
      <p className={styles.switch}>
        Sudah punya akun? <Link href={authPageHref("/login", nextPath)} className={styles.link}>Masuk</Link>
      </p>
      <LegalNote action="daftar" />
    </PaperCard>
  );
}
