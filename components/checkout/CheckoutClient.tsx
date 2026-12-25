"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import shared from "@/components/jalanan/Jalanan.module.css";
import Notice from "@/components/jalanan/Notice";
import PageHeader from "@/components/jalanan/PageHeader";
import SloganBand from "@/components/jalanan/SloganBand";
import SummaryReceipt from "@/components/jalanan/SummaryReceipt";
import Tape from "@/components/jalanan/Tape";
import { useCart } from "@/hooks/useCart";
import { resolveProductImage } from "@/lib/adapters";
import { calculateCartTotals, getCart, isCartItemAvailable } from "@/lib/cart";
import {
  isBankTransferConfigured,
  isDanaConfigured,
  isQrisConfigured,
} from "@/lib/payment-settings";
import {
  formatPosterPrice,
  formatWeight,
  framePhoto,
  productLabel,
} from "@/lib/showcase";
import type {
  CartItemWithProduct,
  PaymentMethod,
  PaymentSettings,
  ShippingAddress,
} from "@/types/database";
import type { ShippingOption, ShippingQuoteResponse } from "@/types/shipping";
import AddressManager from "./AddressManager";
import styles from "./Checkout.module.css";

interface CheckoutClientProps {
  brandName: string;
  email: string;
  initialFullName: string;
  paymentSettings: PaymentSettings | null;
  initialAddresses: ShippingAddress[];
}

const quoteRequests = new Map<string, Promise<ShippingQuoteResponse>>();

async function requestShippingQuote(
  address: ShippingAddress,
  totalWeight: number
): Promise<ShippingQuoteResponse> {
  const key = `${address.id}:${address.village_code}:${totalWeight.toFixed(3)}`;
  const existing = quoteRequests.get(key);
  if (existing) return existing;
  const request = fetch("/api/shipping/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ addressId: address.id }),
  })
    .then(async (response) => {
      const result = (await response.json()) as ShippingQuoteResponse & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Ongkir tidak dapat dihitung.");
      return result;
    })
    .catch((error) => {
      quoteRequests.delete(key);
      throw error;
    });
  quoteRequests.set(key, request);
  void request.then(
    () => {
      window.setTimeout(() => {
        if (quoteRequests.get(key) === request) quoteRequests.delete(key);
      }, 5 * 60 * 1000);
    },
    () => undefined
  );
  return request;
}

function CheckoutCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${styles.card} ${shared.paper}`} aria-label={title}>
      <Tape width={110} top={-18} left={40} rotate={-4} />
      <h2 className={shared.gothic}>{title}</h2>
      {children}
    </section>
  );
}

function SummaryItem({ item }: { item: CartItemWithProduct }) {
  const { product } = item;
  const price = product?.price ?? 0;

  return (
    <li>
      <span className={styles.itemImage}>
        <Image src={framePhoto(resolveProductImage(product)).image} alt="" fill sizes="58px" />
      </span>
      <span>
        <strong className={shared.block} title={product?.name}>
          {product ? productLabel(product) : "Produk tidak tersedia"}
        </strong>
        {item.selected_size && <span>Ukuran {item.selected_size}</span>}
        <span>{item.quantity} × {formatPosterPrice(price)}</span>
      </span>
      <b>{formatPosterPrice(price * item.quantity)}</b>
    </li>
  );
}

export default function CheckoutClient({
  brandName,
  email,
  initialFullName,
  paymentSettings,
  initialAddresses,
}: CheckoutClientProps) {
  const router = useRouter();
  const { refreshCart } = useCart();
  const qrisConfigured = paymentSettings ? isQrisConfigured(paymentSettings) : false;
  const danaConfigured = paymentSettings ? isDanaConfigured(paymentSettings) : false;
  const bankConfigured = paymentSettings
    ? isBankTransferConfigured(paymentSettings)
    : false;
  const [items, setItems] = useState<CartItemWithProduct[]>([]);
  const [addresses, setAddresses] = useState(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState(
    initialAddresses.find((address) => address.is_default)?.id ?? initialAddresses[0]?.id ?? ""
  );
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [selectedOption, setSelectedOption] = useState<ShippingOption | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    qrisConfigured ? "qris" : danaConfigured ? "dana" : "bank_transfer"
  );
  const [loading, setLoading] = useState(true);
  const [loadingShipping, setLoadingShipping] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [quoteVersion, setQuoteVersion] = useState(0);
  const [voucherInput, setVoucherInput] = useState("");
  const [voucher, setVoucher] = useState<{ code: string; discount: number } | null>(null);
  const [validatingVoucher, setValidatingVoucher] = useState(false);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCart()
      .then((cart) => {
        if (active) setItems(cart?.items ?? []);
      })
      .catch(() => {
        if (active) setError("Keranjang tidak dapat dimuat. Silakan coba lagi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const totals = useMemo(() => calculateCartTotals(items), [items]);
  const selectedAddress = addresses.find((address) => address.id === selectedAddressId) ?? null;

  useEffect(() => {
    let active = true;
    setSelectedOption(null);
    setShippingOptions([]);
    setShippingError(null);
    if (!selectedAddress || items.length === 0) return () => { active = false; };

    setLoadingShipping(true);
    requestShippingQuote(selectedAddress, totals.totalWeight)
      .then((quote) => {
        if (active) setShippingOptions(quote.options);
      })
      .catch((quoteError) => {
        if (active) {
          setShippingError(
            quoteError instanceof Error ? quoteError.message : "Ongkir tidak dapat dihitung."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingShipping(false);
      });
    return () => { active = false; };
  }, [selectedAddress, items.length, quoteVersion, totals.totalWeight]);

  const shippingCost = selectedOption?.cost ?? 0;
  const discount = voucher?.discount ?? 0;
  const total = Math.max(totals.subtotal + shippingCost - discount, 0);
  const hasUnavailableItems = items.some((item) => !isCartItemAvailable(item));

  function handleAddressesChange(nextAddresses: ShippingAddress[], preferredId?: string) {
    setAddresses(nextAddresses);
    const nextSelected =
      preferredId ??
      nextAddresses.find((address) => address.id === selectedAddressId)?.id ??
      nextAddresses.find((address) => address.is_default)?.id ??
      nextAddresses[0]?.id ??
      "";
    setSelectedAddressId(nextSelected);
    setSelectedOption(null);
  }

  async function applyVoucher() {
    if (!voucherInput.trim()) { setVoucherError("Masukkan kode voucher."); return; }
    setValidatingVoucher(true); setVoucherError(null);
    try {
      const response = await fetch("/api/vouchers/validate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: voucherInput, subtotal: totals.subtotal }) });
      const result = (await response.json()) as { code?: string; discount?: number; error?: string };
      if (!response.ok || !result.code || typeof result.discount !== "number") throw new Error(result.error ?? "Voucher tidak valid.");
      setVoucher({ code: result.code, discount: result.discount }); setVoucherInput(result.code); setToast("Voucher berhasil diterapkan."); window.setTimeout(() => setToast(null), 3000);
    } catch (voucherFailure) { setVoucher(null); setVoucherError(voucherFailure instanceof Error ? voucherFailure.message : "Voucher tidak valid."); }
    finally { setValidatingVoucher(false); }
  }

  async function placeOrder() {
    if (!selectedAddress) {
      setError("Pilih atau tambahkan alamat pengiriman.");
      return;
    }
    if (!selectedOption) {
      setError("Pilih layanan kurir terlebih dahulu.");
      return;
    }
    if (hasUnavailableItems || items.length === 0) {
      setError("Periksa ketersediaan produk sebelum membuat pesanan.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddress.id,
          shippingQuoteToken: selectedOption.quoteToken,
          paymentMethod,
          voucherCode: voucher?.code,
        }),
      });
      const result = (await response.json()) as { orderNumber?: string; error?: string };
      if (!response.ok || !result.orderNumber) {
        setError(result.error ?? "Pesanan tidak dapat dibuat.");
        setSubmitting(false);
        return;
      }
      await refreshCart();
      router.replace(`/payment/${encodeURIComponent(result.orderNumber)}`);
    } catch {
      setError("Tidak dapat terhubung. Periksa koneksi Anda lalu coba lagi.");
      setSubmitting(false);
    }
  }

  const hasPaymentMethod = qrisConfigured || danaConfigured || bankConfigured;
  let missingStep: string | null = null;
  if (!selectedAddress) missingStep = "Pilih alamat dulu.";
  else if (!selectedOption) missingStep = "Pilih kurir dulu.";
  else if (!hasPaymentMethod) missingStep = "Belum ada cara bayar yang aktif.";

  const paymentChoices = [
    { value: "qris", label: "QRIS", hint: "Scan pakai aplikasi pembayaran", isReady: qrisConfigured },
    { value: "dana", label: "DANA", hint: "Bayar dari akun DANA", isReady: danaConfigured },
    { value: "bank_transfer", label: "Transfer bank", hint: "Transfer ke rekening Catchus", isReady: bankConfigured },
  ] as const;

  const summaryRows = [
    { label: `Subtotal (${totals.itemCount} barang)`, value: formatPosterPrice(totals.subtotal) },
    { label: "Total berat", value: formatWeight(totals.totalWeight) },
    ...(voucher
      ? [{ label: `Diskon (${voucher.code})`, value: `-${formatPosterPrice(discount)}` }]
      : []),
    {
      label: selectedOption
        ? `Ongkir ${selectedOption.courierName} (${selectedOption.estimation ?? "estimasi tidak tersedia"})`
        : "Ongkir",
      value: selectedOption ? formatPosterPrice(shippingCost) : "Belum dipilih",
    },
  ];

  return (
    <main>
      <PageHeader
        brandName={brandName}
        logoUrl={null}
        title="Checkout"
        titleLines={["Checkout"]}
        titleSize={[17, 23]}
        tag={items.length > 0 ? "dikit lagi" : null}
        nav={
          <header className={shared.nav}>
            <Link href="/">{brandName}</Link>
            <Link href="/cart">Balik ke keranjang</Link>
          </header>
        }
      />
      <SloganBand />
      <section className={`${styles.checkout} ${shared.wall}`}>
        {loading ? (
          <Notice text="Memuat checkout..." />
        ) : items.length === 0 ? (
          <Notice text={error ?? "Keranjang masih kosong."}>
            <Link href="/shop" className={shared.cta}>Lihat semua barang</Link>
          </Notice>
        ) : (
          <div className={styles.layout}>
            <div className={styles.formColumn}>
              <CheckoutCard title="Alamat">
                <div className={styles.field}>
                  <label htmlFor="checkout-email">Email</label>
                  <input id="checkout-email" value={email} disabled />
                </div>
                <AddressManager
                  addresses={addresses}
                  selectedAddressId={selectedAddressId}
                  initialRecipientName={initialFullName}
                  disabled={submitting}
                  onSelect={setSelectedAddressId}
                  onAddressesChange={handleAddressesChange}
                />
              </CheckoutCard>

              <CheckoutCard title="Kurir">
                {!selectedAddress ? (
                  <p>Pilih alamat dulu, baru ongkirnya muncul.</p>
                ) : loadingShipping ? (
                  <p role="status">Menghitung ongkir...</p>
                ) : shippingError ? (
                  <div role="alert">
                    <p className={shared.error}>{shippingError}</p>
                    <button type="button" className={styles.smallButton} onClick={() => {
                      quoteRequests.delete(
                        `${selectedAddress.id}:${selectedAddress.village_code}:${totals.totalWeight.toFixed(3)}`
                      );
                      setQuoteVersion((version) => version + 1);
                    }}>Coba lagi</button>
                  </div>
                ) : (
                  shippingOptions.map((option) => (
                    <label className={styles.choice} key={`${option.courierCode}:${option.cost}`}>
                      <input
                        type="radio"
                        name="shippingOption"
                        checked={selectedOption?.quoteToken === option.quoteToken}
                        onChange={() => setSelectedOption(option)}
                        disabled={submitting}
                      />
                      <span>
                        <strong>{option.courierName}</strong>
                        <span>{option.courierCode} · {option.estimation ?? "Estimasi tidak tersedia"}</span>
                      </span>
                      <b>{formatPosterPrice(option.cost)}</b>
                    </label>
                  ))
                )}
              </CheckoutCard>

              <CheckoutCard title="Bayar pakai">
                <p>Bayarnya manual, setelah pesanan dibuat.</p>
                {paymentChoices.map((choice) => (
                  <label className={styles.choice} key={choice.value}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={choice.value}
                      checked={paymentMethod === choice.value}
                      onChange={() => setPaymentMethod(choice.value)}
                      disabled={!choice.isReady || submitting}
                    />
                    <span>
                      <strong>{choice.label}</strong>
                      <span>{choice.isReady ? choice.hint : "Belum tersedia"}</span>
                    </span>
                  </label>
                ))}
              </CheckoutCard>

              <CheckoutCard title="Voucher">
                <div className={styles.voucherRow}>
                  <input
                    aria-label="Kode voucher"
                    value={voucherInput}
                    onChange={(event) => { setVoucherInput(event.target.value.toUpperCase()); setVoucher(null); setVoucherError(null); }}
                    placeholder="KODE VOUCHER"
                    disabled={validatingVoucher || submitting}
                  />
                  <button type="button" className={styles.smallButton} onClick={() => void applyVoucher()} disabled={validatingVoucher || submitting}>
                    {validatingVoucher ? "Memeriksa..." : "Pakai"}
                  </button>
                </div>
                {voucherError && <p className={shared.error} role="alert">{voucherError}</p>}
                {voucher && <p><b>{voucher.code} kepakai: -{formatPosterPrice(voucher.discount)}</b></p>}
              </CheckoutCard>
            </div>

            <SummaryReceipt
              title="Pesanan"
              items={
                <ul className={styles.items}>
                  {items.map((item) => <SummaryItem key={item.id} item={item} />)}
                </ul>
              }
              rows={summaryRows}
              total={formatPosterPrice(total)}
            >
              {error && <p className={shared.error} role="alert">{error}</p>}
              {hasUnavailableItems ? (
                <p className={shared.error}>
                  Ada barang yang stoknya kurang. <Link href="/cart" className={styles.inlineLink}>Beresin di keranjang</Link>
                </p>
              ) : (
                missingStep && <p>{missingStep}</p>
              )}
              <button
                type="button"
                className={shared.cta}
                onClick={() => void placeOrder()}
                disabled={submitting || hasUnavailableItems || !selectedAddress || !selectedOption || !hasPaymentMethod}
              >
                {submitting ? "Membuat pesanan..." : "Buat pesanan"}
              </button>
            </SummaryReceipt>
          </div>
        )}
      </section>
      {toast && <div className={styles.toast} role="status">{toast}</div>}
    </main>
  );
}
