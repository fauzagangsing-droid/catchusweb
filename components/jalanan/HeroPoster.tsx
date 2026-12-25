import Image from "next/image";
import Link from "next/link";
import type { ShowcaseProduct } from "@/lib/home-showcase";
import logo from "@/public/jalanan/logo-hitam.webp";
import model from "@/public/jalanan/model-ruler-hero.webp";
import spray from "@/public/jalanan/semprotan-merah.webp";
import SiteNav from "./SiteNav";
import Tape from "./Tape";
import styles from "./Jalanan.module.css";

const SLOGANS = ["Be yourself", "Never surrender", "Catchus Club"];
/** Enough copies to keep the band filled on wide screens while it scrolls. */
const BAND_COPIES = 8;

interface HeroPosterProps {
  brandName: string;
  logoUrl: string | null;
  product: ShowcaseProduct | null;
}

export default function HeroPoster({ brandName, logoUrl, product }: HeroPosterProps) {
  return (
    <>
      <section className={`${styles.hero} ${styles.paper}`}>
        <SiteNav brandName={brandName} logoUrl={logoUrl} />
        <Image src={logo} alt={brandName} className={styles.heroLogo} sizes="(max-width: 760px) 144vw, 97vw" priority />
        <Image src={spray} alt="" className={styles.heroSpray} sizes="(max-width: 760px) 112vw, 60vw" priority />
        <Image
          src={model}
          alt="Model pakai kaos F*CK THE RULER, gaya fotokopian"
          className={styles.heroModel}
          sizes="(max-width: 760px) 104vw, 46vw"
          priority
        />
        <h1>
          <span className={`${styles.graffiti} ${styles.heroTagLeft}`}>be <br />yourself</span>{" "}
          <span className={`${styles.graffiti} ${styles.heroTagRight}`}>never <br />surrender</span>
        </h1>
        {product && (
          <Link className={styles.sticker} href={product.href}>
            <Tape width={110} top={-18} left={48} rotate={5} />
            <span className={styles.block}>{product.label}</span>
            <span className={styles.gothic}>{product.priceTag}</span>
            <span className={styles.cta}>{product.inStock ? "Ambil" : "Lihat"}</span>
          </Link>
        )}
      </section>
      <div className={styles.band} aria-hidden="true">
        <div className={styles.bandRun}>
          {Array.from({ length: BAND_COPIES }, (_, copy) => (
            <span key={copy}>
              {SLOGANS.map((slogan) => (
                <span key={slogan}>{slogan} <i>✕</i> </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
