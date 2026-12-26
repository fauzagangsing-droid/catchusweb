"use client";

import { useState, type FormEvent } from "react";
import AuthStatus from "@/components/auth/AuthStatus";
import PasswordInput from "@/components/auth/PasswordInput";
import fields from "@/components/jalanan/Form.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import { friendlyAuthError } from "@/lib/customer-auth";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Account.module.css";

interface DeleteAccountProps { email: string; hasPassword: boolean; }

export default function DeleteAccount({ email, hasPassword }: DeleteAccountProps) {
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== "DELETE") {
      setError("Ketik DELETE persis, huruf besar semua.");
      return;
    }
    if (hasPassword && !password) {
      setError("Isi sandinya dulu.");
      return;
    }

    setLoading(true);
    setError(null);
    const supabase = createCustomerBrowserClient();
    if (hasPassword) {
      const { error: verificationError } = await supabase.auth.signInWithPassword({ email, password });
      if (verificationError) {
        setError(friendlyAuthError(verificationError.message));
        setLoading(false);
        return;
      }
    }

    const response = await fetch("/api/account", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-Catchus-Action": "delete-account",
      },
      credentials: "same-origin",
    });
    if (!response.ok) {
      const result: { error?: string } = await response.json().catch(() => ({}));
      setError(result.error ?? "Akun gagal dihapus. Coba lagi.");
      setLoading(false);
      return;
    }

    await supabase.auth.signOut({ scope: "local" });
    window.location.assign("/");
  }

  return (
    <PaperCard title="Hapus akun">
      <p>Profil dan akun login dihapus permanen. Nggak bisa dibalikin.</p>
      <form className={styles.form} onSubmit={handleSubmit}>
        {hasPassword && (
          <PasswordInput
            id="delete-password"
            name="delete-password"
            label="Sandi sekarang"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            disabled={loading}
          />
        )}
        <div className={fields.field}>
          <label htmlFor="delete-confirmation">Ketik DELETE buat konfirmasi</label>
          <input id="delete-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" disabled={loading} placeholder="DELETE" required />
        </div>
        {error && <AuthStatus message={error} type="error" />}
        <button type="submit" className={fields.smallButton} disabled={loading}>{loading ? "Menghapus..." : "Hapus akun"}</button>
      </form>
    </PaperCard>
  );
}
