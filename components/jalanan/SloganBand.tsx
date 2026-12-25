import styles from "./Jalanan.module.css";

const SLOGANS = ["Be yourself", "Never surrender", "Catchus Club"];
/** Enough copies to keep the band filled on wide screens while it scrolls. */
const BAND_COPIES = 8;

export default function SloganBand() {
  return (
    <div className={styles.band} aria-hidden="true">
      <div className={styles.bandRun}>
        {Array.from({ length: BAND_COPIES }, (_, copy) => (
          <span key={copy}>
            {SLOGANS.map((slogan) => (
              <span key={slogan}>{slogan} <i>✕</i> </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
