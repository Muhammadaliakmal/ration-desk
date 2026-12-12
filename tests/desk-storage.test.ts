import { describe, expect, it } from "vitest";
import { createRationDesk } from "../lib/ration-desk";
import { getFamiliesFromDeskData, loadDeskData, saveDeskData } from "../lib/desk-storage";

function createMemoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();

  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

describe("desk localStorage persistence", () => {
  it("restores registered families after loading saved desk data", () => {
    const storage = createMemoryStorage();
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Amina Ahmed",
      cnic: "42101-1234567-1",
      phone: "03001234567",
      area: "Orangi",
      members: 4,
      income: 24_000,
    });

    saveDeskData(storage, desk.getData());
    const restored = createRationDesk(loadDeskData(storage));

    expect(getFamiliesFromDeskData(restored.getData())[0]?.name).toBe("Amina Ahmed");
  });

  it("restores stock quantities after loading saved desk data", () => {
    const storage = createMemoryStorage();
    const desk = createRationDesk();
    desk.addStock("rice", 25);

    saveDeskData(storage, desk.getData());
    const restored = createRationDesk(loadDeskData(storage));

    expect(restored.getStock().rice).toBe(25);
  });

  it("reports corrupt saved JSON instead of silently starting with empty data", () => {
    const storage = createMemoryStorage();
    storage.setItem("ration-desk-data", "{");

    expect(() => loadDeskData(storage)).toThrow();
  });
});
