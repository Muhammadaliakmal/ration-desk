"use client";

import { isClerkClientConfigured } from "@/lib/clerk/config";
import { isRole, type Role } from "./auth/roles";
import { isSupabaseConfigured } from "./supabase/config";
import { loadDeskData, saveDeskData } from "./desk-storage";
import type { DeskData, FamilyInput, Item, Result, Status } from "./ration-desk";

/** Dev preview keeps localStorage; production uses the server-only Supabase layer. */
export function usesServerData(): boolean {
  return isClerkClientConfigured() && isSupabaseConfigured();
}

export function saveLocalDeskData(data: DeskData): void {
  if (!usesServerData()) {
    saveDeskData(window.localStorage, data);
  }
}

export async function loadClientDeskData(): Promise<DeskData | undefined> {
  if (!usesServerData()) {
    return loadDeskData(window.localStorage);
  }

  const response = await fetch("/api/desk", { cache: "no-store" });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload !== "object" || !("data" in payload)) {
    const error = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
      ? payload.error
      : "Saved desk data could not be loaded.";
    throw new Error(error);
  }
  return payload.data as DeskData;
}

async function post<T>(path: string, body: object): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload: unknown = await response.json().catch(() => null);
  return (payload ?? { ok: false, error: "The request could not be completed." }) as T;
}

export function registerFamilyOnServerClient(input: FamilyInput): Promise<Result<{ status: Status }>> {
  return post<Result<{ status: Status }>>("/api/desk/families", input);
}

export async function loadStaffRole(): Promise<Role | null> {
  if (!usesServerData()) {
    return null;
  }
  try {
    const response = await fetch("/api/desk", { cache: "no-store" });
    const payload: unknown = await response.json().catch(() => null);
    const role = payload && typeof payload === "object" && "role" in payload ? payload.role : null;
    return isRole(role) ? role : null;
  } catch {
    return null;
  }
}

export function addStockOnServerClient(item: Item, quantity: number): Promise<Result> {
  return post<Result>("/api/desk/stock", { item, quantity });
}

export function distributeOnServerClient(
  cnic: string,
  date: string,
): Promise<Result<{ slip: string; package: Record<Item, number> }>> {
  return post<Result<{ slip: string; package: Record<Item, number> }>>("/api/desk/distribute", { cnic, date });
}

export function setReviewStatusOnServerClient(cnic: string, status: "eligible" | "not_eligible"): Promise<Result<{ status: Status }>> {
  return post<Result<{ status: Status }>>("/api/desk/review", { cnic, status });
}
