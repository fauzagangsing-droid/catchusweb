"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { resolveProductImage } from "@/lib/adapters";
import {
  calculateCartTotals,
  getCartItemAvailableStock,
  isCartItemAvailable,
} from "@/lib/cart";
import { authPageHref } from "@/lib/customer-auth";
import { formatPosterPrice, framePhoto, productLabel } from "@/lib/showcase";
import type { CartItemWithProduct } from "@/types/database";
import { useCartDrawer } from "./CartDrawerProvider";
import PaperDialog from "./PaperDialog";
import styles from "./Jalanan.module.css";

function CartLine({ item }: { item: CartItemWithProduct }) {
  const { busyItemId, changeQuantity, closeCart, removeItem } = useCartDrawer();
  const { product } = item;
  const label = product ? productLabel(product) : "Produk tidak tersedia";
  const stock = getCartItemAvailableStock(item);
  const isBusy = busyItemId !== null;

  return (
    <li className={styles.cartLine}>
      <div className={styles.cartImage}>
        <Image src={framePhoto(resolveProductImage(product)).image} alt="" fill sizes="76px" />
      </div>
      <div>
        {product ? (
          <Link
            href={`/product/${product.slug}`}
            className={`${styles.block} ${styles.cartName}`}
            title={product.name}
            onClick={closeCart}
          >
            {label}
          </Link>
        ) : (
          <span className={`${styles.block} ${styles.cartName}`}>{label}</span>
        )}
        <p>
          {item.selected_size
            ? `Ukuran ${item.selected_size}`
            : product && `${formatPosterPrice(product.price)} per pcs`}
        </p>
        {product && stock < item.quantity && (
          <p className={styles.error}>Stok tinggal {stock}.</p>
        )}
      </div>
      <b>{product && formatPosterPrice(product.price * item.quantity)}</b>
      <div className={styles.stepper}>
        <button
          type="button"
          onClick={() => changeQuantity(item, item.quantity - 1)}
          disabled={isBusy || !product}
          aria-label={`Kurangi ${label}`}
        >
          −
        </button>
        <span aria-live="polite">{item.quantity}</span>
        <button
          type="button"
          onClick={() => changeQuantity(item, item.quantity + 1)}
          disabled={isBusy || item.quantity >= stock}
          aria-label={`Tambah ${label}`}
        >
          +
        </button>
        <button
          type="button"
          className={styles.remove}
          onClick={() => removeItem(item)}
          disabled={isBusy}
          aria-label={`Hapus ${label}`}
        >
          Hapus
        </button>
      </div>
    </li>
  );
}

function CartContents() {
  const { items, status, closeCart } = useCartDrawer();
  const pathname = usePathname();

  if (status === "loading") {
    return <p className={styles.receiptNote} role="status">Memuat keranjang...</p>;
  }

  if (status === "guest") {
    return (
      <>
        <p className={styles.receiptNote}>Masuk dulu, baru keranjang bisa diisi.</p>
        <Link
          href={authPageHref("/login", pathname)}
          className={styles.cta}
        >
          Masuk
        </Link>
        <Link href={authPageHref("/register", pathname)} className={styles.receiptLink}>
          Belum punya akun? Daftar
        </Link>
      </>
    );
  }

  if (items.length === 0) {
    return (
      <>
        <p className={styles.receiptNote}>Masih kosong. Ambil dulu satu.</p>
        <button type="button" className={styles.cta} onClick={closeCart}>
          Balik belanja
        </button>
      </>
    );
  }

  const canCheckOut = items.every(isCartItemAvailable);

  return (
    <>
      <ul className={styles.cartList}>
        {items.map((item) => (
          <CartLine key={item.id} item={item} />
        ))}
      </ul>
      <div className={styles.total}>
        <span className={styles.block}>Total</span>
        <span className={styles.gothic}>
          {formatPosterPrice(calculateCartTotals(items).grandTotal)}
        </span>
      </div>
      <p className={styles.totalNote}>Belum termasuk ongkir.</p>
      {canCheckOut ? (
        <Link href="/checkout" className={styles.cta}>Checkout</Link>
      ) : (
        <>
          <p className={styles.error}>
            Hapus atau kurangi barang yang stoknya habis dulu.
          </p>
          <button type="button" className={styles.cta} disabled>Checkout</button>
        </>
      )}
      <Link href="/cart" className={styles.receiptLink} onClick={closeCart}>
        Lihat keranjang lengkap
      </Link>
    </>
  );
}

export default function CartDrawer() {
  const { closeCart, error } = useCartDrawer();

  return (
    <PaperDialog title="Keranjang" closeLabel="Tutup keranjang" onClose={closeCart}>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <CartContents />
    </PaperDialog>
  );
}
