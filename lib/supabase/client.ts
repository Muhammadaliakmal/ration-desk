"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";

export function createClient() {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error("Secure sign-in is not configured for this preview.");
  }
  return createBrowserClient(config.url, config.key);
}
