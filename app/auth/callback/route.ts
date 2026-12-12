import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/families";

  const supabase = await createClient();
  if (!code || !supabase) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: staff } = await supabase
    .from("staff")
    .select("role")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  if (!user || !staff) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=not_invited`);
  }

  const destination = next.startsWith("/") && !next.startsWith("//") ? next : "/families";
  return NextResponse.redirect(`${origin}${destination}`);
}
