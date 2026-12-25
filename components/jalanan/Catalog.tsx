import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { CatalogShowcase, PosterColor, ShowcaseProduct } from "@/lib/showcase";
import spray from "@/public/jalanan/semprotan-merah.webp";
import type { Category } from "@/types/database";
import ProductPhoto from "./ProductPhoto";
import { TakenMark } from "./RackAction";
import SiteNav from "./SiteNav";
import SloganBand from "./SloganBand";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./Catalog.module.css";

const COLOR_CLASSES: Record<PosterColor, string> = {
  red: styles.red,
  paper: shared.paper,
  blue: styles.blue,
};

function CatalogCard({ product }: { product: ShowcaseProduct }) {
  const { sale } = product;
  const badge = sale ? `-${sale.discount}` : product.featured ? "Featured" : null;

  return (
    <Link href={product.href} className={`${styles.card} ${COLOR_CLASSES[product.color ?? "paper"]}`}>
      <Tape width={110} top={-18} left="50%" rotate={-4} />
      {badge && <span className={styles.badge}>{badge}</span>}
      <h3 className={shared.block} aria-label={product.name}>{product.label}</h3>
      <ProductPhoto
        product={product}
        className={styles.photo}
        sizes="(max-width: 760px) 45vw, 22vw"
      />
      <span className={`${shared.gothic} ${styles.price}`} aria-hidden="true">{product.priceTag}</span>
      <span className={styles.meta}>
        <span>
          {sale && <s>{sale.price}</s>} <b>{product.price}</b>
        </span>
        <span>{product.inStock ? product.info : "Habis"}</span>
      </span>
      {product.inStock && <TakenMark productId={product.id} />}
    </Link>
  );
}

interface CatalogProps {
  brandName: string;
  logoUrl: string | null;
  title: string;
  showcase: CatalogShowcase;
  categories: Category[];
  /** Slug of the open category. Empty on the page with all products. */
  activeCategory?: string;
  hasError: boolean;
}

export default function Catalog({
  brandName,
  logoUrl,
  title,
  showcase,
  categories,
  activeCategory,
  hasError,
}: CatalogProps) {
  const { titleLines, titleSize, ready, soldOut } = showcase;
  const titleStyle = {
    "--size": `${titleSize[0]}vw`,
    "--size-narrow": `${titleSize[1]}vw`,
  } as CSSProperties;
  const tabs = [
    { label: "Semua", href: "/shop", isActive: !activeCategory },
    ...categories.map((category) => ({
      label: category.name,
      href: `/category/${category.slug}`,
      isActive: category.slug === activeCategory,
    })),
  ];

  let emptyMessage = "Lagi habis semua. Cek lagi nanti.";
  if (hasError) emptyMessage = "Barang lagi nggak bisa dimuat. Coba lagi nanti.";
  else if (soldOut.length === 0) emptyMessage = "Belum ada barang di sini.";

  return (
    <main>
      <section className={`${styles.header} ${shared.paper}`}>
        <SiteNav brandName={brandName} logoUrl={logoUrl} />
        <Image src={spray} alt="" className={styles.spray} sizes="(max-width: 760px) 116vw, 50vw" priority />
        <h1 className={shared.block} style={titleStyle} aria-label={title}>
          {titleLines.map((line) => (
            <span key={line}>{line} </span>
          ))}
        </h1>
        {!hasError && (
          <p className={`${shared.graffiti} ${styles.count}`}>
            {ready.length > 0 ? `${ready.length} ready` : "habis"}
          </p>
        )}
      </section>
      <SloganBand />
      <section className={`${styles.rack} ${shared.wall}`}>
        <div className={styles.rackHead}>
          <h2 className={shared.gothic}>Ready</h2>
          <nav aria-label="Kategori" className={styles.tabs}>
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                scroll={false}
                aria-current={tab.isActive ? "page" : undefined}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        </div>
        {ready.length > 0 ? (
          <div className={styles.grid}>
            {ready.map((product) => <CatalogCard key={product.id} product={product} />)}
          </div>
        ) : (
          <p className={`${shared.block} ${styles.empty}`}>{emptyMessage}</p>
        )}
      </section>
      {soldOut.length > 0 && (
        <section className={`${styles.soldOut} ${shared.toner}`}>
          <span className={shared.torn} aria-hidden="true" />
          <h2 className={shared.gothic}>Habis</h2>
          <p>Buka barangnya, terus minta restock.</p>
          <div className={styles.grid}>
            {soldOut.map((product) => <CatalogCard key={product.id} product={product} />)}
          </div>
        </section>
      )}
    </main>
  );
}
