import Image from "next/image";
import type { ShowcaseProduct } from "@/lib/showcase";
import styles from "./Jalanan.module.css";

interface ProductPhotoProps {
  product: ShowcaseProduct;
  sizes: string;
  className?: string;
  priority?: boolean;
}

/** Store photo without a frame, cropped to the shape set for the product. */
export default function ProductPhoto({ product, sizes, className = "", priority }: ProductPhotoProps) {
  return (
    <div className={`${styles.productPhoto} ${className}`} style={{ aspectRatio: product.imageRatio }}>
      <Image
        src={product.image}
        alt={product.name}
        fill
        priority={priority}
        sizes={sizes}
        style={{
          objectFit: product.imageZoom > 1 ? "cover" : "contain",
          scale: product.imageZoom,
        }}
      />
    </div>
  );
}
