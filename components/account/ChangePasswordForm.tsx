"use client";

import { useState, type FormEvent } from "react";
import AuthStatus from "@/components/auth/AuthStatus";
import PasswordInput from "@/components/auth/PasswordInput";
import shared from "@/components/jalanan/Jalanan.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import { friendlyAuthError, validatePassword } from "@/lib/customer-auth";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Account.module.css";

export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentPassword) {
      setMessage({ type: "error", text: "Isi sandi sekarang dulu." });
      return;
    }
    const passwordResult = validatePassword(newPassword);
    if (!passwordResult.valid) {
      setMessage({ type: "error", text: passwordResult.message ?? "Pakai sandi yang lebih kuat." });
      return;
    }
    if (newPassword !== confirmation) {
      setMessage({ type: "error", text: "Ulangi sandinya, belum sama." });
      return;
    }

    setLoading(true);
    setMessage(null);
    const supabase = createCustomerBrowserClient();
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
      current_password: currentPassword,
    });
    if (error) {
      setMessage({ type: "error", text: friendlyAuthError(error.message) });
    } else {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setMessage({ type: "success", text: "Sandi sudah diganti." });
    }
    setLoading(false);
  }

  return (
    <PaperCard title="Ganti sandi">
      <form className={styles.form} onSubmit={handleSubmit}>
        <PasswordInput
          id="current-password"
          name="current-password"
          label="Sandi sekarang"
          value={currentPassword}
          onChange={setCurrentPassword}
          autoComplete="current-password"
          disabled={loading}
        />
        <PasswordInput
          id="new-password"
          name="new-password"
          label="Sandi baru"
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          disabled={loading}
          helper="Minimal 8 karakter, ada huruf besar, huruf kecil, angka, dan simbol."
        />
        <PasswordInput
          id="confirm-new-password"
          name="confirm-new-password"
          label="Ulangi sandi baru"
          value={confirmation}
          onChange={setConfirmation}
          autoComplete="new-password"
          disabled={loading}
        />
        {message && <AuthStatus message={message.text} type={message.type} />}
        <button type="submit" className={shared.cta} disabled={loading}>{loading ? "Mengganti..." : "Ganti sandi"}</button>
      </form>
    </PaperCard>
  );
}
