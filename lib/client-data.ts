"use client";

import { createContext, useContext } from "react";
import { isRole, type Role } from "./auth/roles";
import { loadDeskData, saveDeskData } from "./desk-storage";
import { createRationDesk, type DeskData, type FamilyInput, type Item, type RationDesk, type Result, type Status } from "./ration-desk";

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

// Preview tabs share one snapshot. Read it only after acquiring the write lock
// so a stale page cannot undo another tab's delivery, registration or slip.
export async function updateLocalDesk<T extends Result>(change: (desk: RationDesk) => T) {
  function write() {
    const storage = window.localStorage;
    const desk = createRationDesk(loadDeskData(storage));
    const result = change(desk);
    if (result.ok) saveDeskData(storage, desk.getData());
    return { desk, result };
  }

  return navigator.locks ? navigator.locks.request("ration-desk-data", write) : write();
}

export const REFRESH_WARNING = "Saved, but the desk could not refresh. Reload before making another change.";

export async function saveAndRefresh<T extends Result>(save: () => Promise<T>) {
  const result = await save();
  if (!result.ok) return { result, desk: null };
  try {
    const { data } = await loadClientDeskData(true);
    return { result, desk: createRationDesk(data) };
  } catch {
    // A failed read must never turn a confirmed write into a retry prompt.
    return { result, desk: null };
  }
}

async function post<T extends object = object>(path: string, body: object): Promise<Result<T>> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload: unknown = await response.json();
    if (payload && typeof payload === "object" && "ok" in payload) {
      if (response.ok && payload.ok === true) return payload as Result<T>;
      if (payload.ok === false && "error" in payload && typeof payload.error === "string") {
        return { ok: false, error: payload.error };
      }
    }
  } catch {
    // The connection may have failed after the server committed the change.
  }
  return { ok: false, error: "Could not confirm the save. Reload and check the records before trying again." };
}

export function registerFamilyOnServerClient(input: FamilyInput): Promise<Result<{ status: Status }>> {
  return post<{ status: Status }>("/api/desk/families", input);
}

export function addStockOnServerClient(item: Item, quantity: number): Promise<Result> {
  return post("/api/desk/stock", { item, quantity });
}

export function distributeOnServerClient(
  cnic: string,
  date: string,
): Promise<Result<{ slip: string; package: Record<Item, number> }>> {
  return post<{ slip: string; package: Record<Item, number> }>("/api/desk/distribute", { cnic, date });
}

export function setReviewStatusOnServerClient(cnic: string, status: "eligible" | "not_eligible"): Promise<Result<{ status: Status }>> {
  return post<{ status: Status }>("/api/desk/review", { cnic, status });
}
