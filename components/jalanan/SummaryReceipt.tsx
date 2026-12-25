import type { ReactNode } from "react";
import shared from "./Jalanan.module.css";
import styles from "./SummaryReceipt.module.css";

interface SummaryReceiptProps {
  title: string;
  /** Products, above the amounts. */
  items?: ReactNode;
  rows: { label: string; value: string }[];
  total: string;
  /** Checkout button and anything around it. */
  children: ReactNode;
}

export default function SummaryReceipt({
  title,
  items,
  rows,
  total,
  children,
}: SummaryReceiptProps) {
  return (
    <aside className={styles.summary} aria-labelledby="ringkasan">
      <h2 id="ringkasan" className={shared.gothic}>{title}</h2>
      {items}
      <dl>
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className={`${shared.gothic} ${styles.grandTotal}`}>{total}</p>
      {children}
    </aside>
  );
}
