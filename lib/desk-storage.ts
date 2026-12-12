import { AREAS, type DeskData, type Family } from "./ration-desk";

const STORAGE_KEY = "ration-desk-data";

type DeskStorage = Pick<Storage, "getItem" | "setItem">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFamily(value: unknown): value is Family {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.cnic === "string" &&
    /^\d{5}-\d{7}-\d$/.test(value.cnic) &&
    typeof value.phone === "string" &&
    typeof value.area === "string" &&
    AREAS.some((area) => area === value.area) &&
    typeof value.members === "number" &&
    Number.isInteger(value.members) &&
    typeof value.income === "number" &&
    Number.isSafeInteger(value.income) &&
    (value.status === "eligible" || value.status === "review" || value.status === "not_eligible")
  );
}

export function loadDeskData(storage: DeskStorage): DeskData | undefined {
  const saved = storage.getItem(STORAGE_KEY);
  return saved === null ? undefined : JSON.parse(saved);
}

export function getFamiliesFromDeskData(data: DeskData): Family[] {
  if (!isRecord(data) || !Array.isArray(data.families) || !data.families.every(isFamily)) {
    throw new Error("Cannot read family records from the saved desk data.");
  }
  return data.families.map((family) => ({ ...family }));
}

export function saveDeskData(storage: DeskStorage, data: DeskData): void {
  const serialized = JSON.stringify(data);
  if (serialized === undefined) {
    throw new Error("Ration desk data could not be serialized.");
  }
  storage.setItem(STORAGE_KEY, serialized);
}
