"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import styles from "./ProductReviews.module.css";

type ReviewItem = {
  id: string;
  rating: number;
  review: string;
  created_at: string;
  reviewerName: string;
  isOwn: boolean;
};

type ReviewResponse = {
  averageRating: number;
  reviewCount: number;
  canReview: boolean;
  reviews: ReviewItem[];
  error?: string;
};

function Stars({ rating }: { rating: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`${rating} dari 5 bintang`}>
      {"★".repeat(rating)}
      {"☆".repeat(5 - rating)}
    </span>
  );
}

export default function ProductReviews({ productId }: { productId: string }) {
  const [data, setData] = useState<ReviewResponse>({
    averageRating: 0,
    reviewCount: 0,
    canReview: false,
    reviews: [],
  });
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/products/${encodeURIComponent(productId)}/reviews?sort=${sort}`,
        { cache: "no-store" }
      );
      const result = (await response.json()) as ReviewResponse;
      if (!response.ok) {
        throw new Error(result.error ?? "Review tidak dapat dimuat.");
      }
      setData(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Review tidak dapat dimuat."
      );
    } finally {
      setLoading(false);
    }
  }, [productId, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3000);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const endpoint = editingId
      ? `/api/reviews/${editingId}`
      : `/api/products/${productId}/reviews`;

    try {
      const response = await fetch(endpoint, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, review, images: [] }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(result.error ?? "Review tidak dapat disimpan.");
      }
      setReview("");
      setRating(5);
      setEditingId(null);
      notify("Review berhasil disimpan.");
      await load();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Review tidak dapat disimpan."
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Hapus review ini?")) return;
    setSaving(true);
    const response = await fetch(`/api/reviews/${id}`, { method: "DELETE" });
    if (response.ok) {
      notify("Review berhasil dihapus.");
      await load();
    } else {
      setError("Review tidak dapat dihapus.");
    }
    setSaving(false);
  }

  const ownReview = data.reviews.find((item) => item.isOwn);
  const showForm = data.canReview || Boolean(editingId);

  return (
    <section className={styles.section} id="reviews" aria-labelledby="reviews-heading">
      <div className={styles.header}>
        <div>
          <h2 id="reviews-heading">Kata yang udah beli</h2>
          {data.reviewCount > 0 && (
            <p>
              <Stars rating={Math.round(data.averageRating)} />{" "}
              {data.averageRating.toLocaleString("id-ID", { minimumFractionDigits: 1 })} dari{" "}
              {data.reviewCount} ulasan
            </p>
          )}
        </div>
        {data.reviewCount > 0 && (
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Urutkan ulasan"
          >
            <option value="newest">Terbaru</option>
            <option value="highest">Bintang tertinggi</option>
            <option value="lowest">Bintang terendah</option>
          </select>
        )}
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {showForm && (
        <form className={styles.form} onSubmit={submit}>
          <h3>{editingId ? "Ubah ulasan" : "Tulis ulasan"}</h3>
          <div className={styles.starPicker} role="group" aria-label="Jumlah bintang">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                type="button"
                key={value}
                onClick={() => setRating(value)}
                aria-label={`${value} bintang`}
                aria-pressed={value === rating}
              >
                {value <= rating ? "★" : "☆"}
              </button>
            ))}
          </div>
          <textarea
            value={review}
            onChange={(event) => setReview(event.target.value)}
            minLength={3}
            maxLength={2000}
            required
            rows={4}
            aria-label="Isi ulasan"
            placeholder="Gimana barangnya?"
          />
          <button type="submit" className={styles.submit} disabled={saving}>
            {saving ? "Menyimpan..." : "Simpan ulasan"}
          </button>
        </form>
      )}

      {loading ? (
        <p className={styles.note}>Memuat ulasan...</p>
      ) : (
        <>
          {data.reviews.length === 0 && !error && <p className={styles.note}>Belum ada ulasan.</p>}
          {!showForm && !ownReview && (
            <p className={styles.note}>Cuma pembeli terverifikasi yang bisa kasih ulasan.</p>
          )}
          <div className={styles.list}>
            {data.reviews.map((item) => (
              <article key={item.id}>
                <div className={styles.reviewHead}>
                  <strong>{item.reviewerName}</strong>
                  <Stars rating={item.rating} />
                </div>
                <p>{item.review}</p>
                <small>{new Date(item.created_at).toLocaleDateString("id-ID")}</small>
                {item.isOwn && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setRating(item.rating);
                        setReview(item.review);
                      }}
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item.id)}
                      disabled={saving}
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}
    </section>
  );
}
