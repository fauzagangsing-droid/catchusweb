import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import AccountContent from "@/components/account/AccountContent";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import styles from "@/components/jalanan/Jalanan.module.css";
import layout from "@/components/jalanan/OrderPage.module.css";
import PageHeader from "@/components/jalanan/PageHeader";
import SiteFooter from "@/components/jalanan/SiteFooter";
import SloganBand from "@/components/jalanan/SloganBand";
import { getWebsiteSettings } from "@/lib/queries";
import { createCustomerServerClient } from "@/lib/supabase/customer-server";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

export const metadata: Metadata = {
  title: "Akun",
  robots: { index: false, follow: false },
};

interface AccountPageProps { searchParams: Promise<{ verified?: string }>; }

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const resolvedSearchParams = await searchParams;
  const supabase = await createCustomerServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (!user || userError) redirect("/login?next=/account");

  const [profileResult, settingsResult] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_url").eq("id", user.id).maybeSingle(),
    getWebsiteSettings(),
  ]);
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  const providers: unknown = user.app_metadata.providers;
  // Accounts made with Google have no password to ask for.
  const hasPassword = !Array.isArray(providers) || providers.includes("email");
  const email = user.email ?? "Email tidak tersedia";

  return (
    <div className={`${styles.page} ${jalananFontVariables}`}>
      <CartDrawerProvider>
        <main>
          <PageHeader
            brandName={settings.brand_name}
            logoUrl={settings.logo_url}
            title="Akun"
            titleLines={["Akun"]}
            titleSize={[23, 38]}
            tag="member"
          />
          <SloganBand />
          <section className={`${layout.body} ${styles.wall}`}>
            <AccountContent
              userId={user.id}
              email={email}
              hasPassword={hasPassword}
              initialFullName={profileResult.data?.full_name ?? (typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : null)}
              initialAvatarUrl={profileResult.data?.avatar_url ?? null}
              verified={resolvedSearchParams.verified === "1"}
            />
          </section>
        </main>
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
