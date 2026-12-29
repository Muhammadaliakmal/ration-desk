import { describe, expect, it } from "vitest";
import { createRationDesk, type FamilyInput, type Item, type RationDesk } from "../lib/ration-desk";
import { REPORT_CSV_COLUMNS, buildReportCsv } from "../lib/report-csv";
import { getFamiliesFromDeskData } from "../lib/desk-storage";
import { maskCnic } from "../lib/ration-desk";

const EMPTY_STOCK: Record<Item, number> = {
  flour: 0,
  rice: 0,
  sugar: 0,
  oil: 0,
  daal: 0,
};

const ELIGIBLE: FamilyInput = {
  name: "Amina Ahmed",
  cnic: "42101-1234567-1",
  phone: "03001234567",
  area: "Orangi",
  members: 4,
  income: 24_000,
};

function stockFully(desk: RationDesk): void {
  desk.addStock("flour", 100);
  desk.addStock("rice", 100);
  desk.addStock("sugar", 100);
  desk.addStock("oil", 100);
  desk.addStock("daal", 100);
}

function seededDesk(): RationDesk {
  const desk = createRationDesk();
  desk.registerFamily(ELIGIBLE);
  desk.registerFamily({
    ...ELIGIBLE,
    name: "Sana Khan",
    cnic: "42101-2222222-2",
    area: "Lyari",
  });
  desk.registerFamily({
    ...ELIGIBLE,
    name: "Bilal Ahmed",
    cnic: "42101-3333333-3",
    area: "Malir",
    members: 6,
    income: 30_000,
  });
  desk.registerFamily({
    ...ELIGIBLE,
    name: "Review Case",
    cnic: "42101-4444444-4",
    area: "Korangi",
    income: 40_000,
  });
  desk.registerFamily({
    ...ELIGIBLE,
    name: "Over Limit",
    cnic: "42101-5555555-5",
    area: "Naya Nazimabad",
    income: 60_000,
  });
  stockFully(desk);

  desk.distribute("42101-1234567-1", "2026-12-05");
  desk.distribute("42101-3333333-3", "2026-12-10");
  desk.distribute("42101-2222222-2", "2027-01-07");
  return desk;
}

function parseCsv(csv: string): string[][] {
  return csv
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => {
      const cells: string[] = [];
      let current = "";
      let quoted = false;
      for (let index = 0; index < line.length; index += 1) {
        const character = line[index];
        if (character === '"') {
          if (quoted && line[index + 1] === '"') {
            current += '"';
            index += 1;
          } else {
            quoted = !quoted;
          }
        } else if (character === "," && !quoted) {
          cells.push(current);
          current = "";
        } else {
          current += character;
        }
      }
      cells.push(current);
      return cells;
    });
}

describe("monthly report", () => {
  it("R22-a counts only distributions in the selected month", () => {
    expect(seededDesk().getMonthlyReport("2026-12").familiesServed).toBe(2);
    expect(seededDesk().getMonthlyReport("2027-01").familiesServed).toBe(1);
  });

  it("R22-b reports zero families served in an empty month", () => {
    expect(seededDesk().getMonthlyReport("2026-11").familiesServed).toBe(0);
  });

  it("R23-a reports every area, including areas with zero families served", () => {
    const report = seededDesk().getMonthlyReport("2026-12");

    expect(report.byArea).toEqual({
      "Naya Nazimabad": 0,
      Orangi: 1,
      Korangi: 0,
      Lyari: 0,
      Malir: 1,
    });
  });

  it("R24-a reports the exact amounts used by a Small package", () => {
    const desk = createRationDesk();
    desk.registerFamily(ELIGIBLE);
    stockFully(desk);
    desk.distribute("42101-1234567-1", "2026-12-05");

    expect(desk.getMonthlyReport("2026-12").stockUsed).toEqual({
      flour: 10,
      rice: 5,
      sugar: 2,
      oil: 2,
      daal: 2,
    });
  });

  it("R24-b reports zero usage for every item in a month with no distributions", () => {
    expect(seededDesk().getMonthlyReport("2026-11").stockUsed).toEqual(EMPTY_STOCK);
  });

  it("R25-a lists only eligible families not served in the selected month, in registration order", () => {
    expect(seededDesk().getMonthlyReport("2026-12").notServed).toEqual(["42101-2222222-2"]);
  });

  it("R25-b excludes review and not-eligible families from the not-served list", () => {
    const desk = createRationDesk();
    desk.registerFamily({ ...ELIGIBLE, cnic: "42101-4444444-4", name: "Review Case", income: 40_000 });
    desk.registerFamily({ ...ELIGIBLE, cnic: "42101-5555555-5", name: "Over Limit", income: 60_000 });

    expect(desk.getMonthlyReport("2026-12").notServed).toEqual([]);
  });

  it("R26-a exports the agreed columns in order", () => {
    const desk = seededDesk();
    const rows = parseCsv(buildReportCsv("2026-12", desk.getMonthlyReport("2026-12"), getFamiliesFromDeskData(desk.getData())));

    expect(rows[0]).toEqual([...REPORT_CSV_COLUMNS]);
  });

  it("R26-b includes the total, all areas, all stock items and each eligible family not served", () => {
    const desk = seededDesk();
    const report = desk.getMonthlyReport("2026-12");
    const rows = parseCsv(buildReportCsv("2026-12", report, getFamiliesFromDeskData(desk.getData())));
    const cells = rows.slice(1);

    expect(cells).toContainEqual(["2026-12", "total", "Families served", "2", "", "", ""]);
    for (const area of Object.keys(report.byArea)) {
      expect(cells.some((row) => row[1] === "area" && row[2] === area)).toBe(true);
    }
    for (const item of Object.keys(report.stockUsed)) {
      expect(cells.some((row) => row[1] === "stock_used" && row[2] === item)).toBe(true);
    }
    expect(cells).toContainEqual(["2026-12", "not_served", "Eligible family not served", "", "", "Sana Khan", "42101-*******-2"]);
  });

  it("R26-c keeps CNICs masked and CSV values identical to the on-screen report", () => {
    const desk = seededDesk();
    const report = desk.getMonthlyReport("2026-12");
    const csv = buildReportCsv("2026-12", report, getFamiliesFromDeskData(desk.getData()));

    expect(csv).not.toContain("42101-2222222-2");
    expect(csv).toContain(maskCnic("42101-2222222-2"));

    const cells = parseCsv(csv).slice(1);
    const flourRow = cells.find((row) => row[1] === "stock_used" && row[2] === "flour");
    expect(flourRow?.[3]).toBe(String(report.stockUsed.flour));
  });

  it.each(["=1+1", "+1", "-1", "@example"])("R26 exports %s as text in spreadsheet cells", (name) => {
    const desk = createRationDesk();
    desk.registerFamily({ ...ELIGIBLE, name });
    const csv = buildReportCsv("2026-12", desk.getMonthlyReport("2026-12"), getFamiliesFromDeskData(desk.getData()));
    expect(parseCsv(csv).at(-1)?.[5]).toBe("'" + name);
  });

  it("escapes commas and quotes in family names so the CSV opens correctly", () => {
    const desk = createRationDesk();
    desk.registerFamily({ ...ELIGIBLE, name: 'Khan, "Amina"', cnic: "42101-6666666-6" });
    const csv = buildReportCsv("2026-12", desk.getMonthlyReport("2026-12"), getFamiliesFromDeskData(desk.getData()));
    const rows = parseCsv(csv);

    expect(rows.some((row) => row[5] === 'Khan, "Amina"')).toBe(true);
  });
});
