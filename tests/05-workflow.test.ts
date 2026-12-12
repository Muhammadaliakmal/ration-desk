import { describe, expect, it } from "vitest";
import { createRationDesk, maskCnic, type Item } from "../lib/ration-desk";
import { buildReportCsv } from "../lib/report-csv";
import { getFamiliesFromDeskData, loadDeskData, saveDeskData } from "../lib/desk-storage";

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

const FAMILIES = [
  {
    name: "Aamina Sheikh",
    cnic: "42101-1000001-1",
    phone: "03001111111",
    area: "Naya Nazimabad",
    members: 3,
    income: 18_000,
  },
  {
    name: "Imran Bashir",
    cnic: "42101-2000002-2",
    phone: "03002222222",
    area: "Lyari",
    members: 6,
    income: 48_000,
  },
  {
    name: "Zoya Parveen",
    cnic: "42101-3000003-3",
    phone: "03003333333",
    area: "Malir",
    members: 2,
    income: 16_000,
  },
  {
    name: "Faisal Raza",
    cnic: "42101-4000004-4",
    phone: "03004444444",
    area: "Korangi",
    members: 4,
    income: 42_000,
  },
];

describe("end-to-end desk workflow with fictional data", () => {
  it("registers, stocks, distributes, reports and survives a reload", () => {
    const storage = memoryStorage();
    const desk = createRationDesk();

    for (const input of FAMILIES) {
      expect(desk.registerFamily(input).ok).toBe(true);
    }
    expect(desk.getFamily("42101-4000004-4")?.status).toBe("review");

    for (const item of ["flour", "rice", "sugar", "oil", "daal"] as Item[]) {
      expect(desk.addStock(item, 100).ok).toBe(true);
    }

    const small = desk.distribute("42101-1000001-1", "2026-12-04");
    const large = desk.distribute("42101-2000002-2", "2026-12-05");
    expect(small.ok).toBe(true);
    expect(large.ok).toBe(true);
    if (small.ok) expect(small.slip).toBe("RD-000001");
    if (large.ok) expect(large.slip).toBe("RD-000002");

    expect(desk.distribute("42101-4000004-4", "2026-12-06").ok).toBe(false);
    expect(desk.distribute("42101-1000001-1", "2026-12-07").ok).toBe(false);
    expect(desk.getStock()).toEqual({
      flour: 70,
      rice: 85,
      sugar: 94,
      oil: 94,
      daal: 94,
    });

    saveDeskData(storage, desk.getData());
    const restored = createRationDesk(loadDeskData(storage));
    expect(restored.getStock()).toEqual(desk.getStock());
    expect(restored.distribute("42101-1000001-1", "2026-12-08").ok).toBe(false);

    const report = restored.getMonthlyReport("2026-12");
    expect(report.familiesServed).toBe(2);
    expect(report.byArea).toEqual({
      "Naya Nazimabad": 1,
      Orangi: 0,
      Korangi: 0,
      Lyari: 1,
      Malir: 0,
    });
    expect(report.stockUsed).toEqual({ flour: 30, rice: 15, sugar: 6, oil: 6, daal: 6 });
    expect(report.notServed).toEqual(["42101-3000003-3"]);

    const csv = buildReportCsv("2026-12", report, getFamiliesFromDeskData(restored.getData()));
    expect(csv).toContain(maskCnic("42101-3000003-3"));
    expect(csv).not.toContain("42101-3000003-3");
    expect(csv).toContain("Zoya Parveen");
  });
});
