// Read-only smoke check for the configured Supabase project.
// Run: node --env-file=.env.local scripts/supabase-live-check.mjs
// Never prints credentials; only table-level results.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.error("Missing Supabase URL or publishable key in .env.local");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

const results = [];
for (const table of ["staff", "families", "stock", "distributions"]) {
  const { data, error } = await supabase.from(table).select("*").limit(1);
  results.push({
    table,
    reachable: !error,
    rowsVisibleWithoutSignIn: error ? null : data.length,
    errorCode: error?.code ?? null,
    error: error?.message ?? null,
  });
}

console.log(JSON.stringify(results, null, 2));
