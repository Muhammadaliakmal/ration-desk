import { describe, expect, it } from "vitest";
import { createRationDesk, type FamilyInput, type Item, type RationDesk } from "../lib/ration-desk";

const EMPTY_STOCK: Record<Item, number> = {
  flour: 0,
  rice: 0,
  sugar: 0,
  oil: 0,
  daal: 0,
};

const FAMILY: FamilyInput = {
  name: "Amina Ahmed",
  cnic: "42101-1234567-1",
  phone: "03001234567",
  area: "Orangi",
  members: 4,
  income: 24_000,
};

function deskWithFamily(overrides: Partial<FamilyInput> = {}): RationDesk {
  const desk = createRationDesk();
  desk.registerFamily({ ...FAMILY, ...overrides });
  return desk;
}

function stockFully(desk: RationDesk): void {
  desk.addStock("flour", 100);
  desk.addStock("rice", 100);
  desk.addStock("sugar", 100);
  desk.addStock("oil", 100);
  desk.addStock("daal", 100);
}

describe("ration distribution", () => {
  it("R16-a distributes a Small package to a registered eligible family", () => {
    const desk = deskWithFamily();
    stockFully(desk);

    const result = desk.distribute("42101-1234567-1", "2026-12-14");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.package).toEqual({ flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 });
    }
  });

  it("R16-b refuses a review family with a clear message and no stock change", () => {
    const desk = deskWithFamily({ cnic: "42101-2222222-2", income: 40_000 });
    stockFully(desk);
    const before = desk.getStock();

    const result = desk.distribute("42101-2222222-2", "2026-12-14");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/review/i);
    expect(desk.getStock()).toEqual(before);
  });

  it("R16-c refuses a not-eligible family with a clear message and no stock change", () => {
    const desk = deskWithFamily({ cnic: "42101-3333333-3", income: 60_000 });
    stockFully(desk);
    const before = desk.getStock();

    const result = desk.distribute("42101-3333333-3", "2026-12-14");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not eligible/i);
    expect(desk.getStock()).toEqual(before);
  });

  it("R17-a refuses an unregistered CNIC without changing stock", () => {
    const desk = deskWithFamily();
    stockFully(desk);
    const before = desk.getStock();

    const result = desk.distribute("42101-9999999-9", "2026-12-14");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not registered/i);
    expect(desk.getStock()).toEqual(before);
  });

  it("R17-b shows the not-registered reason before insufficient stock", () => {
    const desk = deskWithFamily();

    const result = desk.distribute("42101-9999999-9", "2026-12-14");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not registered/i);
  });

  it("R18-a refuses a second distribution in the same calendar month", () => {
    const desk = deskWithFamily();
    stockFully(desk);

    expect(desk.distribute("42101-1234567-1", "2026-12-14").ok).toBe(true);
    const before = desk.getStock();
    const repeat = desk.distribute("42101-1234567-1", "2026-12-28");

    expect(repeat.ok).toBe(false);
    if (!repeat.ok) expect(repeat.error).toMatch(/already/i);
    expect(desk.getStock()).toEqual(before);
  });

  it("R18-b allows a family served on 2026-12-31 to be served again on 2027-01-01", () => {
    const desk = deskWithFamily();
    stockFully(desk);

    const december = desk.distribute("42101-1234567-1", "2026-12-31");
    const january = desk.distribute("42101-1234567-1", "2027-01-01");

    expect(december.ok).toBe(true);
    expect(january.ok).toBe(true);
    if (december.ok && january.ok) {
      expect(december.slip).toBe("RD-000001");
      expect(january.slip).toBe("RD-000002");
    }
  });

  it("R18-c shows the already-served reason before insufficient stock", () => {
    const desk = deskWithFamily();
    stockFully(desk);
    desk.distribute("42101-1234567-1", "2026-12-01");
    const snapshot = { ...(desk.getData() as Record<string, unknown>), stock: { ...desk.getStock(), oil: 1 } };

    const leanDesk = createRationDesk(snapshot);
    const result = leanDesk.distribute("42101-1234567-1", "2026-12-20");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already/i);
  });

  it("R19-a/R19-b refuse a package short on one item without changing any stock", () => {
    const desk = deskWithFamily({ members: 5 });
    stockFully(desk);
    const leanDesk = createRationDesk({
      ...(desk.getData() as Record<string, unknown>),
      stock: { ...desk.getStock(), oil: 3 },
    });
    const before = leanDesk.getStock();

    const result = leanDesk.distribute("42101-1234567-1", "2026-12-14");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/insufficient stock/i);
    expect(leanDesk.getStock()).toEqual(before);
    expect(leanDesk.getStock().flour).toBe(100);
  });

  it("R19-c/R15 refuse with insufficient stock and never store negative quantities", () => {
    const desk = deskWithFamily();

    const result = desk.distribute("42101-1234567-1", "2026-12-14");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/insufficient stock/i);
    expect(Object.values(desk.getStock()).every((quantity) => quantity >= 0)).toBe(true);
    expect(desk.getStock()).toEqual(EMPTY_STOCK);
  });

  it("R20-a deducts the exact Small package amounts on success", () => {
    const desk = deskWithFamily();
    stockFully(desk);

    expect(desk.distribute("42101-1234567-1", "2026-12-14").ok).toBe(true);
    expect(desk.getStock()).toEqual({
      flour: 90,
      rice: 95,
      sugar: 98,
      oil: 98,
      daal: 98,
    });
  });

  it("R20-b deducts the exact Large package amounts on success", () => {
    const desk = deskWithFamily({ cnic: "42101-4444444-4", members: 5 });
    stockFully(desk);

    expect(desk.distribute("42101-4444444-4", "2026-12-14").ok).toBe(true);
    expect(desk.getStock()).toEqual({
      flour: 80,
      rice: 90,
      sugar: 96,
      oil: 96,
      daal: 96,
    });
  });

  it("R21-a/R21-b give the first successful distribution slip RD-000001", () => {
    const desk = deskWithFamily();
    stockFully(desk);

    const result = desk.distribute("42101-1234567-1", "2026-12-14");

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.slip).toBe("RD-000001");
  });

  it("R21-c does not consume a slip number on a refused attempt", () => {
    const desk = deskWithFamily();
    stockFully(desk);
    desk.registerFamily({
      ...FAMILY,
      cnic: "42101-5555555-5",
      name: "Sana Khan",
    });

    expect(desk.distribute("42101-1234567-1", "2026-12-14").ok).toBe(true);
    expect(desk.distribute("42101-1234567-1", "2026-12-15").ok).toBe(false);
    const second = desk.distribute("42101-5555555-5", "2026-12-16");

    expect(second.ok).toBe(true);
    if (second.ok) expect(second.slip).toBe("RD-000002");
  });

  it("refuses an invalid distribution date without changing stock", () => {
    const desk = deskWithFamily();
    stockFully(desk);
    const before = desk.getStock();

    const result = desk.distribute("42101-1234567-1", "14-12-2026");

    expect(result.ok).toBe(false);
    expect(desk.getStock()).toEqual(before);
  });

  it("keeps distributions and stock consistent after a desk reload", () => {
    const desk = deskWithFamily();
    stockFully(desk);
    desk.distribute("42101-1234567-1", "2026-12-14");

    const restored = createRationDesk(desk.getData());

    expect(restored.getStock()).toEqual(desk.getStock());
    expect(restored.distribute("42101-1234567-1", "2026-12-20").ok).toBe(false);
  });
});
