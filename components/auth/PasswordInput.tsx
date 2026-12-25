"use client";

import { useState } from "react";
import fields from "@/components/jalanan/Form.module.css";
import styles from "./Auth.module.css";

interface PasswordInputProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  disabled?: boolean;
  helper?: string;
}

export default function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  autoComplete,
  disabled,
  helper,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={fields.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          aria-describedby={helper ? `${id}-helper` : undefined}
          disabled={disabled}
          required
        />
        <button
          type="button"
          className={fields.textButton}
          onClick={() => setVisible((current) => !current)}
          aria-label={`${visible ? "Tutup" : "Lihat"} ${label.toLowerCase()}`}
          disabled={disabled}
        >
          {visible ? "Tutup" : "Lihat"}
        </button>
      </div>
      {helper && <span id={`${id}-helper`}>{helper}</span>}
    </div>
  );
}
