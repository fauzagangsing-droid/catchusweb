import Link from "next/link";
import AvatarUploader from "@/components/account/AvatarUploader";
import LogoutButton from "@/components/auth/LogoutButton";
import fields from "@/components/jalanan/Form.module.css";
import shared from "@/components/jalanan/Jalanan.module.css";
import Tape from "@/components/jalanan/Tape";
import styles from "./Account.module.css";

interface ProfileCardProps {
  userId: string;
  fullName: string | null;
  email: string;
  avatarUrl: string | null;
  onAvatarChange: (avatarUrl: string) => void;
}

export default function ProfileCard({ userId, fullName, email, avatarUrl, onAvatarChange }: ProfileCardProps) {
  return (
    <section className={styles.identity} aria-label="Profil">
      <Tape top={-22} left="50%" rotate={-3} />
      <div className={styles.avatar}>
        {avatarUrl ? (
          // The avatar bucket host is configured dynamically from Supabase.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="Foto profil" />
        ) : (
          <span className={shared.gothic} aria-hidden="true">{(fullName || email).charAt(0).toUpperCase()}</span>
        )}
      </div>
      <strong className={shared.block}>{fullName || "Tanpa nama"}</strong>
      <span className={styles.email}>{email}</span>
      <AvatarUploader userId={userId} onAvatarChange={onAvatarChange} />
      <Link href="/account/orders" className={shared.cta}>Pesanan saya</Link>
      <LogoutButton className={fields.textButton} />
    </section>
  );
}
