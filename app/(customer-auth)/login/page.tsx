import type { Metadata } from "next";
import LoginForm from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Masuk" };

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = await searchParams;
  const { error } = resolvedSearchParams;
  const initialError = !error
    ? null
    : error === "google"
      ? "Belum berhasil masuk pakai Google. Coba lagi."
      : "Link ini sudah nggak berlaku. Coba lagi.";
  return <LoginForm nextPath={safeNextPath(resolvedSearchParams.next ?? null)} initialError={initialError} />;
}
