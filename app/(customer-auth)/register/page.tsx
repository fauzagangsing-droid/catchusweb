import type { Metadata } from "next";
import RegisterForm from "@/components/auth/RegisterForm";
import { safeNextPath } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Daftar" };

interface RegisterPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const { next } = await searchParams;
  return <RegisterForm nextPath={safeNextPath(next ?? null)} />;
}
