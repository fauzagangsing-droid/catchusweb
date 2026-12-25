import { translateAuthMessage } from "./messages";
import styles from "./Auth.module.css";

interface AuthStatusProps {
  message: string;
  type: "error" | "success";
}

export default function AuthStatus({ message, type }: AuthStatusProps) {
  return (
    <p className={`${styles.status} ${styles[type]}`} role={type === "error" ? "alert" : "status"}>
      {translateAuthMessage(message)}
    </p>
  );
}
