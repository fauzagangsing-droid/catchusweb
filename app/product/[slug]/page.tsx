import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import JsonLd from "@/components/JsonLd";
import CartDrawerProvider from "@/components/jalanan/CartDrawerProvider";
import CompleteTheLook from "@/components/jalanan/CompleteTheLook";
import ProductDetails from "@/components/jalanan/ProductDetails";
import ProductPoster from "@/components/jalanan/ProductPoster";
import SiteFooter from "@/components/jalanan/SiteFooter";
import SloganBand from "@/components/jalanan/SloganBand";
import styles from "@/components/jalanan/Jalanan.module.css";
import productStyles from "@/components/jalanan/ProductPage.module.css";
import { getProductBySlug, getProducts, getWebsiteSettings } from "@/lib/queries";
import { safeNavigationHref } from "@/lib/safe-url";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildPublicMetadata,
  getProductThumbnail,
} from "@/lib/seo";
import { buildProductPageShowcase } from "@/lib/showcase";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [productResult, settingsResult] = await Promise.all([
    getProductBySlug(slug),
    getWebsiteSettings(),
  ]);
  const product = productResult.data;
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  if (!product) {
    return {
      title: `Barang nggak ketemu | ${settings.brand_name}`,
      robots: { index: false, follow: false },
    };
  }

  const description = (
    product.short_description ??
    product.description ??
    `${product.name} dari ${settings.brand_name}.`
  ).slice(0, 160);

  return buildPublicMetadata({
    title: `${product.name} | ${settings.brand_name}`,
    description,
    keywords: [
      product.name,
      product.brand ?? settings.brand_name,
      product.category?.name ?? "apparel",
      product.sku ?? "",
      "fashion Indonesia",
    ],
    settings,
    pathname: `/product/${product.slug}`,
    image: getProductThumbnail(product),
  });
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug } = await params;
  const [productResult, settingsResult] = await Promise.all([
    getProductBySlug(slug),
    getWebsiteSettings(),
  ]);
  const { data: product, error } = productResult;
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  if (error) throw new Error(`Unable to load product: ${error}`);
  if (!product) notFound();

  const { data: products } = await getProducts();
  const showcase = buildProductPageShowcase(product, products ?? [], settings.whatsapp);

  const marketplaces = [
    { name: "Shopee", url: product.shopee_url },
    { name: "Tokopedia", url: product.tokopedia_url },
    { name: "TikTok Shop", url: product.tiktok_shop_url || product.tiktok_url },
    { name: "Lazada", url: product.lazada_url },
    { name: "Blibli", url: product.blibli_url },
  ].flatMap(({ name, url }) => {
    const href = safeNavigationHref(url?.trim());
    return href ? [{ name, href }] : [];
  });

  const productJsonLd = buildProductJsonLd(product, settings);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", pathname: "/" },
    { name: "Products", pathname: "/#produk" },
    { name: product.name, pathname: `/product/${product.slug}` },
  ]);

  return (
    <div className={`${styles.page} ${productStyles.root} ${jalananFontVariables}`}>
      <JsonLd data={productJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />
      <CartDrawerProvider>
        <main>
          <ProductPoster
            // Starts over with no size chosen when moving between products.
            key={product.id}
            brandName={settings.brand_name}
            logoUrl={settings.logo_url}
            showcase={showcase}
            marketplaces={marketplaces}
          />
          <SloganBand />
          <ProductDetails product={product} hasPhotoInPoster={!showcase.model} />
          <CompleteTheLook products={showcase.suggestions} />
        </main>
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
