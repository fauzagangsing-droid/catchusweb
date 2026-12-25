import type { ReactNode } from "react";
import Tape from "./Tape";
import shared from "./Jalanan.module.css";
import styles from "./PaperCard.module.css";

/** Taped sheet of paper that holds a form or one step of it. */
export default function PaperCard({
  title,
  isPageTitle = false,
  children,
}: {
  title: string;
  isPageTitle?: boolean;
  children: ReactNode;
}) {
  const Heading = isPageTitle ? "h1" : "h2";

  return (
    <section className={`${styles.card} ${shared.paper}`} aria-label={title}>
      <Tape width={110} top={-18} left={40} rotate={-4} />
      <Heading className={shared.gothic}>{title}</Heading>
      {children}
    </section>
  );
}
