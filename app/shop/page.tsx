import { jalananFontVariables } from "@/app/fonts/jalanan";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import Catalog from "@/components/jalanan/Catalog";
import SiteFooter from "@/components/jalanan/SiteFooter";
import styles from "@/components/jalanan/Jalanan.module.css";
import { getCategories, getProducts, getWebsiteSettings } from "@/lib/queries";
import { buildCatalogShowcase } from "@/lib/showcase";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

const TITLE = "Semua barang";

// Product CRUD happens directly in Supabase. Always render the shop catalog
// from the current database state instead of a build-time snapshot.
export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const [categoriesResult, productsResult, settingsResult] = await Promise.all([
    getCategories(),
    getProducts(),
    getWebsiteSettings(),
  ]);
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;

  return (
    <div className={`${styles.page} ${jalananFontVariables}`}>
      <CartDrawerProvider>
        <Catalog
          brandName={settings.brand_name}
          logoUrl={settings.logo_url}
          title={TITLE}
          showcase={buildCatalogShowcase(TITLE, productsResult.data ?? [])}
          categories={categoriesResult.data ?? []}
          hasError={Boolean(productsResult.error)}
        />
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
