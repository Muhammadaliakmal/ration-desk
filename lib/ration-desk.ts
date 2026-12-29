/**
 * Ration Desk: the business rules.
 *
 * This file is the "contract". The lead's hidden tests call these exact names,
 * so keep every name, input and output below. You build the insides.
 *
 * Rules for this file:
 * - Only rules and data here. No React, no page code, no localStorage, no database.
 * - Every function returns a result. It never shows anything on the screen.
 */

import { LARGE_PACKAGE, packageForMembers } from "./ration-packages";

export const AREAS = ["Naya Nazimabad", "Orangi", "Korangi", "Lyari", "Malir"] as const;
export const ITEMS = ["flour", "rice", "sugar", "oil", "daal"] as const;

export type Area = (typeof AREAS)[number];
export type Item = (typeof ITEMS)[number];
export type Status = "eligible" | "review" | "not_eligible";

/** What the volunteer types when registering a family. */
export type FamilyInput = {
  name: string;
  cnic: string; // like "42101-1234567-1"
  phone: string; // like "03001234567"
  area: string;
  members: number;
  income: number; // monthly income of the whole family, in rupees
};

export type Family = FamilyInput & { status: Status };

/** Every action returns { ok: true, ... } or { ok: false, error: "clear message" }. */
export type Fail = { ok: false; error: string };
export type Result<T = object> = ({ ok: true } & T) | Fail;

export type MonthlyReport = {
  familiesServed: number;
  byArea: Record<Area, number>; // every area, 0 if nobody was served there
  stockUsed: Record<Item, number>; // every item, 0 if none was used
  notServed: string[]; // CNICs of eligible families not served in this month, in the order they were registered
};

/** All saved data. The page saves this (for example in localStorage) and gives it back next time. */
export type DeskData = unknown;

export type RationDesk = {
  registerFamily(input: FamilyInput): Result<{ status: Status }>;
  getFamily(cnic: string): Family | undefined;
  addStock(item: string, quantity: number): Result;
  getStock(): Record<Item, number>;
  getLowStockItems(): Item[];
  distribute(cnic: string, date: string): Result<{ slip: string; package: Record<Item, number> }>; // date like "2026-12-14"
  getMonthlyReport(month: string): MonthlyReport; // month like "2026-12"
  getData(): DeskData;
};

type DistributionRecord = {
  cnic: string;
  date: string;
  slip: string;
  package: Record<Item, number>;
};

type DeskSnapshot = {
  version: 1;
  families: Family[];
  stock: Record<Item, number>;
  distributions: DistributionRecord[];
  nextSlipNumber: number;
};

const EMPTY_STOCK: Record<Item, number> = {
  flour: 0,
  rice: 0,
  sugar: 0,
  oil: 0,
  daal: 0,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isStatus(value: unknown): value is Status {
  return value === "eligible" || value === "review" || value === "not_eligible";
}

function isFamily(value: unknown): value is Family {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.name === "string" &&
    value.name.trim() !== "" &&
    typeof value.cnic === "string" &&
    /^\d{5}-\d{7}-\d$/.test(value.cnic) &&
    typeof value.phone === "string" &&
    /^03\d{9}$/.test(value.phone) &&
    typeof value.area === "string" &&
    AREAS.some((area) => area === value.area) &&
    typeof value.members === "number" &&
    Number.isInteger(value.members) &&
    value.members >= 1 &&
    value.members <= 20 &&
    typeof value.income === "number" &&
    Number.isSafeInteger(value.income) &&
    value.income >= 0 &&
    isStatus(value.status)
  );
}

function isDeskSnapshot(value: unknown): value is DeskSnapshot {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.families)) {
    return false;
  }

  if (!value.families.every(isFamily) || !isRecord(value.stock)) {
    return false;
  }

  const stock = value.stock;
  if (!ITEMS.every((item) => {
    const quantity = stock[item];
    return typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity >= 0;
  })) {
    return false;
  }

  if (!Array.isArray(value.distributions)) {
    return false;
  }

  return (
    value.distributions.every((distribution) => {
      if (
        !isRecord(distribution) ||
        typeof distribution.cnic !== "string" ||
        !/^\d{5}-\d{7}-\d$/.test(distribution.cnic) ||
        typeof distribution.date !== "string" ||
        typeof distribution.slip !== "string" ||
        !isRecord(distribution.package)
      ) {
        return false;
      }

      const packageAmounts = distribution.package;
      return ITEMS.every((item) => {
        const quantity = packageAmounts[item];
        return typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity >= 0;
      });
    }) &&
    typeof value.nextSlipNumber === "number" &&
    Number.isSafeInteger(value.nextSlipNumber) &&
    value.nextSlipNumber >= 1
  );
}

