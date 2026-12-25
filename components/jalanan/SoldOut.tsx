import Image from "next/image";
import type { SoldOutShowcase } from "@/lib/showcase";
import cross from "@/public/jalanan/coretan-silang.webp";
import model from "@/public/jalanan/model-cuc-chrome.webp";
import Tape from "./Tape";
import styles from "./Jalanan.module.css";

const TAB_COUNT = 6;

function Flyer({ soldOut }: { soldOut: SoldOutShowcase }) {
  const { crossedOut, names, restockHref } = soldOut;
  const className = `${styles.flyer} ${styles.paper}`;
  const content = (
    <>
      <Tape top={-14} left={-44} rotate={-32} />
      <h3 className={styles.block}>Telat.<br />Sudah ludes.</h3>
      <p>
        {names.join(" dan ")}.{" "}
        {restockHref && "Sobek satu, chat WhatsApp, kami kabari kalau restock."}
      </p>
      <span className={styles.flyerImage} style={{ aspectRatio: 851 / 776 }}>
        <Image
          src={crossedOut.image}
          alt={crossedOut.name}
          fill
          sizes="(max-width: 760px) 60vw, 28vw"
          className={crossedOut.isCutout ? undefined : styles.flyerPhotoOnWhite}
          style={{ scale: crossedOut.imageZoom }}
        />
        <Image src={cross} alt="" className={styles.flyerCross} sizes="25vw" />
      </span>
      {restockHref && (
        <span className={styles.flyerTabs} aria-hidden="true">
          {Array.from({ length: TAB_COUNT }, (_, tab) => (
            <span key={tab}>Restock?</span>
          ))}
        </span>
      )}
    </>
  );

  return restockHref ? (
    <a className={className} href={restockHref} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}

export default function SoldOut({ soldOut }: { soldOut: SoldOutShowcase | null }) {
  if (!soldOut) return null;

  return (
    <section id="arsip" className={styles.soldOut}>
      <h2 className={`${styles.gothic} ${styles.soldOutTitle}`}>Habis</h2>
      {soldOut.showModel ? (
        <Image
          src={model}
          alt="Model pakai kaos C.U.C CHROME"
          className={styles.soldOutModel}
          sizes="(max-width: 760px) 92vw, 50vw"
        />
      ) : (
        <span />
      )}
      <Flyer soldOut={soldOut} />
    </section>
  );
}
