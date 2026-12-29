import { afterEach, describe, expect, it, vi } from "vitest";
import { updateLocalDesk } from "../lib/client-data";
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

describe("shared preview storage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("R12 reads the previous delivery inside the write lock", async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    const request = vi.fn(async (_name: string, write: () => unknown) => {
      const earlier = createRationDesk();
      earlier.addStock("flour", 22);
      saveDeskData(storage, earlier.getData());
      return write();
    });
    vi.stubGlobal("navigator", { locks: { request } });

    await updateLocalDesk((desk) => desk.addStock("flour", 14));
    expect(request).toHaveBeenCalledOnce();
    expect(createRationDesk(loadDeskData(storage)).getStock().flour).toBe(36);
  });

  it("R18/R21 refuses a second distribution from another tab without writing", async () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    vi.stubGlobal("navigator", {});
    const desk = createRationDesk();
    desk.registerFamily({
      name: "Example Family", cnic: "42101-1000001-1", phone: "03000000001",
      area: "Malir", income: 0, members: 4,
    });
    for (const item of Object.keys(desk.getStock())) desk.addStock(item, 50);
    saveDeskData(storage, desk.getData());
    const give = () => updateLocalDesk((current) => current.distribute("42101-1000001-1", "2026-12-29"));
    expect((await give()).result.ok).toBe(true);
    const before = loadDeskData(storage);
    const write = vi.spyOn(storage, "setItem");
    expect((await give()).result).toMatchObject({ ok: false, error: expect.stringMatching(/already/) });
    expect(write).not.toHaveBeenCalled();
    expect(loadDeskData(storage)).toEqual(before);
  });
});
