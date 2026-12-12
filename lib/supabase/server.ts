import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { canUseDesk, isRole, type Role } from "@/lib/auth/roles";
import { getSupabaseConfig } from "./config";

export async function createClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (!config) {
    return null;
  }

  const cookieStore = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component; the proxy refreshes the session.
        }
      },
    },
  });
}

export type StaffSession = { userId: string; email: string; role: Role };

/** Server-side authorization: an invited Google account with a staff row. */
export async function requireStaff(): Promise<StaffSession> {
  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Secure sign-in is not configured for this preview.");
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new AccessError("Sign in with an invited Google account to continue.", 401);
  }

  const { data: staff, error: staffError } = await supabase
    .from("staff")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (staffError) {
    throw new Error("Could not verify staff access.");
  }
  if (!staff || !isRole(staff.role) || !canUseDesk(staff.role)) {
    throw new AccessError("This Google account has not been invited to the desk.", 403);
  }

  return {
    userId: data.user.id,
    email: data.user.email ?? "",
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
