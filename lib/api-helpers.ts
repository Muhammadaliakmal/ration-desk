import { errorResponse } from "@/lib/supabase/server";

export async function parseBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error("Invalid request body.");
    }
    return body as Record<string, unknown>;
  } catch {
    throw new Error("Send a valid JSON request body.");
  }
}

export function resultResponse(result: { ok: boolean }): Response {
  return Response.json(result, { status: result.ok ? 200 : 400 });
}

export function handleApiError(error: unknown): Response {
  return errorResponse(error);
}

export function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function asNumber(value: unknown): number {
  return typeof value === "number" ? value : Number.NaN;
}
