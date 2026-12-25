import shared from "@/components/jalanan/Jalanan.module.css";

interface AuthButtonProps {
  loading: boolean;
  idleText: string;
  loadingText: string;
}

export default function AuthButton({ loading, idleText, loadingText }: AuthButtonProps) {
  return (
    <button type="submit" className={shared.cta} disabled={loading}>
      {loading ? loadingText : idleText}
    </button>
  );
}
