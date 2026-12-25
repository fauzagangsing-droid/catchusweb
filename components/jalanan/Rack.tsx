import Image from "next/image";
import Link from "next/link";
import type { ShowcaseProduct } from "@/lib/home-showcase";
import RackAction, { TakenMark } from "./RackAction";
import Tape from "./Tape";
import styles from "./Jalanan.module.css";

const POSTER_COLORS = [styles.posterRed, styles.posterPaper, styles.posterBlue];

function Poster({ product, color }: { product: ShowcaseProduct; color: string }) {
  return (
    <article className={`${styles.poster} ${color}`}>
      <Link className={styles.posterLink} href={product.href} aria-label={`Lihat ${product.name}`} />
      <Tape top={-22} left="50%" rotate={-4} />
      <h3 className={`${styles.block} ${styles.posterName} ${product.label.length > 10 ? styles.posterNameLong : ""}`}>
        {product.label}
      </h3>
      <div className={styles.posterImage} style={{ aspectRatio: product.imageRatio }}>
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 760px) 100vw, 33vw"
          style={{
            objectFit: product.imageZoom > 1 ? "cover" : "contain",
            scale: product.imageZoom,
          }}
        />
      </div>
      <span className={`${styles.gothic} ${styles.posterPrice}`} aria-hidden="true">
        {product.priceTag}
      </span>
      <p className={styles.posterMeta}>
        <b>{product.price}</b>
        <span>{product.info}</span>
      </p>
      <TakenMark productId={product.id} />
      <RackAction product={product} />
    </article>
  );
}

interface RackProps {
  products: ShowcaseProduct[];
  productCount: number;
}

export default function Rack({ products, productCount }: RackProps) {
  return (
    <section id="rak" className={`${styles.rack} ${styles.wall}`}>
      {/* Cart, checkout and product pages still link to /#produk. */}
      <span id="produk" className={styles.anchor} />
      <h2 className={styles.gothic}>Ready</h2>
      {products.length > 0 ? (
        <div className={styles.posters}>
          {products.map((product, index) => (
            <Poster
              key={product.id}
              product={product}
              color={POSTER_COLORS[index % POSTER_COLORS.length]}
            />
          ))}
        </div>
      ) : (
        <p className={`${styles.block} ${styles.rackEmpty}`}>Rak lagi kosong. Cek lagi nanti.</p>
      )}
      <Link href="/shop" className={styles.allProducts}>
        Semua barang{productCount > 0 && ` (${productCount})`}
      </Link>
    </section>
  );
}
