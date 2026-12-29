"use client";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

type ClerkWindow = Window & {
  Clerk?: { session?: { getToken: (options: { template: string }) => Promise<string | null> } | null };
};

/** Optional browser client: reads RLS-protected data with the Clerk JWT. */
export function createClient() {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error("Secure sign-in is not configured for this preview.");
  }
  return createSupabaseClient(config.url, config.key, {
    accessToken: async () => {
      const session = (window as ClerkWindow).Clerk?.session;
      return session ? session.getToken({ template: "supabase" }) : null;
    },
  });
}