function createEmptySnapshot(): DeskSnapshot {
  return {
    version: 1,
    families: [],
    stock: { ...EMPTY_STOCK },
    distributions: [],
    nextSlipNumber: 1,
  };
}

/** Hides the middle of a CNIC: "42101-1234567-1" becomes "42101-*******-1". */
export function maskCnic(cnic: string): string {
  const match = /^(\d{5})-\d{7}-(\d)$/.exec(cnic);
  if (!match) {
    throw new Error("Cannot mask an invalid CNIC.");
  }

  return `${match[1]}-*******-${match[2]}`;
}

/**
 * Dates are Karachi-local calendar dates supplied by the volunteer. The calendar
 * month therefore comes directly from the date string; UTC construction is used
 * only to reject dates such as 2026-02-30. A trailing time, if present, is ignored.
 */
export function parseDeskDate(date: string): { day: string; month: string } | undefined {
  if (typeof date !== "string") {
    return undefined;
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(date);
  if (!match) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return undefined;
  }

  return { day: `${match[1]}-${match[2]}-${match[3]}`, month: `${match[1]}-${match[2]}` };
}

/** Accepts "2026-12" and normalizes a full date to its calendar month. */
function normalizeReportMonth(month: string): string {
  return typeof month === "string" && /^\d{4}-\d{2}(?:-\d{2})?$/.test(month)
    ? month.slice(0, 7)
    : "";
}

/**
 * Makes a desk. With saved data (from getData), it continues from that data.
 * Each desk keeps its own data: two desks never share families, stock or slips.
 */
