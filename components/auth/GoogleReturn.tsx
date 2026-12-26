"use client";

import { useEffect, useRef } from "react";
import PaperCard from "@/components/jalanan/PaperCard";
import { finishGoogleSignIn } from "@/lib/google-auth";
import { createCustomerBrowserClient } from "@/lib/supabase/customer-browser";

async function signIn(hash: string): Promise<string | null> {
  try {
    const answer = finishGoogleSignIn(hash);
    if (!answer) return null;
    const { error } = await createCustomerBrowserClient().auth.signInWithIdToken({
      provider: "google",
      token: answer.token,
      nonce: answer.nonce,
    });
    return error ? null : answer.next;
  } catch {
    return null;
  }
}

export default function GoogleReturn() {
  const started = useRef(false);

  useEffect(() => {
    // The answer works once, and development mode runs effects twice.
    if (started.current) return;
    started.current = true;

    const { hash, pathname } = window.location;
    // Keeps the token out of the browser history.
    window.history.replaceState(null, "", pathname);
    signIn(hash).then((next) => {
      window.location.replace(next ?? "/login?error=google");
    });
  }, []);

  return (
    <PaperCard title="Masuk" isPageTitle>
      <p role="status">Lagi masuk pakai Google...</p>
    </PaperCard>
  );
}
