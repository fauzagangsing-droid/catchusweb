"use client";

import { useState } from "react";
import type { ShowcaseProduct } from "@/lib/showcase";
import type { ProductSize } from "@/types/database";
import { useCartDrawer } from "./CartDrawerProvider";
import SizePicker from "./SizePicker";
import shared from "./Jalanan.module.css";
import styles from "./ProductPage.module.css";

export interface MarketplaceLink {
  name: string;
  href: string;
}

interface BuyBoxProps {
  product: ShowcaseProduct;
  restockHref: string | null;
  marketplaces: MarketplaceLink[];
}

export default function BuyBox({ product, restockHref, marketplaces }: BuyBoxProps) {
  const { addItem, buyNow } = useCartDrawer();
  const [size, setSize] = useState<ProductSize | null>(null);
  const [pendingAction, setPendingAction] = useState<"cart" | "checkout" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleBuy(action: "cart" | "checkout") {
    if (product.sizes.length > 0 && !size) {
      setError("Pilih ukuran dulu.");
      return;
    }
    setPendingAction(action);
    setError(await (action === "cart" ? addItem : buyNow)(product.id, size));
    setPendingAction(null);
  }

  return (
    <>
      <div className={styles.buyBar}>
        <SizePicker
          options={product.sizes}
          selected={size}
          onSelect={(nextSize) => {
            setSize(nextSize);
            setError(null);
          }}
        />
        {error && <p className={shared.error} role="alert">{error}</p>}
        {product.inStock && (
          <button
            type="button"
            className={shared.cta}
            onClick={() => handleBuy("cart")}
            disabled={pendingAction !== null}
          >
            {pendingAction === "cart" ? "Bentar..." : "Masukkan keranjang"}
          </button>
        )}
        {!product.inStock && restockHref && (
          <a className={shared.cta} href={restockHref} target="_blank" rel="noopener noreferrer">
            Minta restock
          </a>
        )}
        {!product.inStock && !restockHref && (
          <button type="button" className={shared.cta} disabled>Stok habis</button>
        )}
      </div>
      <div className={styles.otherWays}>
        {product.inStock && (
          <button
            type="button"
            className={styles.buyNow}
            onClick={() => handleBuy("checkout")}
            disabled={pendingAction !== null}
          >
            {pendingAction === "checkout" ? "Bentar..." : "Beli sekarang"}
          </button>
        )}
        {marketplaces.map((marketplace, index) => (
          <a key={marketplace.name} href={marketplace.href} target="_blank" rel="noopener noreferrer">
            {index === 0 ? `atau beli di ${marketplace.name}` : marketplace.name}
          </a>
        ))}
      </div>
    </>
  );
}
