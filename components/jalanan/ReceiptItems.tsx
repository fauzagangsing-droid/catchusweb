import Image from "next/image";
import { formatPosterPrice, framePhoto } from "@/lib/showcase";
import shared from "./Jalanan.module.css";
import styles from "./ReceiptItems.module.css";

export interface ReceiptItem {
  id: string;
  label: string;
  /** Full product name, shown on hover. */
  name?: string;
  image: string;
  size: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export default function ReceiptItems({ items }: { items: ReceiptItem[] }) {
  return (
    <ul className={styles.items}>
      {items.map((item) => (
        <li key={item.id}>
          <span className={styles.itemImage}>
            <Image src={framePhoto(item.image).image} alt="" fill sizes="58px" />
          </span>
          <span>
            <strong className={shared.block} title={item.name}>{item.label}</strong>
            {item.size && <span>Ukuran {item.size}</span>}
            <span>{item.quantity} × {formatPosterPrice(item.unitPrice)}</span>
          </span>
          <b>{formatPosterPrice(item.subtotal)}</b>
        </li>
      ))}
    </ul>
  );
}
