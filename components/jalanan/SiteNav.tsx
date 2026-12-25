"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import CustomerAuthNav from "@/components/auth/CustomerAuthNav";
import ProductSearch from "@/components/ProductSearch";
import { useCart } from "@/hooks/useCart";
import { useCartDrawer } from "./CartDrawerProvider";
import PaperDialog from "./PaperDialog";
import styles from "./Jalanan.module.css";

const SECTION_LINKS = [
  { href: "/#rak", label: "Rak" },
  { href: "/#look", label: "Lookbook" },
  { href: "/#arsip", label: "Arsip" },
];

interface SiteNavProps {
  brandName: string;
  logoUrl: string | null;
  /** White links, for pages that start with a coloured poster. */
  onColor?: boolean;
}

function SiteMenu({ onClose }: { onClose: () => void }) {
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    searchRef.current?.querySelector("input")?.focus({ preventScroll: true });
  }, []);

  return (
    <PaperDialog title="Cari apa?" closeLabel="Tutup menu" side="left" onClose={onClose}>
      <div ref={searchRef} className={styles.menuSearch}>
        <ProductSearch />
      </div>
      <nav aria-label="Menu lengkap" className={styles.menuLinks}>
        {SECTION_LINKS.map((link) => (
          <Link key={link.href} href={link.href} onClick={onClose}>{link.label}</Link>
        ))}
        <Link href="/shop" onClick={onClose}>Semua barang</Link>
        <Link href="/#kontak" onClick={onClose}>Kontak</Link>
      </nav>
      <ul className={styles.menuAccount}>
        <CustomerAuthNav />
      </ul>
    </PaperDialog>
  );
}

export default function SiteNav({ brandName, logoUrl, onColor = false }: SiteNavProps) {
  const { itemCount } = useCart();
  const { openCart } = useCartDrawer();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className={`${styles.nav} ${onColor ? styles.navOnColor : ""}`}>
        <nav aria-label="Menu utama">
          {logoUrl && (
            // Admin-configured logos may use any public host, which cannot be
            // allow-listed for next/image ahead of time.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={brandName} className={styles.navLogo} />
          )}
          {SECTION_LINKS.map((link) => (
            <Link key={link.href} href={link.href}>{link.label}</Link>
          ))}
          <Link href="/shop" className={styles.wideOnly}>Shop</Link>
        </nav>
        <div>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            aria-label="Cari dan menu lengkap"
          >
            <span className={styles.wideOnly}>Cari</span>
            <span className={styles.menuBars} aria-hidden="true" />
          </button>
          <Link href="/account" className={styles.wideOnly}>Akun</Link>
          <button
            type="button"
            className={styles.cartButton}
            onClick={openCart}
            aria-haspopup="dialog"
          >
            Keranjang {itemCount}
          </button>
        </div>
      </header>
      {menuOpen && <SiteMenu onClose={() => setMenuOpen(false)} />}
    </>
  );
}
