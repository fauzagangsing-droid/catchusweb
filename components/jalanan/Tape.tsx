import type { CSSProperties } from "react";
import styles from "./Jalanan.module.css";

interface TapeProps {
  width?: number;
  top: number;
  left?: number | string;
  right?: number;
  rotate: number;
}

/** Strip of masking tape. A percentage `left` centres the tape on that point. */
export default function Tape({ width = 150, top, left, right, rotate }: TapeProps) {
  const style: CSSProperties = {
    width,
    top,
    left,
    right,
    marginLeft: typeof left === "string" ? -width / 2 : undefined,
    transform: `rotate(${rotate}deg)`,
  };
  return <span className={styles.tape} style={style} aria-hidden="true" />;
}