export function createRationDesk(saved?: DeskData): RationDesk {
  let snapshot: DeskSnapshot;

  if (saved === undefined) {
    snapshot = createEmptySnapshot();
  } else if (isDeskSnapshot(saved)) {
    snapshot = {
      ...saved,
      families: saved.families.map((family) => ({ ...family })),
      stock: { ...saved.stock },
      distributions: saved.distributions.map((distribution) => ({
        ...distribution,
        package: { ...distribution.package },
      })),
    };
  } else {
    throw new Error("Saved ration desk data is invalid or unsupported.");
  }

  return {
    registerFamily(input) {
      if (!input || typeof input !== "object") {
        return { ok: false, error: "Enter the family's details." };
      }

      if (typeof input.name !== "string" || input.name.trim() === "") {
        return { ok: false, error: "Head-of-family name is required." };
      }
      if (typeof input.cnic !== "string" || !/^\d{5}-\d{7}-\d$/.test(input.cnic)) {
        return { ok: false, error: "Enter a CNIC in the format 42101-1234567-1." };
      }
      if (typeof input.phone !== "string" || !/^03\d{9}$/.test(input.phone)) {
        return { ok: false, error: "Enter an 11-digit phone number starting with 03." };
      }
      if (typeof input.area !== "string" || !AREAS.some((area) => area === input.area)) {
        return { ok: false, error: "Choose one of the listed service areas." };
      }
      if (!Number.isInteger(input.members) || input.members < 1 || input.members > 20) {
        return { ok: false, error: "Family members must be a whole number from 1 to 20." };
      }
      if (!Number.isSafeInteger(input.income) || input.income < 0) {
        return { ok: false, error: "Monthly income must be a non-negative whole number of rupees." };
      }
      if (snapshot.families.some((family) => family.cnic === input.cnic)) {
        return { ok: false, error: "A family with this CNIC is already registered." };
      }

      const incomePerPerson = Math.floor(input.income / input.members + 0.5);
      const status: Status =
        incomePerPerson <= 8_000
          ? "eligible"
          : incomePerPerson <= 12_000
            ? "review"
            : "not_eligible";

      snapshot.families.push({
        ...input,
        name: input.name.trim(),
        status,
      });

      return { ok: true, status };
    },
    getFamily(cnic) {
      const family = snapshot.families.find((savedFamily) => savedFamily.cnic === cnic);
      return family ? { ...family } : undefined;
    },
    addStock(item, quantity) {
      const stockItem = ITEMS.find((knownItem) => knownItem === item);
      if (!stockItem) {
        return { ok: false, error: "Choose a valid stock item." };
      }
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        return { ok: false, error: "Stock quantity must be a positive whole number." };
      }

      const nextQuantity = snapshot.stock[stockItem] + quantity;
      if (!Number.isSafeInteger(nextQuantity)) {
        return { ok: false, error: "This stock quantity exceeds the supported range." };
      }

      snapshot.stock[stockItem] = nextQuantity;
      return { ok: true };
    },
    getStock() {
      return { ...snapshot.stock };
    },
    getLowStockItems() {
      return ITEMS.filter((item) => snapshot.stock[item] <= LARGE_PACKAGE[item]);
    },
    distribute(cnic, date) {
      const family = snapshot.families.find((savedFamily) => savedFamily.cnic === cnic);
      if (!family) {
        return { ok: false, error: "This CNIC is not registered. Register the family before giving ration." };
      }
      if (family.status === "review") {
        return { ok: false, error: "This family is under review and cannot receive ration until a supervisor decides." };
      }
      if (family.status !== "eligible") {
        return { ok: false, error: "This family is not eligible for ration." };
      }

      const parsedDate = parseDeskDate(date);
      if (!parsedDate) {
        return { ok: false, error: "Enter a valid distribution date in YYYY-MM-DD format." };
      }
      if (
        snapshot.distributions.some(
          (record) => record.cnic === cnic && parseDeskDate(record.date)?.month === parsedDate.month,
        )
      ) {
        return { ok: false, error: "This family has already received ration this month." };
      }

      const { quantities } = packageForMembers(family.members);
      const shortItem = ITEMS.find((item) => snapshot.stock[item] < quantities[item]);
      if (shortItem) {
        return {
          ok: false,
          error: `Insufficient stock: not enough ${shortItem} for this package. Nothing was changed.`,
        };
      }

      const slip = `RD-${String(snapshot.nextSlipNumber).padStart(6, "0")}`;
      const nextStock = { ...snapshot.stock };
      for (const item of ITEMS) {
        nextStock[item] -= quantities[item];
      }

      snapshot.stock = nextStock;
      snapshot.distributions.push({
        cnic,
        date: parsedDate.day,
        slip,
        package: { ...quantities },
      });
      snapshot.nextSlipNumber += 1;

      return { ok: true, slip, package: { ...quantities } };
    },
    getMonthlyReport(month) {
      const target = normalizeReportMonth(month);
      const records = snapshot.distributions.filter(
        (record) => parseDeskDate(record.date)?.month === target,
      );

      const byArea = Object.fromEntries(AREAS.map((area) => [area, 0])) as Record<Area, number>;
      const stockUsed: Record<Item, number> = { ...EMPTY_STOCK };
      const served = new Set<string>();

      for (const record of records) {
        served.add(record.cnic);
        const family = snapshot.families.find((savedFamily) => savedFamily.cnic === record.cnic);
        if (family && AREAS.some((area) => area === family.area)) {
          byArea[family.area as Area] += 1;
        }
        for (const item of ITEMS) {
          stockUsed[item] += record.package[item];
        }
      }

      const notServed = snapshot.families
        .filter((family) => family.status === "eligible" && !served.has(family.cnic))
        .map((family) => family.cnic);

      return { familiesServed: records.length, byArea, stockUsed, notServed };
    },
    getData() {
      return {
        ...snapshot,
        families: snapshot.families.map((family) => ({ ...family })),
        stock: { ...snapshot.stock },
        distributions: snapshot.distributions.map((distribution) => ({
          ...distribution,
          package: { ...distribution.package },
        })),
      };
    },
  };
}
