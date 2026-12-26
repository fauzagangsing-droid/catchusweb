"use client";

import { useState } from "react";
import ChangePasswordForm from "@/components/account/ChangePasswordForm";
import DeleteAccount from "@/components/account/DeleteAccount";
import ProfileCard from "@/components/account/ProfileCard";
import ProfileForm from "@/components/account/ProfileForm";
import AuthStatus from "@/components/auth/AuthStatus";
import styles from "./Account.module.css";

interface AccountContentProps {
  userId: string;
  email: string;
  hasPassword: boolean;
  initialFullName: string | null;
  initialAvatarUrl: string | null;
  verified?: boolean;
}

export default function AccountContent({
  userId,
  email,
  hasPassword,
  initialFullName,
  initialAvatarUrl,
  verified,
}: AccountContentProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl);

  return (
    <div className={styles.grid}>
      <ProfileCard userId={userId} fullName={fullName} email={email} avatarUrl={avatarUrl} onAvatarChange={setAvatarUrl} />
      <div className={styles.stack}>
        {verified && <AuthStatus message="Email sudah diverifikasi. Akunnya siap dipakai." type="success" />}
        <ProfileForm userId={userId} email={email} initialFullName={fullName} onNameChange={setFullName} />
        {hasPassword && <ChangePasswordForm />}
        <DeleteAccount email={email} hasPassword={hasPassword} />
      </div>
    </div>
  );
}
