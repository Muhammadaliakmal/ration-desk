"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const ERRORS: Record<string, string> = {
  auth_failed: "Google sign-in could not be completed. Please try again.",
  not_invited: "This Google account has not been invited to the desk.",
};

export default function LoginPage() {
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code && ERRORS[code]) {
      setError(ERRORS[code]);
    }
  }, []);

  async function handleSignIn() {
    setWorking(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (signInError) {
        setError(signInError.message);
        setWorking(false);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in is unavailable.");
      setWorking(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <span className="login-mark" aria-hidden="true">RD</span>
        <p className="eyebrow">RATION DESK <span>•</span> STAFF ACCESS</p>
        <h1 id="login-title">Sign in to the desk</h1>
        <p className="login-copy">
          Access is limited to Google accounts invited by the project owner. New accounts start as volunteers.
        </p>

        {error && <p className="form-error" role="alert">{error}</p>}

        {configured ? (
          <button className="submit-button" type="button" onClick={handleSignIn} disabled={working}>
            <span>{working ? "Opening Google…" : "Continue with Google"}</span>
            <span className="button-arrow" aria-hidden="true">→</span>
          </button>
        ) : (
          <div className="threshold-notice" role="status">
            <span className="threshold-icon" aria-hidden="true">i</span>
            <p>
              <strong>Local preview mode.</strong> Secure sign-in is not configured, so desk data stays in this browser.
              Configure Supabase to enable invited Google accounts.
            </p>
          </div>
        )}

        <a className="login-link" href="/families">Continue to the local preview</a>
      </section>
    </main>
  );
}
