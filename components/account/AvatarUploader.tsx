"use client";

import { useRef, useState, type ChangeEvent } from "react";
import AuthStatus from "@/components/auth/AuthStatus";
import { detectImageFileMime, imageExtension } from "@/lib/image-signature";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import styles from "./Account.module.css";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxAvatarBytes = 2 * 1024 * 1024;

interface AvatarUploaderProps {
  userId: string;
  onAvatarChange: (avatarUrl: string) => void;
}

export default function AvatarUploader({ userId, onAvatarChange }: AvatarUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!allowedTypes.has(file.type)) {
      setMessage({ type: "error", text: "Pakai gambar JPG, PNG, atau WEBP." });
      return;
    }
    if (file.size > maxAvatarBytes) {
      setMessage({ type: "error", text: "Ukuran foto maksimal 2 MB." });
      return;
    }

    const detectedMime = await detectImageFileMime(file);
    if (!detectedMime || detectedMime !== file.type) {
      setMessage({ type: "error", text: "Isi file ini bukan gambar yang didukung." });
      return;
    }

    setLoading(true);
    setMessage(null);
    const supabase = createCustomerBrowserClient();
    const path = `${userId}/avatar-${Date.now()}.${imageExtension(detectedMime)}`;

    const { data: existingFiles } = await supabase.storage.from("avatars").list(userId);
    const existingPaths = (existingFiles ?? []).map((existing) => `${userId}/${existing.name}`);
    if (existingPaths.length > 0) await supabase.storage.from("avatars").remove(existingPaths);

    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadError) {
      setMessage({ type: "error", text: "Foto gagal diunggah. Coba lagi." });
      setLoading(false);
      return;
    }

    const { data: publicData } = supabase.storage.from("avatars").getPublicUrl(path);
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ avatar_url: publicData.publicUrl })
      .eq("id", userId);

    if (profileError) {
      await supabase.storage.from("avatars").remove([path]);
      setMessage({ type: "error", text: "Foto terunggah, tapi gagal disimpan ke profil." });
    } else {
      onAvatarChange(publicData.publicUrl);
      setMessage({ type: "success", text: "Foto sudah diganti." });
    }
    setLoading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <>
      <label className={styles.upload}>
        {loading ? "Mengunggah..." : "Ganti foto"}
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} disabled={loading} />
      </label>
      {message && <AuthStatus message={message.text} type={message.type} />}
    </>
  );
}
