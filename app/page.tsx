import type { Metadata } from "next";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import JsonLd from "@/components/JsonLd";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import HeroPoster from "@/components/jalanan/HeroPoster";
import Lookbook from "@/components/jalanan/Lookbook";
import PosterWall from "@/components/jalanan/PosterWall";
import Rack from "@/components/jalanan/Rack";
import SiteFooter from "@/components/jalanan/SiteFooter";
import SoldOut from "@/components/jalanan/SoldOut";
import styles from "@/components/jalanan/Jalanan.module.css";
import { buildHomeShowcase } from "@/lib/home-showcase";
import {
  getActiveBanners,
  getActiveCampaigns,
  getBestSellerProducts,
  getCategories,
  getProducts,
  getWebsiteSettings,
} from "@/lib/queries";
import { buildOrganizationJsonLd, buildPublicMetadata } from "@/lib/seo";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [settingsResult, categoriesResult] = await Promise.all([
    getWebsiteSettings(),
    getCategories(),
  ]);
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  const categoryKeywords = categoriesResult.data?.map((category) => category.name) ?? [];

  return buildPublicMetadata({
    title: settings.website_title,
    description: settings.website_description,
    keywords: [
      settings.brand_name,
      "apparel Indonesia",
      "fashion lokal",
      "streetwear",
      ...categoryKeywords,
    ],
    settings,
    pathname: "/",
  });
}

export default async function Home() {
  const [
    settingsResult,
    productsResult,
    bannersResult,
    newArrivalsResult,
    campaignsResult,
  ] = await Promise.all([
    getWebsiteSettings(),
    getProducts(),
    getActiveBanners(),
    getBestSellerProducts(),
    getActiveCampaigns(),
  ]);
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  const showcase = buildHomeShowcase(productsResult.data ?? [], settings.whatsapp);

  return (
    <div className={`${styles.page} ${jalananFontVariables}`}>
      <JsonLd data={buildOrganizationJsonLd(settings)} />
      <CartDrawerProvider>
        <main>
          <HeroPoster
            brandName={settings.brand_name}
            logoUrl={settings.logo_url}
            product={showcase.hero}
          />
          <Rack products={showcase.rack} productCount={showcase.productCount} />
          <Lookbook spots={showcase.lookbook} />
          <PosterWall
            banners={bannersResult.data ?? []}
            settings={settings}
            newArrivals={newArrivalsResult.data ?? []}
            campaigns={campaignsResult.data ?? []}
          />
          <SoldOut soldOut={showcase.soldOut} />
        </main>
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
