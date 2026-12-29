import type { Item } from "./ration-desk";

export const LARGE_PACKAGE = { flour: 20, rice: 10, sugar: 4, oil: 4, daal: 4 } as const;

export const PACKAGE_DEFINITIONS = [
  {
    size: "small",
    label: "Small",
    familySize: "1–4 members",
    quantities: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
  },
  {
    size: "large",
    label: "Large",
    familySize: "5–20 members",
    quantities: LARGE_PACKAGE,
  },
] as const satisfies readonly {
  size: "small" | "large";
  label: string;
  familySize: string;
  quantities: Record<Item, number>;
}[];

export type PackageSize = (typeof PACKAGE_DEFINITIONS)[number]["size"];

export function packageForMembers(members: number): {
  size: PackageSize;
  quantities: Record<Item, number>;
} {
  if (!Number.isInteger(members) || members < 1 || members > 20) {
    throw new Error("Family members must be a whole number from 1 to 20.");
  }

  const definition = members <= 4 ? PACKAGE_DEFINITIONS[0] : PACKAGE_DEFINITIONS[1];
  return {
    size: definition.size,
    quantities: { ...definition.quantities },
  };
}
