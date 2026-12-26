import Link from "next/link";
import styles from "./Auth.module.css";

export default function LegalNote({ action }: { action: string }) {
  return (
    <p className={styles.switch}>
      Dengan {action}, kamu setuju sama{" "}
      <Link href="/terms" className={styles.link}>Syarat dan Ketentuan</Link> dan{" "}
      <Link href="/privacy" className={styles.link}>Kebijakan Privasi</Link>.
    </p>
  );
}
