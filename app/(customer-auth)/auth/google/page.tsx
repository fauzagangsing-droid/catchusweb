import type { Metadata } from "next";
import GoogleReturn from "@/components/auth/GoogleReturn";

export const metadata: Metadata = {
  title: "Masuk pakai Google",
  robots: { index: false, follow: false },
};

export default function GoogleReturnPage() {
  return <GoogleReturn />;
}
