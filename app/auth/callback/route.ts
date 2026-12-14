import { NextResponse } from "next/server";
import { AccessError, requireStaff } from "@/lib/supabase/server";

/** Clerk handles the OAuth exchange; this route only checks desk membership. */
export async function GET(request: Request) {
  const { origin } = new URL(request.url);
  try {
    await requireStaff();
  } catch (error) {
    const code = error instanceof AccessError && error.status === 401 ? "auth_failed" : "not_invited";
    return NextResponse.redirect(`${origin}/login?error=${code}`);
  }
  return NextResponse.redirect(`${origin}/families`);
}
