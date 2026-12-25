import Image from "next/image";
import Link from "next/link";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import shared from "@/components/jalanan/Jalanan.module.css";
import model from "@/public/jalanan/model-ruler-penuh.webp";
import styles from "./Auth.module.css";

interface AuthLayoutProps {
  brandName: string;
  children: React.ReactNode;
}

export default function AuthLayout({ brandName, children }: AuthLayoutProps) {
  return (
    <div className={`${shared.page} ${jalananFontVariables} ${styles.layout}`}>
      <header className={`${shared.nav} ${styles.nav}`}>
        <Link href="/">{brandName}</Link>
        <Link href="/" className={styles.back}>Balik ke toko</Link>
      </header>
      <div className={styles.poster} aria-hidden="true">
        <p className={`${shared.block} ${styles.slogan}`}>
          <span>Be your</span> <span>self</span>
        </p>
        <Image src={model} alt="" className={styles.model} sizes="(max-width: 900px) 60vw, 46vw" priority />
        <p className={`${shared.graffiti} ${styles.tag}`}>never surrender</p>
      </div>
      <main className={`${shared.wall} ${styles.main}`}>{children}</main>
    </div>
  );
}
