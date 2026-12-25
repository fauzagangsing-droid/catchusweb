import type { Metadata } from "next";
import LoginForm from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Masuk" };

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedSearchParams = await searchParams;
  const initialError = resolvedSearchParams.error
    ? "Link ini sudah nggak berlaku. Coba lagi."
    : null;
  return <LoginForm nextPath={safeNextPath(resolvedSearchParams.next ?? null)} initialError={initialError} />;
}
