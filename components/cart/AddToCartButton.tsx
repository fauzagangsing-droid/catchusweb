"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addProductToCart, friendlyCartError } from "@/lib/cart";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";
import { useCart } from "@/hooks/useCart";
import type { ProductSize, ProductSizeInventory } from "@/types/database";
import styles from "./AddToCartButton.module.css";

interface AddToCartButtonProps {
  productId: string;
  productName: string;
  price: string;
  stock: number;
  sizes: ProductSizeInventory[];
}

export default function AddToCartButton({
  productId,
  productName,
  price,
  stock,
  sizes,
}: AddToCartButtonProps) {
  const router = useRouter();
  const { refreshCart } = useCart();
  const [pendingAction, setPendingAction] = useState<"cart" | "buy_now" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(null);
  const [actionsVisible, setActionsVisible] = useState(true);
  const sizeSelectorRef = useRef<HTMLFieldSetElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);

  // The mobile purchase bar only appears while the regular buttons are off screen.
  useEffect(() => {
    const actions = actionsRef.current;
    if (!actions) return;
    const observer = new IntersectionObserver(([entry]) => {
      setActionsVisible(entry.isIntersecting);
    });
    observer.observe(actions);
    return () => observer.disconnect();
  }, []);

  const enabledSizes = sizes.filter((size) => size.is_enabled);
  const requiresSize = enabledSizes.length > 0;

  async function handleAddToCart(buyNow = false) {
    if (requiresSize && !selectedSize) {
      setAdded(false);
      setMessage("Pilih ukuran sebelum melanjutkan.");
      return;
    }
    setPendingAction(buyNow ? "buy_now" : "cart");
    setMessage(null);
    setAdded(false);

    try {
      const supabase = createCustomerBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        const returnPath = `${window.location.pathname}${window.location.search}`;
        router.push(`/login?next=${encodeURIComponent(returnPath)}`);
        return;
      }

      await addProductToCart(productId, 1, selectedSize, supabase);
      await refreshCart();
      if (buyNow) {
        router.push("/checkout");
        return;
      }
      setAdded(true);
      setMessage(`${productName} berhasil ditambahkan ke keranjang.`);
    } catch (error) {
      setMessage(
        friendlyCartError(error instanceof Error ? error.message : "")
      );
    } finally {
      setPendingAction(null);
    }
  }

  function showSizeSelector() {
    sizeSelectorRef.current?.scrollIntoView({ block: "center" });
    sizeSelectorRef.current
      ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?.focus({ preventScroll: true });
  }

  const outOfStock = requiresSize
    ? enabledSizes.every((size) => size.stock < 1)
    : stock < 1;

  return (
    <div className={styles.wrapper}>
      {requiresSize && (
        <fieldset className={styles.sizeSelector} ref={sizeSelectorRef}>
          <legend>Choose size</legend>
          <div className={styles.sizeOptions}>
            {enabledSizes.map((size) => {
              const unavailable = size.stock < 1;
              return (
                <button
                  key={size.size}
                  type="button"
                  className={selectedSize === size.size ? styles.selectedSize : ""}
                  onClick={() => {
                    setSelectedSize(size.size);
                    setMessage(null);
                    setAdded(false);
                  }}
                  disabled={unavailable || Boolean(pendingAction)}
                  aria-pressed={selectedSize === size.size}
                  aria-label={
                    unavailable ? `Size ${size.size}, out of stock` : `Size ${size.size}`
                  }
                >
                  {size.size}
                </button>
              );
            })}
          </div>
          <span>Select one available size before adding this product.</span>
        </fieldset>
      )}
      <div className={styles.actions} ref={actionsRef}>
        <button
          type="button"
          className={styles.button}
          onClick={() => handleAddToCart(false)}
          disabled={Boolean(pendingAction) || outOfStock}
        >
          <i className="ri-shopping-cart-2-line" aria-hidden="true" />
          {outOfStock ? "Stok Habis" : pendingAction === "cart" ? "Menambahkan..." : "Tambah ke Keranjang"}
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.buyNow}`}
          onClick={() => handleAddToCart(true)}
          disabled={Boolean(pendingAction) || outOfStock}
        >
          <i className="ri-flashlight-line" aria-hidden="true" />
          {outOfStock ? "Stok Habis" : pendingAction === "buy_now" ? "Memproses..." : "Beli Sekarang"}
        </button>
      </div>
      {message && (
        <p
          className={added ? styles.success : styles.error}
          role={added ? "status" : "alert"}
        >
          {message} {added && <Link href="/cart">Lihat keranjang</Link>}
        </p>
      )}
      {!outOfStock && (
        <div className={`${styles.stickyBar} ${actionsVisible ? "" : styles.stickyBarVisible}`}>
          <div className={styles.stickyInfo}>
            <strong>{price}</strong>
            {message && !added ? (
              // The full message above is the one announced to screen readers.
              <span className={styles.stickyError} aria-hidden="true">{message}</span>
            ) : (
              selectedSize && <span>Ukuran {selectedSize}</span>
            )}
          </div>
          {added ? (
            <Link href="/cart" className={styles.button}>Lihat Keranjang</Link>
          ) : requiresSize && !selectedSize ? (
            <button type="button" className={styles.button} onClick={showSizeSelector}>
              Pilih Ukuran
            </button>
          ) : (
            <button
              type="button"
              className={styles.button}
              onClick={() => handleAddToCart(false)}
              disabled={Boolean(pendingAction)}
            >
              {pendingAction === "cart" ? "Menambahkan..." : "Tambah ke Keranjang"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
