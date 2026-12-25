"use client";

import { useState } from "react";
import shared from "@/components/jalanan/Jalanan.module.css";
import layout from "@/components/jalanan/OrderPage.module.css";

export default function QrisDownloadButton({ imageUrl }: { imageUrl: string }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadQris() {
    setDownloading(true);
    setError(null);

    try {
      const response = await fetch(imageUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("download_failed");

      const blob = await response.blob();
      const extension = blob.type === "image/png"
        ? "png"
        : blob.type === "image/webp"
          ? "webp"
          : "jpg";
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `QRIS-Catchus.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setError("QRIS tidak dapat diunduh. Silakan coba lagi.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      <button type="button" className={layout.smallButton} onClick={downloadQris} disabled={downloading}>
        {downloading ? "Mengunduh..." : "Unduh QRIS"}
      </button>
      {error && <p className={shared.error} role="alert">{error}</p>}
    </div>
  );
}
