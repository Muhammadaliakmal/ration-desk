export type SupabaseConfig = { url: string; key: string };

/**
 * Only public (publishable) values are read here. The service-role key is
 * never imported into browser code or exposed through NEXT_PUBLIC_ variables.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key || url.includes("your-project") || key.includes("your-publishable")) {
    return null;
  }
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}
