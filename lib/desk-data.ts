import {
  AREAS,
  createRationDesk,
  parseDeskDate,
  ITEMS,
  type DeskData,
  type FamilyInput,
  type Item,
  type MonthlyReport,
  type Result,
  type Status,
} from "./ration-desk";
import { createClient, requireStaff } from "@/lib/supabase/server";
import { canDecideReview } from "@/lib/auth/roles";

type FamilyRow = {
  name: string;
  cnic: string;
  phone: string;
  area: string;
  members: number;
  income: number;
  status: string;
};
type StockRow = { item: string; quantity: number };
type DistributionRow = { cnic: string; date: string; slip: string; package: Record<string, unknown> };

function isStatus(value: unknown): value is Status {
  return value === "eligible" || value === "review" || value === "not_eligible";
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function friendlyDbError(error: { message: string; code?: string }): string {
  if (error.code === "23505") {
    return "A family with this CNIC is already registered.";
  }
  return error.message;
}

/** Server-only: rebuild the desk snapshot from RLS-protected Supabase tables. */
export async function loadDeskSnapshot(): Promise<DeskData> {
  await requireStaff();
  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Secure sign-in is not configured.");
  }

  // The server may cap a response below the requested page size. Advance
  // by the number received and stop at the first response's exact count.
  const readRows = async <T>(table: string, columns: string, order: string): Promise<T[]> => {
    const rows: T[] = [];
    let total: number | undefined;
    do {
      const { data, error, count } = await supabase
        .from(table)
        .select(columns, { count: "exact" })
        .order(order)
        .range(rows.length, rows.length + 499);
      if (error || !data || count === null || (data.length === 0 && rows.length < (total ?? count))) {
        throw new Error("Saved desk data could not be loaded.");
      }
      total ??= count;
      rows.push(...(data as T[]));
    } while (rows.length < total);
    return rows;
  };

  const [familyRows, stockRows, distributionRows] = await Promise.all([
    readRows<FamilyRow>("families", "name,cnic,phone,area,members,income,status", "id"),
    readRows<StockRow>("stock", "item,quantity", "item"),
    readRows<DistributionRow>("distributions", "cnic,date,slip,package", "id"),
  ]);

  const quantities: Record<Item, number> = { flour: 0, rice: 0, sugar: 0, oil: 0, daal: 0 };
  for (const row of stockRows) {
    if (
      ITEMS.some((item) => item === row.item) &&
      Number.isSafeInteger(row.quantity) &&
      row.quantity >= 0
    ) {
      quantities[row.item as Item] = row.quantity;
    }
  }

  let nextSlipNumber = 1;
  const records = distributionRows
    .filter((row) => typeof row.cnic === "string" && typeof row.date === "string" && typeof row.slip === "string")
    .map((row) => {
      const slipNumber = Number(row.slip.replace(/^RD-/, ""));
      if (Number.isSafeInteger(slipNumber) && slipNumber >= nextSlipNumber) {
        nextSlipNumber = slipNumber + 1;
      }
      const amounts = { ...quantities };
      for (const item of ITEMS) {
        amounts[item] = Number.isSafeInteger(row.package?.[item]) ? Number(row.package[item]) : 0;
      }
      return { cnic: row.cnic, date: row.date, slip: row.slip, package: amounts };
    });

  return {
    version: 1,
    families: familyRows
      .filter((row) => row && isStatus(row.status) && AREAS.some((area) => area === row.area))
      .map((row) => ({ ...row, status: row.status as Status })),
    stock: quantities,
    distributions: records,
    nextSlipNumber,
  };
}

export async function registerFamilyOnServer(
  input: FamilyInput,
): Promise<Result<{ status: Status }>> {
  const session = await requireStaff();

  // Reuse the same pure business rules as the local preview.
  const checked = createRationDesk().registerFamily(input);
  if (!checked.ok) {
    return checked;
  }

  const supabase = await createClient();
  if (!supabase) {
    return fail("Secure sign-in is not configured.");
  }

  const { error } = await supabase.from("families").insert({
    name: input.name.trim(),
    cnic: input.cnic,
    phone: input.phone,
    area: input.area,
    members: input.members,
    income: input.income,
    status: checked.status,
    created_by: session.userId,
  });

  return error ? fail(friendlyDbError(error)) : checked;
}

export async function addStockOnServer(item: string, quantity: number): Promise<Result> {
  await requireStaff();
  const checked = createRationDesk().addStock(item, quantity);
  if (!checked.ok) return checked;
  const supabase = await createClient();
  if (!supabase) {
    return fail("Secure sign-in is not configured.");
  }

  const { error } = await supabase.rpc("add_stock", { p_item: item, p_quantity: quantity });
  return error ? fail(friendlyDbError(error)) : { ok: true };
}

export async function distributeOnServer(
  cnic: string,
  date: string,
): Promise<Result<{ slip: string; package: Record<Item, number> }>> {
  await requireStaff();
  if (!date || parseDeskDate(date)?.day !== date) {
    return fail("Enter a valid distribution date in YYYY-MM-DD format.");
  }

  const supabase = await createClient();
  if (!supabase) {
    return fail("Secure sign-in is not configured.");
  }

  const { data, error } = await supabase.rpc("distribute_ration", { p_cnic: cnic, p_date: date });
  if (error) {
    return fail(friendlyDbError(error));
  }

  const result = data as { slip?: unknown; package?: Record<string, unknown> } | null;
  if (typeof result?.slip !== "string") {
    return fail("The ration slip could not be created.");
  }

  const amounts = { flour: 0, rice: 0, sugar: 0, oil: 0, daal: 0 };
  for (const item of ITEMS) {
    amounts[item] = Number(result.package?.[item]) || 0;
  }
  return { ok: true, slip: result.slip, package: amounts };
}

export async function setReviewStatusOnServer(
  cnic: string,
  status: string,
): Promise<Result<{ status: Status }>> {
  const session = await requireStaff();
  if (!canDecideReview(session.role)) {
    return fail("Only a supervisor can record a final review status.");
  }
  if (status !== "eligible" && status !== "not_eligible") {
    return fail("Choose a valid final review status.");
  }

  const supabase = await createClient();
  if (!supabase) {
    return fail("Secure sign-in is not configured.");
  }

  const { error } = await supabase.rpc("set_review_status", { p_cnic: cnic, p_status: status });
  return error ? fail(friendlyDbError(error)) : { ok: true, status };
}

export async function getReportOnServer(month: string): Promise<MonthlyReport> {
  const snapshot = await loadDeskSnapshot();
  return createRationDesk(snapshot).getMonthlyReport(month);
}
