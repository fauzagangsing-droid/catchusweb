import Link from "next/link";
import shared from "@/components/jalanan/Jalanan.module.css";
import Notice from "@/components/jalanan/Notice";
import ReceiptItems from "@/components/jalanan/ReceiptItems";
import Tape from "@/components/jalanan/Tape";
import { formatPosterPrice, productLabel } from "@/lib/showcase";
import type { OrderWithItems } from "@/types/database";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SHIPPING_STATUS_LABELS,
  formatPaymentDeadline,
  getCourierName,
} from "@/types/order";
import styles from "./CustomerOrders.module.css";

const ORDER_DATE = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

interface CustomerOrdersProps {
  orders: OrderWithItems[];
  error: string | null;
}

function OrderCard({ order }: { order: OrderWithItems }) {
  const needsPayment = order.order_status === "pending_payment";
  const orderStatus = ORDER_STATUS_LABELS[order.order_status];
  const paymentStatus = PAYMENT_STATUS_LABELS[order.payment_status];

  const rows = [
    ...(needsPayment ? [{ label: "Bayar sebelum", value: formatPaymentDeadline(order) }] : []),
    { label: "Bayar pakai", value: PAYMENT_METHOD_LABELS[order.payment_method] },
    ...(order.voucher_code
      ? [{ label: `Diskon (${order.voucher_code})`, value: `-${formatPosterPrice(order.discount_amount)}` }]
      : []),
  ];
  if (order.courier_code || order.shipping_courier) {
    rows.push(
      { label: "Kurir", value: getCourierName(order) },
      { label: "Ongkir", value: formatPosterPrice(order.shipping_cost) },
      { label: "Estimasi", value: order.shipping_estimation ?? "Tidak tersedia" },
      { label: "Pengiriman", value: SHIPPING_STATUS_LABELS[order.shipping_status] }
    );
    if (order.tracking_number) rows.push({ label: "Nomor resi", value: order.tracking_number });
  }

  const address = [
    order.shipping_address,
    order.shipping_village,
    order.shipping_district,
    order.shipping_city,
    `${order.shipping_province} ${order.shipping_postal_code}`,
  ].filter(Boolean).join(", ");

  return (
    <article className={`${styles.order} ${shared.paper}`}>
      <Tape width={110} top={-18} left={40} rotate={-4} />
      <header>
        <div>
          <h2 className={shared.block}>{order.order_number}</h2>
          <p>{ORDER_DATE.format(new Date(order.created_at))} WIB</p>
        </div>
        <p className={styles.statuses}>
          {paymentStatus !== orderStatus && (
            <span className={order.payment_status === "rejected" ? styles.open : undefined}>{paymentStatus}</span>
          )}
          <span className={needsPayment ? styles.open : undefined}>{orderStatus}</span>
        </p>
      </header>

      <div className={styles.columns}>
        <div>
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
          <p className={styles.total}>
            Total <b className={shared.block}>{formatPosterPrice(order.total)}</b>
          </p>
        </div>
        <div>
          <dl>
            {rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.address}>
            Dikirim ke <b>{order.shipping_full_name}</b><br />
            {address}
          </p>
        </div>
      </div>

      <Link
        href={`/payment/${order.order_number}`}
        className={`${shared.cta} ${needsPayment ? "" : styles.quiet}`}
      >
        {needsPayment ? "Lanjut bayar" : "Lihat detail"}
      </Link>
    </article>
  );
}

export default function CustomerOrders({ orders, error }: CustomerOrdersProps) {
  if (error) {
    return (
      <Notice text="Riwayat pesanan nggak bisa dimuat.">
        <a href="/account/orders" className={shared.cta}>Coba lagi</a>
      </Notice>
    );
  }

  if (orders.length === 0) {
    return (
      <Notice text="Belum ada pesanan.">
        <Link href="/shop" className={shared.cta}>Lihat semua barang</Link>
      </Notice>
    );
  }

  return (
    <div className={styles.list}>
      {orders.map((order) => <OrderCard key={order.id} order={order} />)}
      <Link href="/account" className={styles.back}>Balik ke akun</Link>
    </div>
  );
}
