import type { ReactNode } from "react";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./PaperCard.module.css";

/** Taped sheet of paper that holds one step of a form. */
export default function PaperCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${styles.card} ${shared.paper}`} aria-label={title}>
      <Tape width={110} top={-18} left={40} rotate={-4} />
      <h2 className={shared.gothic}>{title}</h2>
      {children}
    </section>
  );
}
