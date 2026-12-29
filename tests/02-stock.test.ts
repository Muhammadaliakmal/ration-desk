import { describe, expect, it } from "vitest";
import { createRationDesk, type Item } from "../lib/ration-desk";
import { packageForMembers } from "../lib/ration-packages";

const EMPTY_STOCK: Record<Item, number> = {
  flour: 0,
  rice: 0,
  sugar: 0,
  oil: 0,
  daal: 0,
};

describe("stock management", () => {
  it("R11-a starts all five stock items at zero", () => {
    expect(createRationDesk().getStock()).toEqual(EMPTY_STOCK);
  });

  it("R12-a/R12-b adds positive whole-number stock to only the selected item", () => {
    const desk = createRationDesk();

    expect(desk.addStock("rice", 25)).toEqual({ ok: true });
    expect(desk.addStock("rice", 10)).toEqual({ ok: true });
    expect(desk.getStock()).toEqual({ ...EMPTY_STOCK, rice: 35 });
  });

  it.each([0, -5, 2.5, Number.MAX_SAFE_INTEGER + 1])(
    "R12-c/R12-d/R12-e refuses invalid quantity %s without changing stock",
    (quantity) => {
      const desk = createRationDesk();
      desk.addStock("rice", 25);
      const before = desk.getStock();

      expect(desk.addStock("rice", quantity).ok).toBe(false);
      expect(desk.getStock()).toEqual(before);
    },
  );

  it("refuses an unknown stock item without changing any stock", () => {
    const desk = createRationDesk();
    desk.addStock("rice", 25);
    const before = desk.getStock();

    expect(desk.addStock("beans", 5).ok).toBe(false);
    expect(desk.getStock()).toEqual(before);
  });

  it("refuses an addition that would exceed safe integer stock", () => {
    const desk = createRationDesk();
    desk.addStock("rice", Number.MAX_SAFE_INTEGER);

    expect(desk.addStock("rice", 1).ok).toBe(false);
    expect(desk.getStock().rice).toBe(Number.MAX_SAFE_INTEGER);
  });

  it.each([
    [1, "small", { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 }],
    [4, "small", { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 }],
    [5, "large", { flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 }],
    [20, "large", { flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 }],
  ] as const)("R13 selects the %s-member package and exact item amounts", (members, size, quantities) => {
    expect(packageForMembers(members)).toEqual({ size, quantities });
  });

  it.each([
    ["flour", 20], ["rice", 10], ["sugar", 4], ["oil", 4], ["daal", 4],
  ] as const)("R14-a/b/c checks %s below, at and above its threshold", (item, threshold) => {
    const desk = createRationDesk();
    desk.addStock(item, threshold - 1);
    expect(desk.getLowStockItems()).toContain(item);
    desk.addStock(item, 1);
    expect(desk.getLowStockItems()).toContain(item);
    desk.addStock(item, 1);
    expect(desk.getLowStockItems()).not.toContain(item);
  });

  it("R14-d lists each low item once and recalculates after distribution and reload", () => {
    const desk = createRationDesk();
    expect(desk.getLowStockItems()).toEqual(["flour", "rice", "sugar", "oil", "daal"]);
    for (const [item, count] of Object.entries({ flour: 30, rice: 16, sugar: 7, oil: 6, daal: 7 })) {
      desk.addStock(item, count);
    }
    expect(desk.getLowStockItems()).toEqual([]);
    desk.registerFamily({
      name: "Test Household", cnic: "42101-1000001-1", phone: "03000000001",
      area: "Malir", members: 3, income: 0,
    });
    expect(desk.distribute("42101-1000001-1", "2026-12-29").ok).toBe(true);
    expect(createRationDesk(desk.getData()).getLowStockItems()).toEqual(["flour", "oil"]);
  });
});
