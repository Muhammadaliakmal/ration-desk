"use client";

import { createContext, useContext } from "react";
import { isRole, type Role } from "./auth/roles";
import { loadDeskData } from "./desk-storage";
import type { DeskData, FamilyInput, Item, Result, Status } from "./ration-desk";

// The server selects the mode once. Public keys alone cannot determine it.
const DeskMode = createContext<boolean | null>(null);
export const DeskModeProvider = DeskMode.Provider;

export function useSecureMode(): boolean {
  const secure = useContext(DeskMode);
  if (secure === null) throw new Error("Desk mode is unavailable.");
  return secure;
}

export async function loadClientDeskData(secure: boolean): Promise<{ data: DeskData; role: Role | null }> {
  if (!secure) {
    return { data: loadDeskData(window.localStorage), role: null };
  }

  const response = await fetch("/api/desk", { cache: "no-store" });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !payload || typeof payload !== "object" || !("data" in payload)) {
    const error = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
      ? payload.error
      : "Saved desk data could not be loaded.";
    throw new Error(error);
  }
  const role = "role" in payload && isRole(payload.role) ? payload.role : null;
  return { data: payload.data, role };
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
