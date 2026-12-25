"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { resolveProductImage } from "@/lib/adapters";
import {
  calculateCartTotals,
  getCartItemAvailableStock,
  isCartItemAvailable,
} from "@/lib/cart";
import { formatPosterPrice, framePhoto, productLabel } from "@/lib/showcase";
import type { CartItemWithProduct } from "@/types/database";
import { useCartDrawer } from "./CartDrawerProvider";
import PageHeader from "./PageHeader";
import ProductPhoto from "./ProductPhoto";
import SloganBand from "./SloganBand";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./CartPage.module.css";

const TITLE = "Keranjang";

function CartCard({ item }: { item: CartItemWithProduct }) {
  const { busyItemId, changeQuantity, removeItem } = useCartDrawer();
  const { product } = item;
  const label = product ? productLabel(product) : "Produk tidak tersedia";
  const stock = getCartItemAvailableStock(item);
  const isBusy = busyItemId !== null;

  return (
    <li className={`${styles.card} ${shared.paper}`}>
      <Tape width={110} top={-18} left={40} rotate={-4} />
      <div className={styles.photo}>
        <ProductPhoto
          product={{ name: "", ...framePhoto(resolveProductImage(product)) }}
          sizes="(max-width: 760px) 30vw, 180px"
        />
      </div>
      <div className={styles.details}>
        <h2 className={shared.block}>
          {product ? (
            <Link href={`/product/${product.slug}`} title={product.name}>{label}</Link>
          ) : (
            label
          )}
        </h2>
        {(item.selected_size || item.selected_color) && (
          <p className={styles.variant}>
            {item.selected_size && <span>Ukuran {item.selected_size}</span>}
            {item.selected_color && <span>Warna {item.selected_color}</span>}
          </p>
        )}
        {product && <p>{formatPosterPrice(product.price)} per pcs</p>}
        {product && stock < item.quantity && (
          <p className={shared.error}>
            {stock > 0 ? `Stok tinggal ${stock}.` : "Stok habis."}
          </p>
        )}
      </div>
      {product && (
        <p className={`${shared.gothic} ${styles.subtotal}`}>
          <span className={styles.hiddenText}>Subtotal </span>
          {formatPosterPrice(product.price * item.quantity)}
        </p>
      )}
      <div className={`${shared.stepper} ${styles.stepper}`}>
        {product && (
          <>
            <button
              type="button"
              onClick={() => changeQuantity(item, item.quantity - 1)}
              disabled={isBusy || item.quantity <= 1 || stock < 1}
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
          </>
        )}
        <button
          type="button"
          className={shared.remove}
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

function Summary({ items }: { items: CartItemWithProduct[] }) {
  const totals = calculateCartTotals(items);
  const canCheckOut = items.every(isCartItemAvailable);

  return (
    <aside className={styles.summary} aria-labelledby="ringkasan">
      <h2 id="ringkasan" className={shared.gothic}>Total</h2>
      <dl>
        <div>
          <dt>Subtotal ({totals.itemCount} barang)</dt>
          <dd>{formatPosterPrice(totals.subtotal)}</dd>
        </div>
        <div>
          <dt>Total berat</dt>
          <dd>{totals.totalWeight.toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg</dd>
        </div>
        <div>
          <dt>Ongkir</dt>
          <dd>Dihitung waktu checkout</dd>
        </div>
      </dl>
      <p className={`${shared.gothic} ${styles.grandTotal}`}>
        {formatPosterPrice(totals.grandTotal)}
      </p>
      {canCheckOut ? (
        <Link href="/checkout" className={shared.cta}>Checkout</Link>
      ) : (
        <>
          <p className={shared.error}>Hapus atau kurangi barang yang stoknya habis dulu.</p>
          <button type="button" className={shared.cta} disabled>Checkout</button>
        </>
      )}
      <Link href="/shop" className={shared.receiptLink}>Lanjut belanja</Link>
    </aside>
  );
}

function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className={`${styles.notice} ${shared.paper}`}>
      <Tape top={-24} left="50%" rotate={-3} />
      <p className={shared.block} role="status">{text}</p>
      {children}
    </div>
  );
}

function CartBody() {
  const { items, status, error } = useCartDrawer();

  if (status === "loading") return <Notice text="Memuat keranjang..." />;

  if (status === "guest") {
    return (
      <Notice text="Masuk dulu, baru keranjang bisa dibuka.">
        <Link href="/login?next=/cart" className={shared.cta}>Masuk</Link>
      </Notice>
    );
  }

  if (items.length === 0) {
    // A failed load also leaves the list empty, which says nothing about the cart.
    return (
      <Notice text={error ?? "Masih kosong. Ambil dulu satu."}>
        <Link href="/shop" className={shared.cta}>Lihat semua barang</Link>
      </Notice>
    );
  }

  return (
    <>
      {error && <p className={`${styles.alert} ${shared.error}`} role="alert">{error}</p>}
      <div className={styles.layout}>
        <ul className={styles.list} aria-label="Barang di keranjang">
          {items.map((item) => <CartCard key={item.id} item={item} />)}
        </ul>
        <Summary items={items} />
      </div>
    </>
  );
}

interface CartPageProps {
  brandName: string;
  logoUrl: string | null;
}

/** The full cart. Shares its items and actions with the cart receipt. */
export default function CartPage({ brandName, logoUrl }: CartPageProps) {
  const { items } = useCartDrawer();
  const { itemCount } = calculateCartTotals(items);

  return (
    <main>
      <PageHeader
        brandName={brandName}
        logoUrl={logoUrl}
        title={TITLE}
        titleLines={[TITLE]}
        titleSize={[17, 21]}
        tag={itemCount > 0 ? `${itemCount} barang` : null}
      />
      <SloganBand />
      <section className={`${styles.cart} ${shared.wall}`}>
        <CartBody />
      </section>
    </main>
  );
}
