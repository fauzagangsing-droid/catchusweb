import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import styles from "@/components/jalanan/Jalanan.module.css";
import Notice from "@/components/jalanan/Notice";
import layout from "@/components/jalanan/OrderPage.module.css";
import PageHeader from "@/components/jalanan/PageHeader";
import SiteFooter from "@/components/jalanan/SiteFooter";
import SloganBand from "@/components/jalanan/SloganBand";
import { getWebsiteSettings } from "@/lib/queries";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

export const metadata: Metadata = { title: "Halaman nggak ketemu" };

export default async function NotFound() {
  // Without this, the settings would stay as they were at build time.
  await connection();
  const settingsResult = await getWebsiteSettings();
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;

  return (
    <div className={`${styles.page} ${jalananFontVariables}`}>
      <CartDrawerProvider>
        <main>
          <PageHeader
            brandName={settings.brand_name}
            logoUrl={settings.logo_url}
            title="404"
            titleLines={["404"]}
            titleSize={[23, 42]}
            tag="kesasar"
          />
          <SloganBand />
          <section className={`${layout.body} ${styles.wall}`}>
            <Notice text="Halaman ini nggak ada.">
              <Link href="/shop" className={styles.cta}>Lihat semua barang</Link>
              <Link href="/" className={styles.receiptLink}>Balik ke beranda</Link>
            </Notice>
          </section>
        </main>
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
