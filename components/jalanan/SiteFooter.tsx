import Image from "next/image";
import Link from "next/link";
import { whatsappHref } from "@/lib/showcase";
import { safeNavigationHref } from "@/lib/safe-url";
import logo from "@/public/jalanan/logo-putih.webp";
import type { WebsiteSettings } from "@/types/database";
import styles from "./Jalanan.module.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getContactLinks(settings: WebsiteSettings) {
  const email = settings.email?.trim();
  return [
    { label: "WhatsApp", href: whatsappHref(settings.whatsapp) },
    { label: "Email", href: email && EMAIL_PATTERN.test(email) ? `mailto:${email}` : null },
    { label: "Instagram", href: safeNavigationHref(settings.instagram_url) },
    { label: "TikTok", href: safeNavigationHref(settings.tiktok_url) },
    { label: "Facebook", href: safeNavigationHref(settings.facebook_url) },
    { label: "Shopee", href: safeNavigationHref(settings.shopee_url) },
    { label: "Tokopedia", href: safeNavigationHref(settings.tokopedia_url) },
    { label: "TikTok Shop", href: safeNavigationHref(settings.tiktok_shop_url) },
  ].flatMap(({ label, href }) => (href ? [{ label, href }] : []));
}

export default function SiteFooter({ settings }: { settings: WebsiteSettings }) {
  return (
    <footer id="kontak" className={`${styles.footer} ${styles.toner}`}>
      <span className={`${styles.torn} ${styles.tornShifted}`} aria-hidden="true" />
      <Image src={logo} alt={settings.brand_name} className={styles.footerLogo} sizes="92vw" />
      <div className={`${styles.block} ${styles.footerLinks}`}>
        {getContactLinks(settings).map((link) => (
          <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer">
            {link.label}
          </a>
        ))}
        <Link href="/privacy">Privasi</Link>
        <Link href="/terms">Syarat</Link>
        <span>{settings.copyright_text}</span>
      </div>
    </footer>
  );
}
