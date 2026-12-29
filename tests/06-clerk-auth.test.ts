import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  userId: "user_abc123" as string | null,
  email: "staff@example.test",
  role: "volunteer" as string,
  token: "clerk-supabase-jwt" as string | null,
  staffRow: { role: "volunteer" } as { role: string } | null,
  queryError: null as { message: string } | null,
  tokenTemplates: [] as string[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({
    userId: state.userId,
    sessionClaims: { email: state.email },
    getToken: vi.fn(async ({ template }: { template: string }) => {
      state.tokenTemplates.push(template);
      return state.token;
    }),
  })),
}));

// Exercise the installed Supabase SDK. Only the HTTP boundary is simulated.
const request = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const headers = new Headers(init?.headers);
  expect(url.pathname).toBe("/rest/v1/staff");
  expect(url.searchParams.get("id")).toBe("eq.user_abc123");
  expect(headers.get("Authorization")).toBe("Bearer clerk-supabase-jwt");
  if (state.queryError) return Response.json(state.queryError, { status: 403 });
  return Response.json(state.staffRow ? [state.staffRow] : []);
});

vi.mock("@/lib/supabase/config", () => ({
  getSupabaseConfig: () => ({ url: "https://project.supabase.co", key: "anon-key" }),
  isSupabaseConfigured: () => true,
}));

import { getClerkConfig, isClerkClientConfigured, isClerkConfigured, isSecureMode } from "../lib/clerk/config";
import { AccessError, createClient, requireStaff } from "../lib/supabase/server";

beforeEach(() => {
  state.userId = "user_abc123";
  state.role = "volunteer";
  state.staffRow = { role: "volunteer" };
  state.queryError = null;
  state.token = "clerk-supabase-jwt";
  state.tokenTemplates = [];
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_realvalue";
  process.env.CLERK_SECRET_KEY = "sk_test_realvalue";
  request.mockClear();
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  delete process.env.CLERK_SECRET_KEY;
});

describe("Clerk configuration", () => {
  it("needs both keys and rejects placeholders", () => {
    expect(getClerkConfig()).toEqual({ publishableKey: "pk_test_realvalue", secretKey: "sk_test_realvalue" });
    expect(isClerkConfigured()).toBe(true);
    expect(isSecureMode()).toBe(true);

    delete process.env.CLERK_SECRET_KEY;
    expect(isClerkConfigured()).toBe(false);
    expect(isSecureMode()).toBe(false);

    process.env.CLERK_SECRET_KEY = "sk_test_your-secret";
    expect(isClerkConfigured()).toBe(false);
  });

  it("exposes a browser-safe check that ignores the server secret key", () => {
    delete process.env.CLERK_SECRET_KEY;
    expect(isClerkClientConfigured()).toBe(true);

    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_your-publishable";
    expect(isClerkClientConfigured()).toBe(false);
  });
});

describe("server authorization with Clerk", () => {
  it("PA1: refuses an unauthenticated request with 401", async () => {
    state.userId = null;
    await expect(requireStaff()).rejects.toMatchObject({ status: 401 });
  });

  it("PA2: refuses a signed-in user with no staff row with 403", async () => {
    state.staffRow = null;
    await expect(requireStaff()).rejects.toMatchObject({ status: 403 });
  });

  it("PA3: returns the role from the staff table for a Clerk user ID", async () => {
    state.role = "supervisor";
    state.staffRow = { role: "supervisor" };

    const session = await requireStaff();
    expect(session).toEqual({ userId: "user_abc123", email: "staff@example.test", role: "supervisor" });
    expect(request).toHaveBeenCalledOnce();
  });

  it("passes the Clerk supabase JWT to the Supabase client", async () => {
    const client = await createClient();
    const result = await client?.from("staff").select("role").eq("id", "user_abc123").maybeSingle();
    expect(result?.error).toBeNull();
    expect(state.tokenTemplates).toEqual(["supabase"]);
    expect(request).toHaveBeenCalledOnce();
  });

  it("PA1 refuses a missing database token before requesting any staff data", async () => {
    state.token = null;
    await expect(requireStaff()).rejects.toMatchObject({ status: 401 });
    expect(request).not.toHaveBeenCalled();
  });

  it("surfaces database errors as a clear failure", async () => {
    state.queryError = { message: "permission denied" };
    await expect(requireStaff()).rejects.toThrow(/Could not verify staff access/);
  });

  it("maps access errors to the right HTTP status", () => {
    const response = new AccessError("Denied", 403);
    expect(response.status).toBe(403);
  });
});
