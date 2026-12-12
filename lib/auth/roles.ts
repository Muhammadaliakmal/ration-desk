/** Staff roles mirrored from the Supabase `staff` table. */
export type Role = "volunteer" | "supervisor" | "owner";

export const ROLES: readonly Role[] = ["volunteer", "supervisor", "owner"];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && ROLES.some((role) => role === value);
}

/** PA1/PA2: only an invited, authenticated staff member may reach desk data. */
export function canUseDesk(role: Role | null): boolean {
  return role !== null;
}

/** PA3-PA5: volunteers and above run the desk, but may not manage access. */
export function canRegisterFamily(role: Role | null): boolean {
  return role !== null;
}

export function canAddStock(role: Role | null): boolean {
  return role !== null;
}

export function canDistribute(role: Role | null): boolean {
  return role !== null;
}

/** PA4/PA6: only a supervisor or the owner may finalise a review case. */
export function canDecideReview(role: Role | null): boolean {
  return role === "supervisor" || role === "owner";
}

/** PA5: only the owner may invite or change roles, and never their own. */
export function canManageRoles(role: Role | null): boolean {
  return role === "owner";
}

export function canChangeRole(actor: Role | null, targetUserId: string, actorUserId: string): boolean {
  return canManageRoles(actor) && targetUserId !== actorUserId;
}
