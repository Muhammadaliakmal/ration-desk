import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { auth } from "@clerk/nextjs/server";
import { canUseDesk, isRole, type Role } from "@/lib/auth/roles";
import { isClerkConfigured } from "@/lib/clerk/config";
import { getSupabaseConfig } from "./config";

/**
 * Server-only Supabase client. Clerk signs users in; Supabase trusts the
 * Clerk `supabase` JWT so PostgREST and RLS see the Clerk user ID as `sub`.
 */
export async function createClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (!config || !isClerkConfigured()) {
    return null;
  }

  const { userId, getToken } = await auth();
  const token = userId ? await getToken({ template: "supabase" }) : null;
  if (!token) {
    throw new AccessError("Sign in again to access the shared desk.", 401);
  }

  // Clerk owns the session. The Supabase SSR cookie adapter requires
  // Supabase Auth, which is disabled when using an external access token.
  return createSupabaseClient(config.url, config.key, {
    accessToken: async () => token,
  });
}

export type StaffSession = { userId: string; email: string; role: Role };

/** PA1-PA4: an authenticated, invited Clerk account with a staff row. */
export async function requireStaff(): Promise<StaffSession> {
  if (!isClerkConfigured()) {
    throw new Error("Secure sign-in is not configured for this preview.");
  }

  const { userId, sessionClaims } = await auth();
  if (!userId) {
    throw new AccessError("Sign in with an invited Google account to continue.", 401);
  }

  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Secure sign-in is not configured for this preview.");
  }

  const { data: staff, error } = await supabase
    .from("staff")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error("Could not verify staff access.");
  }
  if (!staff || !isRole(staff.role) || !canUseDesk(staff.role)) {
    throw new AccessError("This Google account has not been invited to the desk.", 403);
  }

  const emailClaim = (sessionClaims as Record<string, unknown> | null)?.email;
  return {
    userId,
    email: typeof emailClaim === "string" ? emailClaim : "",
    role: staff.role,
  };
}

export class AccessError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AccessError";
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AccessError) {
    return Response.json({ ok: false, error: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : "The request could not be completed.";
  return Response.json({ ok: false, error: message }, { status: 400 });
}
