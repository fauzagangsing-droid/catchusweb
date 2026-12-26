import Image from "next/image";
import Link from "next/link";
import { resolveProductImage } from "@/lib/adapters";
import { productLabel } from "@/lib/showcase";
import { responsivePhoto } from "@/lib/responsive-photo";
import { isExternalNavigationHref, safeNavigationHref } from "@/lib/safe-url";
import type {
  Banner,
  Campaign,
  ProductWithRelations,
  WebsiteSettings,
} from "@/types/database";
import BannerBoard from "./BannerBoard";
import Tape from "./Tape";
import styles from "./Jalanan.module.css";

const NEW_ARRIVAL_LIMIT = 2;

function NewArrival({ product }: { product: ProductWithRelations }) {
  const photo = product.new_arrival_image_url;
  return (
    <Link href={`/product/${product.slug}`} className={styles.wallCard} title={product.name}>
      <Tape width={120} top={-24} left="50%" rotate={-4} />
      <span className={styles.wallPhoto}>
        <Image
          src={photo ?? resolveProductImage(product)}
          alt={product.name}
          fill
          sizes="(max-width: 760px) 90vw, 44vw"
          className={photo ? styles.wallPhotoCover : styles.wallPhotoContain}
        />
      </span>
      <span className={styles.wallCaption}>
        <span className={styles.block}>{productLabel(product)}</span>
        <span>{product.category?.name ?? product.brand}</span>
      </span>
    </Link>
  );
}

function CampaignPoster({ campaign }: { campaign: Campaign }) {
  const wideImage = campaign.desktop_image_url ?? campaign.image_url;
  const image = wideImage ?? campaign.mobile_image_url;
  const buttonHref = safeNavigationHref(campaign.button_url);

  return (
    <article className={styles.campaign}>
      <Tape width={120} top={-24} left="50%" rotate={3} />
      <div className={styles.campaignStage}>
        {image && (
          <picture>
            {campaign.mobile_image_url && (
              <source media="(max-width: 760px)" {...responsivePhoto(campaign.mobile_image_url, "92vw")} />
            )}
            {/* Campaign URLs are managed by the authenticated admin CRUD. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} {...responsivePhoto(image, "94vw")} alt="" loading="lazy" />
          </picture>
        )}
        <div className={styles.photoText}>
          {campaign.label && <span className={styles.photoLabel}>{campaign.label}</span>}
          <h3 className={styles.block}>{campaign.title}</h3>
          {campaign.description && <p>{campaign.description}</p>}
          {buttonHref && (
            <a
              href={buttonHref}
              className={styles.cta}
              {...(isExternalNavigationHref(buttonHref)
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
            >
              {campaign.button_text}
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

/** The hero texts from the website settings, used while no banner is active. */
function buildSettingsBanner(settings: WebsiteSettings): Banner {
  return {
    id: "homepage-hero-fallback",
    title: settings.hero_title,
    subtitle: settings.hero_subtitle,
    button_text: settings.hero_button_text,
    button_url: settings.hero_button_url,
    desktop_image_url: null,
    mobile_image_url: null,
    desktop_video_url: null,
    mobile_video_url: null,
    is_active: true,
    display_order: 0,
    created_at: "",
    updated_at: "",
  };
}

interface PosterWallProps {
  banners: Banner[];
  settings: WebsiteSettings;
  newArrivals: ProductWithRelations[];
  campaigns: Campaign[];
}

/** Everything the store admin manages: banners, New Arrivals and Campaigns. */
export default function PosterWall({
  banners,
  settings,
  newArrivals,
  campaigns,
}: PosterWallProps) {
  const arrivals = newArrivals.slice(0, NEW_ARRIVAL_LIMIT);

  return (
    <section id="poster" className={`${styles.posterWall} ${styles.paper}`}>
      <span className={`${styles.torn} ${styles.tornDown}`} aria-hidden="true" />
      <h2 className={styles.gothic}>Baru nempel</h2>
      <BannerBoard banners={banners.length > 0 ? banners : [buildSettingsBanner(settings)]} />
      {arrivals.length > 0 && (
        <div className={styles.arrivals}>
          {arrivals.map((product) => (
            <NewArrival key={product.id} product={product} />
          ))}
        </div>
      )}
      {campaigns.map((campaign) => (
        <CampaignPoster key={campaign.id} campaign={campaign} />
      ))}
    </section>
  );
}
