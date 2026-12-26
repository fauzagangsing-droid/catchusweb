import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { jalananFontVariables } from "@/app/fonts/jalanan";
import shared from "@/components/jalanan/Jalanan.module.css";
import layout from "@/components/jalanan/OrderPage.module.css";
import PageHeader from "@/components/jalanan/PageHeader";
import PaperCard from "@/components/jalanan/PaperCard";
import ReceiptItems from "@/components/jalanan/ReceiptItems";
import SiteFooter from "@/components/jalanan/SiteFooter";
import SloganBand from "@/components/jalanan/SloganBand";
import SummaryReceipt from "@/components/jalanan/SummaryReceipt";
import PaymentProofUploader from "@/components/orders/PaymentProofUploader";
import QrisDownloadButton from "@/components/orders/QrisDownloadButton";
import { getCustomerOrder } from "@/lib/orders";
import { getPaymentSettings } from "@/lib/payment-settings";
import { getWebsiteSettings } from "@/lib/queries";
import { formatPosterPrice, productLabel } from "@/lib/showcase";
import { createCustomerServerClient } from "@/lib/supabase/customer-server";
import { DEFAULT_WEBSITE_SETTINGS } from "@/lib/website-settings";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SHIPPING_STATUS_LABELS,
  formatPaymentDeadline,
  getCourierName,
} from "@/types/order";
import type { Order } from "@/types/database";
import styles from "./payment.module.css";

export const dynamic = "force-dynamic";

interface PaymentPageProps {
  params: Promise<{ orderNumber: string }>;
}

/** Header graffiti while the customer still has to pay. */
const PAYMENT_TAGS: Partial<Record<Order["payment_status"], string>> = {
  pending: "tinggal ini",
  rejected: "coba lagi",
};

/** Header graffiti once there is nothing left to pay. */
const FINAL_TAGS: Record<Order["order_status"], string> = {
  pending_payment: "lagi dicek",
  waiting_verification: "lagi dicek",
  paid: "lunas",
  processing: "lunas",
  shipped: "lunas",
  completed: "lunas",
  cancelled: "batal",
};

/** Shown in place of the upload form. */
function closedMessage(order: Order): string {
  if (order.order_status === "cancelled") return "Pesanan ini sudah dibatalkan. Telanjur bayar? Chat WhatsApp kami.";
  if (order.payment_status === "paid") return "Pembayaran sudah diterima.";
  return "Bukti sudah dikirim. Tinggal nunggu dicek admin.";
}

