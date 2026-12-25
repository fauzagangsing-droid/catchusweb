import type { SizeOption } from "@/lib/showcase";
import type { ProductSize } from "@/types/database";
import styles from "./Jalanan.module.css";

interface SizePickerProps {
  options: SizeOption[];
  selected: ProductSize | null;
  onSelect: (size: ProductSize) => void;
}

export default function SizePicker({ options, selected, onSelect }: SizePickerProps) {
  if (options.length === 0) return null;

  return (
    <div className={styles.sizes} role="group" aria-label="Pilih ukuran">
      {options.map(({ size, available }) => (
        <button
          key={size}
          type="button"
          aria-pressed={selected === size}
          aria-label={available ? undefined : `${size}, habis`}
          disabled={!available}
          onClick={() => onSelect(size)}
        >
          {size}
        </button>
      ))}
    </div>
  );
}
