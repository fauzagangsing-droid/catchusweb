"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import styles from "./Jalanan.module.css";

const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])';

interface PaperDialogProps {
  title: string;
  closeLabel: string;
  side?: "left" | "right";
  onClose: () => void;
  children: ReactNode;
}

/** Torn receipt that drops from the top. Esc, the cross and the backdrop close it. */
export default function PaperDialog({
  title,
  closeLabel,
  side = "right",
  onClose,
  children,
}: PaperDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!dialogRef.current?.contains(document.activeElement)) {
      closeRef.current?.focus();
    }

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  function keepFocusInside(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const targets = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!targets?.length) return;
    const first = targets[0];
    const last = targets[targets.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <>
      <div className={styles.overlay} onClick={onClose} />
      <div
        ref={dialogRef}
        className={`${styles.receipt} ${side === "left" ? styles.receiptLeft : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={keepFocusInside}
      >
        <div className={styles.receiptHead}>
          <h2 className={styles.gothic}>{title}</h2>
          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label={closeLabel}
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </>
  );
}
