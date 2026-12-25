import Image from "next/image";
import Link from "next/link";
import ProductReviews from "@/components/reviews/ProductReviews";
import type { ProductWithRelations } from "@/types/database";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./ProductPage.module.css";

interface ProductDetailsProps {
  product: ProductWithRelations;
  /** Leaves out the gallery when the poster already shows the only photo. */
  hasPhotoInPoster: boolean;
}

function Photos({ product }: { product: ProductWithRelations }) {
  const photos = [...product.product_images].sort(
    (a, b) => Number(b.is_thumbnail) - Number(a.is_thumbnail)
  );

  return (
    <div className={styles.photos}>
      {photos.map((photo, index) => (
        <figure key={photo.id}>
          <Tape width={120} top={-22} left="50%" rotate={index % 2 ? 5 : -4} />
          <Image
            src={photo.image_url}
            alt={`${product.name}, foto ${index + 1}`}
            fill
            sizes={index === 0 ? "(max-width: 760px) 90vw, 54vw" : "(max-width: 760px) 45vw, 27vw"}
          />
        </figure>
      ))}
    </div>
  );
}

export default function ProductDetails({ product, hasPhotoInPoster }: ProductDetailsProps) {
  const facts = [
    { term: "Kategori", value: product.category?.name },
    { term: "Brand", value: product.brand },
    { term: "SKU", value: product.sku },
    { term: "Berat", value: `${product.weight.toLocaleString("id-ID")} kg` },
  ].filter((fact) => fact.value);
  const showPhotos = product.product_images.length > (hasPhotoInPoster ? 1 : 0);

  return (
    <section className={`${styles.details} ${shared.toner}`}>
      <h2 className={shared.gothic}>Dari dekat</h2>
      <div className={`${styles.detailsGrid} ${showPhotos ? "" : styles.withoutPhotos}`}>
        {showPhotos && <Photos product={product} />}
        <div className={`${styles.sheet} ${shared.paper}`}>
          <Tape top={-22} right={-34} rotate={24} />
          <nav aria-label="Breadcrumb">
            <Link href="/">Beranda</Link>
            <Link href="/#produk">Barang</Link>
          </nav>
          <h3 className={shared.block}>{product.name}</h3>
          {product.featured && <span className={styles.featured}>Featured</span>}
          <dl>
            {facts.map((fact) => (
              <div key={fact.term}>
                <dt>{fact.term}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          {product.description && <p className={styles.description}>{product.description}</p>}
          <h4 className={shared.block}>Pengiriman</h4>
          <p>Dipacking aman sebelum dikirim. Ongkir dan estimasi sampai dihitung waktu checkout.</p>
        </div>
        <ProductReviews productId={product.id} />
      </div>
    </section>
  );
}
