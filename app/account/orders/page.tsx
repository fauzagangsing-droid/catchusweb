import { redirect } from "next/navigation";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import CustomerOrders from "@/components/orders/CustomerOrders";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import styles from "@/components/jalanan/Jalanan.module.css";
import layout from "@/components/jalanan/OrderPage.module.css";
import PageHeader from "@/components/jalanan/PageHeader";
import SiteFooter from "@/components/jalanan/SiteFooter";
import SloganBand from "@/components/jalanan/SloganBand";
import { getCustomerOrders } from "@/lib/orders";
import { getWebsiteSettings } from "@/lib/queries";
import { createCustomerServerClient } from "@/lib/supabase/customer-server";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

export const dynamic = "force-dynamic";

export default async function CustomerOrdersPage() {
  const supabase = await createCustomerServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (!user || userError) redirect("/login?next=/account/orders");

  const [ordersResult, settingsResult] = await Promise.all([
    getCustomerOrders(supabase),
    getWebsiteSettings(),
  ]);
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;

  return (
    <div className={`${styles.page} ${jalananFontVariables}`}>
      <CartDrawerProvider>
        <main>
          <PageHeader
            brandName={settings.brand_name}
            logoUrl={settings.logo_url}
            title="Pesanan"
            titleLines={["Pesanan"]}
            titleSize={[18, 25]}
            tag={ordersResult.data.length > 0 ? `${ordersResult.data.length} order` : null}
          />
          <SloganBand />
          <section className={`${layout.body} ${styles.wall}`}>
            <CustomerOrders orders={ordersResult.data} error={ordersResult.error} />
          </section>
        </main>
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
