import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  role: "volunteer" as string,
  stockRows: [
    { item: "flour", quantity: 40 },
    { item: "rice", quantity: 20 },
    { item: "sugar", quantity: 10 },
    { item: "oil", quantity: 10 },
    { item: "daal", quantity: 10 },
  ] as { item: string; quantity: number }[],
  familyRows: [
    {
      name: "Aamina Sheikh",
      cnic: "42101-1000001-1",
      phone: "03001111111",
      area: "Orangi",
      members: 4,
      income: 18_000,
      status: "eligible",
    },
  ],
  distributionRows: [
    {
      cnic: "42101-1000001-1",
      date: "2026-12-04",
      slip: "RD-000001",
      package: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 },
    },
  ],
  insertError: null as { message: string; code?: string } | null,
  rpcResult: { slip: "RD-000002", package: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 } } as unknown,
  rpcError: null as { message: string } | null,
  rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
}));

function tableBuilder(rows: unknown[], limit: number) {
  const builder = {
    select: () => builder,
    order: () => builder,
    range: async (from: number, to: number) => ({
      data: rows.slice(from, Math.min(to + 1, from + limit)), count: rows.length, error: null,
    }),
    insert: async () => ({ error: state.insertError }),
    eq: () => builder,
    maybeSingle: async () => ({ data: null, error: null }),
    then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
      Promise.resolve({ data: rows.slice(0, limit), count: rows.length, error: null }).then(resolve, reject),
  };
  return builder;
}

const client = {
  from: (table: string) =>
    tableBuilder(
      table === "families"
        ? state.familyRows
        : table === "stock"
          ? state.stockRows
          : state.distributionRows,
      table === "stock" ? 5 : 1,
    ),
  rpc: async (name: string, args: Record<string, unknown>) => {
    state.rpcCalls.push({ name, args });
    return { data: state.rpcResult, error: state.rpcError };
  },
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => client),
  requireStaff: vi.fn(async () => ({
    userId: "user-1",
    email: "volunteer@example.test",
    role: state.role,
  })),
}));

import { createRationDesk } from "../lib/ration-desk";
import {
  addStockOnServer,
  distributeOnServer,
  getReportOnServer,
  loadDeskSnapshot,
  registerFamilyOnServer,
  setReviewStatusOnServer,
} from "../lib/desk-data";

beforeEach(() => {
  state.role = "volunteer";
  state.insertError = null;
  state.rpcError = null;
  state.rpcCalls = [];
  state.rpcResult = { slip: "RD-000002", package: { flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 } };
});

describe("server-only desk data access", () => {
  it("rebuilds a valid desk snapshot from RLS-protected tables", async () => {
    const snapshot = await loadDeskSnapshot();
    const desk = createRationDesk(snapshot);

    expect(desk.getStock().flour).toBe(40);
    expect(desk.getFamily("42101-1000001-1")?.name).toBe("Aamina Sheikh");
    expect(desk.getMonthlyReport("2026-12").familiesServed).toBe(1);
  });

  it("rejects invalid family input before touching the database", async () => {
    const result = await registerFamilyOnServer({
      name: "Aamina Sheikh",
      cnic: "bad-cnic",
      phone: "03001111111",
      area: "Orangi",
      members: 4,
      income: 18_000,
    });

    expect(result.ok).toBe(false);
    expect(state.rpcCalls).toEqual([]);
  });

  it("turns a duplicate-CNIC database error into a clear refusal", async () => {
    state.insertError = { message: "duplicate key", code: "23505" };

    const result = await registerFamilyOnServer({
      name: "Aamina Sheikh",
      cnic: "42101-1000001-1",
      phone: "03001111111",
      area: "Orangi",
      members: 4,
      income: 18_000,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already registered/i);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "R12 refuses quantity %s without sending it to the database",
    async (quantity) => {
      expect(await addStockOnServer("rice", quantity)).toMatchObject({ ok: false });
      expect(state.rpcCalls).toEqual([]);
    },
  );

  it("calls the atomic stock function with validated quantities", async () => {
    expect((await addStockOnServer("flour", 25)).ok).toBe(true);
    expect(state.rpcCalls).toEqual([{ name: "add_stock", args: { p_item: "flour", p_quantity: 25 } }]);
  });

  it("R18 refuses an impossible date before calling the database", async () => {
    const result = await distributeOnServer("42101-1000001-1", "2026-02-29");
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/valid distribution date/i) });
    expect(state.rpcCalls).toEqual([]);
  });

  it("refuses an invalid date before calling the distribution function", async () => {
    const result = await distributeOnServer("42101-1000001-1", "04-12-2026");

    expect(result.ok).toBe(false);
    expect(state.rpcCalls).toEqual([]);
  });

  it("returns the slip and package from a successful distribution", async () => {
    const result = await distributeOnServer("42101-1000001-1", "2026-12-04");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.slip).toBe("RD-000002");
      expect(result.package).toEqual({ flour: 10, rice: 5, sugar: 2, oil: 2, daal: 2 });
    }
    expect(state.rpcCalls[0]?.name).toBe("distribute_ration");
  });

  it("PA4: a volunteer cannot finalise a review case on the server", async () => {
    const result = await setReviewStatusOnServer("42101-1000001-1", "eligible");

    expect(result.ok).toBe(false);
    expect(state.rpcCalls).toEqual([]);
  });

  it("PA6: a supervisor can finalise a review case", async () => {
    state.role = "supervisor";

    const result = await setReviewStatusOnServer("42101-1000001-1", "eligible");

    expect(result.ok).toBe(true);
    expect(state.rpcCalls[0]?.name).toBe("set_review_status");
  });

  it("R22/R25 includes families and slips beyond a server page limit", async () => {
    const served = "42101-1000002-2";
    const waiting = "42101-1000003-3";
    state.familyRows.push({ ...state.familyRows[0], cnic: served }, { ...state.familyRows[0], cnic: waiting });
    state.distributionRows.push({ ...state.distributionRows[0], cnic: served, slip: "RD-000002" });
    try {
      const report = await getReportOnServer("2026-12");
      expect(report.familiesServed).toBe(2);
      expect(report.stockUsed.flour).toBe(20);
      expect(report.notServed).toEqual([waiting]);
    } finally {
      state.familyRows.splice(1);
      state.distributionRows.splice(1);
    }
  });

  it("computes the report from server-loaded data", async () => {
    const report = await getReportOnServer("2026-12");

    expect(report.familiesServed).toBe(1);
    expect(report.stockUsed.flour).toBe(10);
  });
});
