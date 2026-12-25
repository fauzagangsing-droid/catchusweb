import { redirect } from "next/navigation";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import CartPageContent from "@/components/jalanan/CartPage";
import SiteFooter from "@/components/jalanan/SiteFooter";
import styles from "@/components/jalanan/Jalanan.module.css";
import { getWebsiteSettings } from "@/lib/queries";
import { createCustomerServerClient } from "@/lib/supabase/customer-server";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const supabase = await createCustomerServerClient();
  const [
    {
      data: { user },
    },
    settingsResult,
  ] = await Promise.all([supabase.auth.getUser(), getWebsiteSettings()]);

  if (!user) redirect("/login?next=/cart");

  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;

  return (
    <div className={`${styles.page} ${jalananFontVariables}`}>
      <CartDrawerProvider>
        <CartPageContent brandName={settings.brand_name} logoUrl={settings.logo_url} />
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
