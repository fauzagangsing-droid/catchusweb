import type {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShippingStatus,
} from "@/types/database";

export type AdminOrderAction =
  | "approve_payment"
  | "reject_payment"
  | "mark_processing"
  | "mark_shipped"
  | "mark_completed"
  | "cancel_order";

export interface CheckoutFormValues {
  addressId: string;
  shippingQuoteToken: string;
  paymentMethod: PaymentMethod;
  voucherCode?: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  qris: "QRIS",
  dana: "DANA",
  bank_transfer: "Transfer Bank",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Menunggu Pembayaran",
  waiting_verification: "Menunggu Verifikasi",
  paid: "Sudah Dibayar",
  rejected: "Pembayaran Ditolak",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Menunggu Pembayaran",
  waiting_verification: "Menunggu Verifikasi",
  paid: "Sudah Dibayar",
  processing: "Sedang Diproses",
  shipped: "Sedang Dikirim",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const SHIPPING_STATUS_LABELS: Record<ShippingStatus, string> = {
  pending: "Menunggu Diproses",
  ready_to_ship: "Siap Dikirim",
  shipped: "Dalam Pengiriman",
  delivered: "Terkirim",
  returned: "Dikembalikan",
  cancelled: "Pengiriman Dibatalkan",
};

export function getCourierName(order: {
  courier_name: string | null;
  courier_code: string | null;
  shipping_courier: string | null;
}): string {
  return order.courier_name ?? order.courier_code ?? order.shipping_courier ?? "-";
}

/** Same period as public.cancel_unpaid_orders() in the database. */
const PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;

const DEADLINE_FORMAT = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

/** When an unpaid order is cancelled. A rejected proof starts a new period. */
export function formatPaymentDeadline(order: Pick<Order, "updated_at">): string {
  return `${DEADLINE_FORMAT.format(new Date(order.updated_at).getTime() + PAYMENT_WINDOW_MS)} WIB`;
}
