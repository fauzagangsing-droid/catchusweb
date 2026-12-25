import Link from "next/link";
import type { PosterColor, ShowcaseProduct } from "@/lib/showcase";
import ProductPhoto from "./ProductPhoto";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./ProductPage.module.css";

const COLOR_CLASSES: Record<PosterColor, string> = {
  red: styles.cardRed,
  paper: shared.paper,
  blue: styles.cardBlue,
};

export default function CompleteTheLook({ products }: { products: ShowcaseProduct[] }) {
  if (products.length === 0) return null;

  return (
    <section className={`${styles.complete} ${shared.wall}`}>
      <h2 className={shared.gothic}>Lengkapin</h2>
      <div className={styles.cards}>
        {products.map((product, index) => (
          <Link
            key={product.id}
            href={product.href}
            className={`${styles.card} ${COLOR_CLASSES[product.color ?? "paper"]}`}
          >
            {index % 2 === 0 ? (
              <Tape top={-10} left={-30} rotate={-28} />
            ) : (
              <Tape top={-10} right={-30} rotate={28} />
            )}
            <ProductPhoto product={product} className={styles.cardPhoto} sizes="(max-width: 760px) 45vw, 24vw" />
            <span>
              <span className={shared.block}>{product.label}</span>
              <span className={shared.gothic} aria-hidden="true">{product.priceTag}</span>
              {product.price}
              {!product.inStock && ". Habis"}
              {product.isLowStock && `. Sisa ${product.stock}`}
            </span>
          </Link>
        ))}
      </div>
      <Link href="/shop" className={styles.allProducts}>Semua barang</Link>
    </section>
  );
}
