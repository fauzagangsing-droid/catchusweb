import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import spray from "@/public/jalanan/semprotan-merah.webp";
import SiteNav from "./SiteNav";
import shared from "./Jalanan.module.css";
import styles from "./PageHeader.module.css";

interface PageHeaderProps {
  brandName: string;
  logoUrl: string | null;
  title: string;
  /** Title lines on narrow screens. Wide screens join them on one line. */
  titleLines: string[];
  /** Title size in vw on wide and on narrow screens. */
  titleSize: [wide: number, narrow: number];
  /** Short graffiti in the corner. */
  tag: string | null;
  /** Replaces the main navigation. */
  nav?: ReactNode;
}

export default function PageHeader({
  brandName,
  logoUrl,
  title,
  titleLines,
  titleSize,
  tag,
  nav,
}: PageHeaderProps) {
  const titleStyle = {
    "--size": `${titleSize[0]}vw`,
    "--size-narrow": `${titleSize[1]}vw`,
  } as CSSProperties;

  return (
    <section className={`${styles.header} ${shared.paper}`}>
      {nav ?? <SiteNav brandName={brandName} logoUrl={logoUrl} />}
      <Image src={spray} alt="" className={styles.spray} sizes="(max-width: 760px) 116vw, 50vw" priority />
      <h1 className={shared.block} style={titleStyle} aria-label={title}>
        {titleLines.map((line) => (
          <span key={line}>{line} </span>
        ))}
      </h1>
      {tag && <p className={`${shared.graffiti} ${styles.count}`}>{tag}</p>}
    </section>
  );
}
