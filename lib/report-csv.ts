import {
  AREAS,
  ITEMS,
  maskCnic,
  type Family,
  type MonthlyReport,
} from "./ration-desk";
import { ITEM_DETAILS } from "./item-details";

/** Column order agreed for R26. Non-applicable cells are left empty. */
export const REPORT_CSV_COLUMNS = [
  "month",
  "section",
  "label",
  "value",
  "unit",
  "family_name",
  "masked_cnic",
] as const;

function quote(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function safeMask(cnic: string): string {
  try {
    return maskCnic(cnic);
  } catch {
    return "";
  }
}

/**
 * Builds a CSV that opens in Excel: header row, then the monthly total, every
 * area, every stock item used and one row per eligible family not served.
 */
export function buildReportCsv(month: string, report: MonthlyReport, families: Family[]): string {
  const rows: string[][] = [];
  const addRow = (
    section: string,
    label: string,
    value = "",
    unit = "",
    familyName = "",
    maskedCnic = "",
  ) => {
    // CSV quoting alone does not keep Excel from evaluating a name as a formula.
    const name = /^\s*[=+@-]/.test(familyName) ? "'" + familyName : familyName;
    rows.push([month, section, label, value, unit, name, maskedCnic]);
  };

  addRow("total", "Families served", String(report.familiesServed));
  for (const area of AREAS) {
    addRow("area", area, String(report.byArea[area]));
  }
  for (const item of ITEMS) {
    addRow("stock_used", item, String(report.stockUsed[item]), ITEM_DETAILS[item].unit);
  }

  const familiesByCnic = new Map(families.map((family) => [family.cnic, family]));
  for (const cnic of report.notServed) {
    addRow(
      "not_served",
      "Eligible family not served",
      "",
      "",
      familiesByCnic.get(cnic)?.name ?? "",
      safeMask(cnic),
    );
  }

  return [REPORT_CSV_COLUMNS.join(","), ...rows.map((row) => row.map(quote).join(","))].join("\r\n");
}
