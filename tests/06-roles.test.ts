import { describe, expect, it } from "vitest";
import {
  canAddStock,
  canChangeRole,
  canDecideReview,
  canDistribute,
  canManageRoles,
  canRegisterFamily,
  canUseDesk,
  isRole,
  type Role,
} from "../lib/auth/roles";

const ROLES: (Role | null)[] = [null, "volunteer", "supervisor", "owner"];

describe("staff role authorization (PA1-PA6)", () => {
  it("PA1/PA2 denies unauthenticated and uninvited users", () => {
    expect(canUseDesk(null)).toBe(false);
    expect(canRegisterFamily(null)).toBe(false);
    expect(canAddStock(null)).toBe(false);
    expect(canDistribute(null)).toBe(false);
  });

  it("PA3 lets every invited role use the desk and defaults are volunteers", () => {
    for (const role of ROLES.slice(1)) {
      expect(canUseDesk(role)).toBe(true);
      expect(canRegisterFamily(role)).toBe(true);
      expect(canAddStock(role)).toBe(true);
      expect(canDistribute(role)).toBe(true);
    }
  });

  it("PA4/PA6 only allows supervisors and owners to decide review cases", () => {
    expect(canDecideReview(null)).toBe(false);
    expect(canDecideReview("volunteer")).toBe(false);
    expect(canDecideReview("supervisor")).toBe(true);
    expect(canDecideReview("owner")).toBe(true);
  });

  it("PA5 only allows the owner to manage roles, never their own", () => {
    expect(canManageRoles(null)).toBe(false);
    expect(canManageRoles("volunteer")).toBe(false);
    expect(canManageRoles("supervisor")).toBe(false);
    expect(canManageRoles("owner")).toBe(true);
    expect(canChangeRole("owner", "user-2", "user-1")).toBe(true);
    expect(canChangeRole("owner", "user-1", "user-1")).toBe(false);
    expect(canChangeRole("supervisor", "user-2", "user-1")).toBe(false);
  });

  it("rejects unknown role values from a database or token", () => {
    expect(isRole("volunteer")).toBe(true);
    expect(isRole("admin")).toBe(false);
    expect(isRole(null)).toBe(false);
  });
});
