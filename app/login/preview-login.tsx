"use client";

import { useEffect, useState } from "react";
import LoginCard from "./login-card";

const ERRORS: Record<string, string> = {
  auth_failed: "Google sign-in could not be completed. Please try again.",
  not_invited: "This Google account has not been invited to the desk.",
};

export default function PreviewLogin() {
  const [error, setError] = useState("");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code && ERRORS[code]) {
      setError(ERRORS[code]);
    }
  }, []);

  return (
    <LoginCard error={error} showPreviewLink>
      <div className="threshold-notice" role="status">
        <span className="threshold-icon" aria-hidden="true">i</span>
        <p>
          <strong>Local preview mode.</strong> Secure sign-in is not configured, so desk data stays in this browser.
          Configure Clerk and Supabase to enable invited Google accounts.
        </p>
      </div>
    </LoginCard>
  );
}
