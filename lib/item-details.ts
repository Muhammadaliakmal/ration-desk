import type { Item } from "./ration-desk";

/** Display labels and units shared by the stock, distribution and report screens. */
export const ITEM_DETAILS: Record<Item, { label: string; unit: string }> = {
  flour: { label: "Flour", unit: "kg" },
  rice: { label: "Rice", unit: "kg" },
  sugar: { label: "Sugar", unit: "kg" },
  oil: { label: "Cooking oil", unit: "L" },
  daal: { label: "Daal", unit: "kg" },
};