export default async function PaymentPage({ params }: PaymentPageProps) {
  const { orderNumber } = await params;
  const supabase = await createCustomerServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (!user || userError) {
    redirect(`/login?next=${encodeURIComponent(`/payment/${orderNumber}`)}`);
  }

  const [orderResult, paymentResult, settingsResult] = await Promise.all([
    getCustomerOrder(supabase, orderNumber),
    getPaymentSettings(supabase),
    getWebsiteSettings(),
  ]);
  if (!orderResult.data) notFound();

  const order = orderResult.data;
  const payment = paymentResult.data;
  const settings = settingsResult.data ?? DEFAULT_WEBSITE_SETTINGS;
  const canUploadProof =
    order.order_status === "pending_payment" &&
    (order.payment_status === "pending" || order.payment_status === "rejected");

  const tag = canUploadProof ? PAYMENT_TAGS[order.payment_status] : FINAL_TAGS[order.order_status];
  const methodDetails =
    order.payment_method === "dana"
      ? [
          { label: "Nomor DANA", value: payment?.dana_number },
          { label: "Nama akun", value: payment?.dana_account_name },
        ]
      : [
          { label: "Bank", value: payment?.bank_name },
          { label: "Nomor rekening", value: payment?.bank_account_number },
          { label: "Nama pemilik", value: payment?.bank_account_holder },
        ];

  const method =
    order.payment_method === "qris" ? (
      <div className={styles.qris}>
        <strong className={shared.block}>{payment?.qris_merchant_name ?? "Informasi tidak tersedia"}</strong>
        {payment?.qris_image_url ? (
          <>
            <Image
              src={payment.qris_image_url}
              alt={`QRIS ${payment.qris_merchant_name ?? "Catchus"}`}
              width={520}
              height={520}
              priority
            />
            <QrisDownloadButton imageUrl={payment.qris_image_url} />
          </>
        ) : (
          <p>Gambar QRIS tidak tersedia.</p>
        )}
        {payment?.qris_description && <p>{payment.qris_description}</p>}
      </div>
    ) : (
      <dl className={styles.account}>
        {methodDetails.map((detail) => (
          <div key={detail.label}>
            <dt>{detail.label}</dt>
            <dd className={shared.block}>{detail.value ?? "Tidak tersedia"}</dd>
          </div>
        ))}
      </dl>
    );

  const summaryRows = [
    { label: "Nomor pesanan", value: order.order_number },
    { label: "Status pembayaran", value: PAYMENT_STATUS_LABELS[order.payment_status] },
    { label: "Status pesanan", value: ORDER_STATUS_LABELS[order.order_status] },
    { label: "Bayar pakai", value: PAYMENT_METHOD_LABELS[order.payment_method] },
    { label: "Subtotal", value: formatPosterPrice(order.subtotal) },
    { label: "Ongkir", value: formatPosterPrice(order.shipping_cost) },
    ...(order.voucher_code
      ? [{ label: `Diskon (${order.voucher_code})`, value: `-${formatPosterPrice(order.discount_amount)}` }]
      : []),
  ];

  const address = [
    order.shipping_address,
    order.shipping_village,
    order.shipping_district,
    order.shipping_city,
    `${order.shipping_province} ${order.shipping_postal_code}`,
  ].filter(Boolean).join(", ");

  return (
    <div className={`${shared.page} ${jalananFontVariables}`}>
      <main>
        <PageHeader
          brandName={settings.brand_name}
          logoUrl={null}
          title="Pembayaran"
          titleLines={["Bayar"]}
          titleSize={[21, 34]}
          tag={tag ?? null}
          nav={
            <header className={shared.nav}>
              <Link href="/">{settings.brand_name}</Link>
              <Link href="/account/orders">Pesanan saya</Link>
            </header>
          }
        />
        <SloganBand />
        <section className={`${layout.body} ${shared.wall}`}>
          <div className={layout.layout}>
            <div className={layout.column}>
              <PaperCard title={PAYMENT_METHOD_LABELS[order.payment_method]}>
                {canUploadProof ? (
                  <>
                    <p>Bayar tepat segini:</p>
                    <p className={`${shared.block} ${styles.amount}`}>{formatPosterPrice(order.total)}</p>
                    <p>
                      Paling lambat <b>{formatPaymentDeadline(order)}</b>. Lewat dari itu pesanan batal
                      otomatis.
                    </p>
                    {method}
                    <ol className={styles.steps}>
                      <li>Bayar tepat {formatPosterPrice(order.total)} lewat cara di atas.</li>
                      <li>Simpan bukti bayarnya sampai pembayaran disetujui.</li>
                      <li>Upload buktinya di bawah biar pesanan bisa dicek.</li>
                    </ol>
                  </>
                ) : (
                  <details className={styles.details}>
                    <summary>Lihat info pembayaran</summary>
                    {method}
                  </details>
                )}
              </PaperCard>

              <PaperCard title="Bukti bayar">
                <PaymentProofUploader
                  orderId={order.id}
                  canUpload={canUploadProof}
                  closedMessage={closedMessage(order)}
                  hasExistingProof={Boolean(order.payment_proof_url)}
                  initialNotes={order.payment_notes ?? ""}
                  rejectionReason={order.payment_rejection_reason}
                />
              </PaperCard>
            </div>

            <SummaryReceipt
              title="Pesanan"
              items={
                <ReceiptItems
                  items={order.order_items.map((item) => ({
                    id: item.id,
                    label: productLabel({ slug: item.product_slug, name: item.product_name }),
                    name: item.product_name,
                    image: item.product_image_url ?? "/images/catchus.PNG",
                    size: item.selected_size,
                    quantity: item.quantity,
                    unitPrice: item.unit_price,
                    subtotal: item.subtotal,
                  }))}
                />
              }
              rows={summaryRows}
              total={formatPosterPrice(order.total)}
            >
              <div className={styles.shipping}>
                <h3 className={shared.block}>Dikirim ke</h3>
                <p><b>{order.shipping_full_name}</b></p>
                <p>{address}</p>
                <p>{order.shipping_phone}</p>
                {order.courier_code && (
                  <p>
                    {getCourierName(order)}, {order.shipping_estimation ?? "estimasi tidak tersedia"}. {SHIPPING_STATUS_LABELS[order.shipping_status]}.
                  </p>
                )}
              </div>
            </SummaryReceipt>
          </div>
        </section>
      </main>
      <SiteFooter settings={settings} />
    </div>
  );
}
