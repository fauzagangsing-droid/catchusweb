import type { ReactNode } from "react";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./Notice.module.css";

/** Taped note that stands in for the content of a page. */
export default function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className={`${styles.notice} ${shared.paper}`}>
      <Tape top={-24} left="50%" rotate={-3} />
      <p className={shared.block} role="status">{text}</p>
      {children}
    </div>
  );
}
