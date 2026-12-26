"use client";

import { useEffect, useRef, useState } from "react";
import { responsivePhoto } from "@/lib/responsive-photo";
import { safeNavigationHref } from "@/lib/safe-url";
import type { Banner } from "@/types/database";
import styles from "./Jalanan.module.css";

const FALLBACK_IMAGE = "/jalanan/logo-putih.webp";

function BannerVideo({ src, poster, className }: { src: string; poster: string; className: string }) {
  return (
    <video className={className} data-banner-video muted loop playsInline preload="metadata" poster={poster}>
      <source src={src} />
    </video>
  );
}

function BannerSlide({ banner, isActive, isFirst }: { banner: Banner; isActive: boolean; isFirst: boolean }) {
  const photo = banner.desktop_image_url || banner.mobile_image_url;
  const image = photo || FALLBACK_IMAGE;
  const buttonHref = safeNavigationHref(banner.button_url);

  return (
    <article className={styles.bannerSlide} data-active={isActive} aria-hidden={!isActive}>
      <picture>
        {banner.mobile_image_url && (
          <source media="(max-width: 760px)" {...responsivePhoto(banner.mobile_image_url, "92vw")} />
        )}
        {/* Banner URLs are managed by the existing admin CRUD. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          {...responsivePhoto(image, "94vw")}
          alt=""
          className={photo ? undefined : styles.bannerLogo}
          loading={isFirst ? undefined : "lazy"}
        />
      </picture>
      {banner.desktop_video_url && (
        <BannerVideo
          src={banner.desktop_video_url}
          poster={image}
          className={banner.mobile_video_url ? styles.wideOnly : ""}
        />
      )}
      {banner.mobile_video_url && (
        <BannerVideo
          src={banner.mobile_video_url}
          poster={banner.mobile_image_url || image}
          className={styles.narrowOnly}
        />
      )}
      <div className={styles.photoText}>
        <h3 className={styles.block}>{banner.title}</h3>
        {banner.subtitle && <p>{banner.subtitle}</p>}
        {banner.button_text && buttonHref && (
          <a href={buttonHref} className={styles.cta}>{banner.button_text}</a>
        )}
      </div>
    </article>
  );
}

/** Banner carousel from the admin: image and video, desktop and phone versions. */
export default function BannerBoard({ banners }: { banners: Banner[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncVideos = () => {
      const videos = boardRef.current?.querySelectorAll<HTMLVideoElement>("[data-banner-video]");
      videos?.forEach((video) => {
        const isActive = video.closest("article")?.dataset.active === "true";
        const isShown = window.getComputedStyle(video).display !== "none";
        if (isActive && isShown && !reducedMotion.matches) {
          void video.play().catch(() => {
            // Browsers may still block muted autoplay. The poster stays visible.
          });
        } else {
          video.pause();
        }
      });
    };

    syncVideos();
    window.addEventListener("resize", syncVideos);
    reducedMotion.addEventListener("change", syncVideos);
    return () => {
      window.removeEventListener("resize", syncVideos);
      reducedMotion.removeEventListener("change", syncVideos);
    };
  }, [activeIndex]);

  function showSlide(index: number) {
    setActiveIndex((index + banners.length) % banners.length);
  }

  const hasMany = banners.length > 1;

  return (
    <div
      ref={boardRef}
      className={styles.bannerBoard}
      role="group"
      aria-label="Poster Catchus"
      aria-roledescription="carousel"
      onKeyDown={(event) => {
        if (!hasMany) return;
        if (event.key === "ArrowLeft") showSlide(activeIndex - 1);
        if (event.key === "ArrowRight") showSlide(activeIndex + 1);
      }}
    >
      <div className={styles.bannerStage}>
        {banners.map((banner, index) => (
          <BannerSlide
            key={banner.id}
            banner={banner}
            isActive={index === activeIndex}
            isFirst={index === 0}
          />
        ))}
      </div>
      {hasMany && (
        <div className={styles.bannerControls}>
          <button type="button" onClick={() => showSlide(activeIndex - 1)} aria-label="Poster sebelumnya">←</button>
          <span aria-live="polite">{activeIndex + 1} / {banners.length}</span>
          <button type="button" onClick={() => showSlide(activeIndex + 1)} aria-label="Poster berikutnya">→</button>
        </div>
      )}
    </div>
  );
}
