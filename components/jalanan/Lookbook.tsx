"use client";

import Image from "next/image";
import { useState } from "react";
import type { LookbookSpot } from "@/lib/home-showcase";
import circle from "@/public/jalanan/coretan-lingkaran.webp";
import groupPhoto from "@/public/jalanan/foto-lookbook.jpg";
import outfitPhoto from "@/public/jalanan/foto-full-outfit.jpg";
import type { ProductSize } from "@/types/database";
import { useCartDrawer } from "./CartDrawerProvider";
import Tape from "./Tape";
import styles from "./Jalanan.module.css";

function BuyCard({ spot }: { spot: LookbookSpot }) {
  const { addItem } = useCartDrawer();
  const { product } = spot;
  const [size, setSize] = useState<ProductSize | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    if (product.sizes.length > 0 && !size) {
      setError("Pilih ukuran dulu.");
      return;
    }
    setPending(true);
    setError(await addItem(product.id, size));
    setPending(false);
  }

  return (
    <div className={`${styles.buyCard} ${styles.paper}`} aria-live="polite">
      <Tape top={-20} right={-34} rotate={24} />
      <h3 className={styles.block}>
        <a href={product.href}>{spot.name}</a>
      </h3>
      <p>{spot.note} {product.inStock ? product.price : "Habis."}</p>
      {product.inStock ? (
        <>
          {product.sizes.length > 0 && (
            <div className={styles.sizes} role="group" aria-label="Pilih ukuran">
              {product.sizes.map((option) => (
                <button
                  key={option.size}
                  type="button"
                  aria-pressed={size === option.size}
                  aria-label={option.available ? undefined : `${option.size}, habis`}
                  disabled={!option.available}
                  onClick={() => {
                    setSize(option.size);
                    setError(null);
                  }}
                >
                  {option.size}
                </button>
              ))}
            </div>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button type="button" className={styles.cta} onClick={handleAdd} disabled={pending}>
            {pending ? "Bentar..." : "Masukkan keranjang"}
          </button>
        </>
      ) : (
        <a
          className={styles.cta}
          href={spot.restockHref ?? product.href}
          {...(spot.restockHref ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {spot.restockHref ? "Minta restock" : "Lihat barang"}
        </a>
      )}
    </div>
  );
}

export default function Lookbook({ spots }: { spots: LookbookSpot[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active: LookbookSpot | undefined = spots[activeIndex];

  return (
    <section id="look" className={`${styles.look} ${styles.toner}`}>
      <span className={styles.torn} aria-hidden="true" />
      <h2 className={styles.gothic}>Pakai kayak mereka</h2>
      <div className={styles.lookGrid}>
        <div className={styles.lookPhoto}>
          <Image
            src={groupPhoto}
            alt="Dua model pakai kaos F*CK THE RULER, kaos C.U.C CHROME, dan beanie Catchus"
            sizes="(max-width: 760px) 90vw, 58vw"
          />
          {active && (
            <Image src={circle} alt="" className={styles.lookCircle} style={active.circle} sizes="25vw" />
          )}
          {spots.map((spot, index) => (
            <button
              key={spot.number}
              type="button"
              className={styles.lookDot}
              style={spot.dot}
              onClick={() => setActiveIndex(index)}
              aria-label={`Lihat ${spot.name}`}
              aria-pressed={index === activeIndex}
            >
              {spot.number}
            </button>
          ))}
        </div>
        <div className={styles.lookSide}>
          <div className={styles.outfitPhoto}>
            <Tape width={120} top={-24} left="50%" rotate={-5} />
            <Image
              src={outfitPhoto}
              alt="Model pakai kaos F*CK THE RULER, tampak penuh"
              sizes="(max-width: 760px) 58vw, 24vw"
            />
          </div>
          {active && <BuyCard key={active.number} spot={active} />}
        </div>
      </div>
    </section>
  );
}
