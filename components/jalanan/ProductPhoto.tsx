import Image from "next/image";
import type { ShowcaseProduct } from "@/lib/showcase";
import styles from "./Jalanan.module.css";

interface ProductPhotoProps {
  product: Pick<ShowcaseProduct, "name" | "image" | "imageRatio" | "imageZoom" | "isCutout">;
  sizes: string;
  className?: string;
  priority?: boolean;
}

/** Store photo, cropped to the shape set for it. Only cut-outs go without a frame. */
export default function ProductPhoto({ product, sizes, className = "", priority }: ProductPhotoProps) {
  return (
    <div
      className={`${styles.productPhoto} ${product.isCutout ? "" : styles.framedPhoto} ${className}`}
      data-cutout={product.isCutout}
      style={{ aspectRatio: product.imageRatio }}>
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
