"use client";

import { useEffect, useState } from "react";
import { SignInButton } from "@clerk/nextjs";
import LoginCard from "./login-card";

const ERRORS: Record<string, string> = {
  auth_failed: "Google sign-in could not be completed. Please try again.",
  not_invited: "This Google account has not been invited to the desk.",
};

export default function ClerkLogin() {
  const [error, setError] = useState("");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code && ERRORS[code]) {
      setError(ERRORS[code]);
    }
  }, []);

  return (
    <LoginCard error={error}>
      <SignInButton mode="modal" forceRedirectUrl="/auth/callback">
        <button className="submit-button" type="button">
          <span>Continue with Google</span>
          <span className="button-arrow" aria-hidden="true">→</span>
        </button>
      </SignInButton>
    </LoginCard>
  );
}
