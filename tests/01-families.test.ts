import { describe, expect, it } from "vitest";
import { createRationDesk, maskCnic, type FamilyInput } from "../lib/ration-desk";

const validFamily = (overrides: Partial<FamilyInput> = {}): FamilyInput => ({
  name: "Amina Ahmed",
  cnic: "42101-1234567-1",
  phone: "03001234567",
  area: "Orangi",
  members: 4,
  income: 24_000,
  ...overrides,
});

describe("family registration", () => {
  it("R1-a records the head-of-family name", () => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily())).toEqual({ ok: true, status: "eligible" });
    expect(desk.getFamily("42101-1234567-1")?.name).toBe("Amina Ahmed");
  });

  it("R1-b refuses a missing or blank name without saving", () => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily({ name: "  " })).ok).toBe(false);
    expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
  });

  it("R2-a accepts the specified CNIC format", () => {
    expect(createRationDesk().registerFamily(validFamily()).ok).toBe(true);
  });

  it("R2-b refuses a CNIC without the required separators", () => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily({ cnic: "4210112345671" })).ok).toBe(false);
    expect(desk.getFamily("4210112345671")).toBeUndefined();
  });

  it("R3-a accepts an 11-digit phone number starting with 03", () => {
    expect(createRationDesk().registerFamily(validFamily({ phone: "03001234567" })).ok).toBe(true);
  });

  it.each(["0300123456", "04001234567", "0300123456a"])(
    "R3-b/R3-c refuses invalid phone number %s without saving",
    (phone) => {
      const desk = createRationDesk();

      expect(desk.registerFamily(validFamily({ phone })).ok).toBe(false);
      expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
    },
  );

  it("R4-a accepts an allowed area", () => {
    expect(createRationDesk().registerFamily(validFamily({ area: "Orangi" })).ok).toBe(true);
  });

  it("R4-b refuses an area outside the allowed list", () => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily({ area: "Gulshan" })).ok).toBe(false);
    expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
  });

  it.each([1, 20])("R5 accepts %i family members", (members) => {
    expect(createRationDesk().registerFamily(validFamily({ members })).ok).toBe(true);
  });

  it.each([0, 21, 2.5])("R5 refuses invalid member count %s without saving", (members) => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily({ members })).ok).toBe(false);
    expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
  });

  it("R6-a accepts a whole-rupee household income", () => {
    expect(createRationDesk().registerFamily(validFamily({ income: 40_000 })).ok).toBe(true);
  });

  it("R6-b refuses a fractional income without saving", () => {
    const desk = createRationDesk();

    expect(desk.registerFamily(validFamily({ income: 40_000.5 })).ok).toBe(false);
    expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
  });

  it("R6-c accepts zero income and R6-d refuses negative income", () => {
    expect(createRationDesk().registerFamily(validFamily({ income: 0 })).ok).toBe(true);

    const desk = createRationDesk();
    expect(desk.registerFamily(validFamily({ income: -1 })).ok).toBe(false);
    expect(desk.getFamily("42101-1234567-1")).toBeUndefined();
  });

  it("R7-a refuses duplicate CNICs without changing the saved family", () => {
    const desk = createRationDesk();
    desk.registerFamily(validFamily());

    expect(desk.registerFamily(validFamily({ name: "Duplicate" })).ok).toBe(false);
    expect(desk.getFamily("42101-1234567-1")?.name).toBe("Amina Ahmed");
  });

  it.each([
    [1, 8_000, "eligible"],
    [3, 24_001, "eligible"],
    [1, 8_001, "review"],
    [1, 12_000, "review"],
    [2, 24_001, "not_eligible"],
    [1, 12_001, "not_eligible"],
  ] as const)("R8 classifies %i members with Rs %i income as %s", (members, income, status) => {
    expect(createRationDesk().registerFamily(validFamily({ members, income }))).toEqual({
      ok: true,
      status,
    });
  });

  it("R9 masks a saved CNIC for display", () => {
    const desk = createRationDesk();
    desk.registerFamily(validFamily());

    expect(maskCnic("42101-1234567-1")).toBe("42101-*******-1");
    expect(maskCnic(desk.getFamily("42101-1234567-1")!.cnic)).toBe("42101-*******-1");
  });

  it("R10 leaves all desk data unchanged when registration fails", () => {
    const desk = createRationDesk();
    const before = desk.getData();

    expect(desk.registerFamily(validFamily({ income: -1 })).ok).toBe(false);
    expect(desk.getData()).toEqual(before);
  });
});
