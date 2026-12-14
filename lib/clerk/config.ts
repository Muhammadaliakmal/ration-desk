import { isSupabaseConfigured } from "@/lib/supabase/config";

export type ClerkConfig = { publishableKey: string; secretKey: string };

/**
 * Only Clerk's public key is safe for the browser. The secret key is read on
 * the server from a non-NEXT_PUBLIC_ variable and is never bundled.
 */
export function getClerkConfig(): ClerkConfig | null {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const secretKey = process.env.CLERK_SECRET_KEY;

  if (!publishableKey || !secretKey) {
    return null;
  }
  if (publishableKey.includes("your-publishable") || secretKey.includes("your-secret")) {
    return null;
  }
  return { publishableKey, secretKey };
}

export function isClerkConfigured(): boolean {
  return getClerkConfig() !== null;
}

/** Server-only: secure mode needs the Clerk secret key and Supabase. */
export function isSecureMode(): boolean {
  return isClerkConfigured() && isSupabaseConfigured();
}

/**
 * Browser-safe check. Only NEXT_PUBLIC_ variables are inlined into the client
 * bundle, so client code must not depend on the secret key.
 */
export function isClerkClientConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return Boolean(key) && !key?.includes("your-publishable");
}
