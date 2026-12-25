"use client";

import { useRouter } from "next/navigation";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";

export default function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();

  async function logout() {
    const supabase = createCustomerBrowserClient();
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return <button type="button" className={className} onClick={logout}>Keluar</button>;
}
