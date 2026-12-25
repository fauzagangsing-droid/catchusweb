import Image from "next/image";
import type { CSSProperties } from "react";
import type { ProductPageShowcase } from "@/lib/showcase";
import spray from "@/public/jalanan/semprotan-merah.webp";
import BuyBox, { type MarketplaceLink } from "./BuyBox";
import ProductPhoto from "./ProductPhoto";
import SiteNav from "./SiteNav";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./ProductPage.module.css";

const FIGURE_SIZES = "(max-width: 760px) 90vw, 46vw";

interface ProductPosterProps {
  brandName: string;
  logoUrl: string | null;
  showcase: ProductPageShowcase;
  marketplaces: MarketplaceLink[];
}

function Stage({ showcase }: { showcase: ProductPageShowcase }) {
  const { product, headline, headlineSize, model, tag } = showcase;
  const headlineStyle = {
    "--size": `${headlineSize[0]}vw`,
    "--size-narrow": `${headlineSize[1]}vw`,
  } as CSSProperties;

  return (
    <div className={styles.stage}>
      <h1 className={`${shared.block} ${styles.headline}`} style={headlineStyle}>
        <span className={styles.hiddenText}>{product.name}</span>
        {headline.map((line) => (
          <span key={line} aria-hidden="true">{line}</span>
        ))}
      </h1>
      {model ? (
        <>
          <Image src={spray} alt="" className={styles.spray} sizes="(max-width: 760px) 116vw, 58vw" priority />
          <Image src={model.src} alt={model.alt} className={styles.figure} sizes={FIGURE_SIZES} priority />
        </>
      ) : (
        <div className={`${styles.figure} ${product.isCutout ? "" : styles.framed}`}>
          {!product.isCutout && <Tape top={-28} left="50%" rotate={-4} />}
          <ProductPhoto product={product} sizes={FIGURE_SIZES} priority />
        </div>
      )}
      <span className={`${shared.graffiti} ${styles.tag}`} aria-hidden="true">{tag}</span>
    </div>
  );
}

export default function ProductPoster({
  brandName,
  logoUrl,
  showcase,
  marketplaces,
}: ProductPosterProps) {
  const { product, model, extraPhoto, note, restockHref } = showcase;
  const { sale } = product;
  const isBlue = product.color === "blue";
  const look = model ? styles.withModel : isBlue ? styles.onBlue : "";

  return (
    <section className={`${styles.poster} ${isBlue ? "" : shared.paper} ${look}`}>
      <SiteNav brandName={brandName} logoUrl={logoUrl} onColor={isBlue} />
      <Stage showcase={showcase} />
      <div className={styles.label} id="beli">
        <Tape top={-24} left="50%" rotate={-3} />
        {sale && (
          <span className={styles.discount} aria-label={`Diskon ${sale.discount}`}>-{sale.discount}</span>
        )}
        <div className={styles.priceRow}>
          <span className={shared.gothic} aria-hidden="true">{product.priceTag}</span>
          <p>
            {sale && <><s>{sale.price}</s><br /></>}
            <b>{product.price}</b><br />
            {product.inStock ? `Stok ${product.stock}` : "Habis"}
          </p>
        </div>
        {note && <p className={styles.note}>{note}</p>}
        <BuyBox product={product} restockHref={restockHref} marketplaces={marketplaces} />
        <h2 className={shared.block}>Salah kirim? Cacat?</h2>
        <p>
          Kami tukar, ongkir 100% kami yang tanggung. Rekam video unboxing dulu, itu wajib buat
          komplain.
        </p>
      </div>
      {extraPhoto && (
        <div className={styles.extraPhoto}>
          <Tape top={-26} left="50%" rotate={4} />
          <Image src={extraPhoto.src} alt={extraPhoto.alt} sizes="(max-width: 760px) 80vw, 28vw" />
        </div>
      )}
    </section>
  );
}
