"use client";

import { useState, type FormEvent } from "react";
import AuthStatus from "@/components/auth/AuthStatus";
import fields from "@/components/jalanan/Form.module.css";
import shared from "@/components/jalanan/Jalanan.module.css";
import PaperCard from "@/components/jalanan/PaperCard";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Account.module.css";

interface ProfileFormProps {
  userId: string;
  email: string;
  initialFullName: string | null;
  onNameChange: (name: string) => void;
}

export default function ProfileForm({ userId, email, initialFullName, onNameChange }: ProfileFormProps) {
  const [fullName, setFullName] = useState(initialFullName ?? "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = fullName.trim();
    if (name.length < 2 || name.length > 100) {
      setMessage({ type: "error", text: "Nama harus 2 sampai 100 karakter." });
      return;
    }
    setLoading(true);
    setMessage(null);
    const supabase = createCustomerBrowserClient();
    const { error } = await supabase.from("profiles").upsert(
      { id: userId, full_name: name },
      { onConflict: "id" }
    );
    if (error) {
      setMessage({ type: "error", text: "Profil gagal disimpan. Coba lagi." });
    } else {
      await supabase.auth.updateUser({ data: { full_name: name } });
      onNameChange(name);
      setMessage({ type: "success", text: "Profil sudah disimpan." });
    }
    setLoading(false);
  }

  return (
    <PaperCard title="Profil">
      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={fields.field}>
          <label htmlFor="account-email">Email</label>
          <input id="account-email" value={email} disabled readOnly />
        </div>
        <div className={fields.field}>
          <label htmlFor="account-name">Nama lengkap</label>
          <input id="account-name" value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" disabled={loading} required />
        </div>
        {message && <AuthStatus message={message.text} type={message.type} />}
        <button type="submit" className={shared.cta} disabled={loading}>{loading ? "Menyimpan..." : "Simpan profil"}</button>
      </form>
    </PaperCard>
  );
}
