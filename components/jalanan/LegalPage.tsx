import type { ReactNode } from "react";
import { connection } from "next/server";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import { getWebsiteSettings } from "@/lib/queries";
import { safeNavigationHref } from "@/lib/safe-url";
import { whatsappHref } from "@/lib/showcase";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";
import CartDrawerProvider from "./CartDrawerProvider";
import shared from "./Jalanan.module.css";
import styles from "./LegalPage.module.css";
import orderPage from "./OrderPage.module.css";
import PageHeader from "./PageHeader";
import SiteFooter from "./SiteFooter";
import SloganBand from "./SloganBand";
import Tape from "./Tape";

export interface LegalSection {
  title: string;
  content: ReactNode;
}

interface LegalPageProps {
  title: string;
  titleSize: [wide: number, narrow: number];
  tag: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

export default async function LegalPage({
  title,
  titleSize,
  tag,
  updated,
  intro,
  sections,
}: LegalPageProps) {
  // Without this, the settings would stay as they were at build time.
  await connection();
  const settingsResult = await getWebsiteSettings();
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  const contacts = [
    { label: "WhatsApp", href: whatsappHref(settings.whatsapp) },
    { label: "Instagram", href: safeNavigationHref(settings.instagram_url) },
  ].flatMap(({ label, href }) => (href ? [{ label, href }] : []));

  return (
    <div className={`${shared.page} ${jalananFontVariables}`}>
      <CartDrawerProvider>
        <main>
          <PageHeader
            brandName={settings.brand_name}
            logoUrl={settings.logo_url}
            title={title}
            titleLines={[title]}
            titleSize={titleSize}
            tag={tag}
          />
          <SloganBand />
          <section className={`${orderPage.body} ${shared.wall}`}>
            <article className={`${styles.sheet} ${shared.paper}`}>
              <Tape width={110} top={-18} left={40} rotate={-4} />
              <p className={styles.updated}>Terakhir diubah: {updated}</p>
              <p>{intro}</p>
              {sections.map((section) => (
                <section key={section.title}>
                  <h2 className={shared.block}>{section.title}</h2>
                  {section.content}
                </section>
              ))}
              <section>
                <h2 className={shared.block}>Kontak</h2>
                <p>Ada pertanyaan atau permintaan? Hubungi kami:</p>
                <ul>
                  {contacts.map(({ label, href }) => (
                    <li key={label}>
                      <a href={href} target="_blank" rel="noopener noreferrer">{label}</a>
                    </li>
                  ))}
                </ul>
              </section>
            </article>
          </section>
        </main>
        <SiteFooter settings={settings} />
      </CartDrawerProvider>
    </div>
  );
}
