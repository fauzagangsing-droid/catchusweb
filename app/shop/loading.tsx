import { jalananFontVariables } from "@/app/fonts/jalanan";
import styles from "@/components/jalanan/Jalanan.module.css";

export default function Loading() {
  return (
    <main className={`${styles.page} ${styles.wall} ${styles.loading} ${jalananFontVariables}`}>
      <p className={styles.gothic} role="status">Bentar...</p>
    </main>
  );
}
