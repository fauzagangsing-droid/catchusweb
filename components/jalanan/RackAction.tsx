"use client";

import Link from "next/link";
import { useState } from "react";
import type { ShowcaseProduct } from "@/lib/home-showcase";
import { useCartDrawer } from "./CartDrawerProvider";
import styles from "./Jalanan.module.css";

/** Longer names do not fit next to "Ambil" on one line of the poster button. */
const MAX_BUTTON_NAME_LENGTH = 10;

export function TakenMark({ productId }: { productId: string }) {
  const { items } = useCartDrawer();
  if (!items.some((item) => item.product_id === productId)) return null;
  return (
    <span className={`${styles.graffiti} ${styles.taken}`} aria-hidden="true">
      diambil
    </span>
  );
}

export default function RackAction({ product }: { product: ShowcaseProduct }) {
  const { addItem } = useCartDrawer();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (product.sizes.length > 0) {
    return (
      <Link className={styles.posterButton} href={product.href}>Pilih ukuran</Link>
    );
  }

  async function handleAdd() {
    setPending(true);
    setError(await addItem(product.id, null));
    setPending(false);
  }

  const buttonName =
    product.label.length <= MAX_BUTTON_NAME_LENGTH
      ? `Ambil ${product.label.toLowerCase()}`
      : "Ambil";

  return (
    <>
      {error && <p className={styles.posterError} role="alert">{error}</p>}
      <button
        type="button"
        className={styles.posterButton}
        onClick={handleAdd}
        disabled={pending}
        aria-label={`Ambil ${product.name}`}
      >
        {pending ? "Bentar..." : buttonName}
      </button>
    </>
  );
}
