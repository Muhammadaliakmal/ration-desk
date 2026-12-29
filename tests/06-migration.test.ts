import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

function readSql(file: string) {
  return readFileSync(path.resolve(__dirname, `../supabase/${file}`), "utf8");
}

const INITIAL = readSql("migrations/0001_initial_schema.sql").replace(
  /create extension if not exists pgcrypto;/g,
  "",
);
const CLERK_MIGRATION = readSql("migrations/0002_clerk_auth.sql");
const STAFF_REVIEWS = readSql("migrations/0003_staff_reviews.sql");
const ATOMIC_SLIPS = readSql("migrations/0004_atomic_slips.sql");
const ACCESS_CHECKS = readSql("tests/access_checks.sql");

const VOLUNTEER = "user_volunteer";
const SUPERVISOR = "user_supervisor";
const OWNER = "user_owner";

const SHIMS = `
  create schema if not exists auth;
  do $$
  begin
    if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  end $$;
  create table if not exists auth.users (id uuid primary key, email text);
  create or replace function auth.jwt() returns jsonb language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  $$;
  grant usage on schema auth to authenticated;
  create or replace function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
  $$;
`;

async function createDatabase() {
  const db = new PGlite();
  await db.exec(SHIMS);
  await db.exec(INITIAL);
  await db.exec(CLERK_MIGRATION);
  await db.exec(STAFF_REVIEWS);
  await db.exec(ATOMIC_SLIPS);
  // Admin context: no authenticated identity while bootstrapping roles and data.
  await db.exec("set request.jwt.claims = '{}'");
  await db.exec(`
    insert into public.staff (id, role) values
      ('${VOLUNTEER}', 'volunteer'),
      ('${SUPERVISOR}', 'supervisor'),
      ('${OWNER}', 'owner');
    insert into public.families (cnic, name, phone, area, members, income, status, created_by)
    values
      ('42101-1000001-1', 'Fictional One', '03001111111', 'Orangi', 4, 18000, 'eligible', '${VOLUNTEER}'),
      ('42101-2000002-2', 'Fictional Review', '03002222222', 'Lyari', 2, 22000, 'review', '${VOLUNTEER}');
  `);
  await db.exec(`set request.jwt.claims = '{"sub":"${VOLUNTEER}"}'`);
  return db;
}

describe("Supabase migration SQL with Clerk identities", () => {
  it("applies cleanly and enables RLS on every desk table", async () => {
    const db = await createDatabase();
    const { rows } = await db.query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public'",
    );
    const names = rows.map((row) => row.table_name);

    expect(names).toEqual(expect.arrayContaining(["families", "stock", "distributions", "staff", "review_decisions"]));

    const policies = await db.query<{ count: string }>("select count(*)::text as count from pg_policies where schemaname = 'public'");
    expect(Number(policies.rows[0]?.count)).toBeGreaterThan(0);
    await db.close();
  });

  it("keys staff rows by Clerk ID and resolves roles from the JWT subject", async () => {
    const db = await createDatabase();

    const { rows } = await db.query<{ id: string; role: string }>("select id, role from public.staff order by role");
    expect(rows.map((row) => row.id)).toEqual(expect.arrayContaining([VOLUNTEER, SUPERVISOR, OWNER]));

    const role = await db.query<{ role: string }>("select public.current_role() as role");
    expect(role.rows[0]?.role).toBe("volunteer");
    await db.close();
  });

  it("runs the documented access-policy checks cleanly", async () => {
    const db = new PGlite();
    await db.exec(SHIMS);
    await db.exec(INITIAL);
    await db.exec(CLERK_MIGRATION);
    await db.exec(STAFF_REVIEWS);
    await db.exec(ATOMIC_SLIPS);
    await db.exec(ACCESS_CHECKS);
    await db.close();
  });

  it("enforces unique CNICs and non-negative stock", async () => {
    const db = await createDatabase();

    await expect(
      db.exec(`
        insert into public.families (cnic, name, phone, area, members, income, status)
        values ('42101-1000001-1', 'Duplicate', '03003333333', 'Malir', 2, 10000, 'eligible');
      `),
    ).rejects.toThrow(/duplicate key|unique/i);

    await expect(db.exec("update public.stock set quantity = -1 where item = 'flour'")).rejects.toThrow(/check constraint|violates/i);
    await db.close();
  });

  it("adds stock and distributes atomically with sequential slips", async () => {
    const db = await createDatabase();

    await db.exec(`
      select public.add_stock('flour', 100);
      select public.add_stock('rice', 100);
      select public.add_stock('sugar', 100);
      select public.add_stock('oil', 100);
      select public.add_stock('daal', 100);
    `);

    const first = await db.query<{ result: { slip: string } }>(
      "select public.distribute_ration('42101-1000001-1', '2026-12-04') as result",
    );
    expect(first.rows[0]?.result.slip).toBe("RD-000001");

    const flour = await db.query<{ quantity: number }>("select quantity from public.stock where item = 'flour'");
    expect(flour.rows[0]?.quantity).toBe(90);

    await expect(
      db.query("select public.distribute_ration('42101-1000001-1', '2026-12-18')"),
    ).rejects.toThrow(/already received ration/i);
    await db.close();
  });

  it("R19 refuses a package if a required stock row is missing", async () => {
    const db = await createDatabase();
    try {
      await db.exec("update public.stock set quantity = 100; delete from public.stock where item = 'oil'");
      await expect(db.query("select public.distribute_ration('42101-1000001-1', '2026-12-04')"))
        .rejects.toThrow(/Insufficient stock.*oil/i);
      expect((await db.query("select quantity from public.stock where item = 'flour'")).rows)
        .toEqual([{ quantity: 100 }]);
      expect((await db.query("select slip from public.distributions")).rows).toHaveLength(0);
    } finally {
      await db.close();
    }
  });

  it("R21-c reuses the next slip after a rolled-back distribution", async () => {
    const db = await createDatabase();
    try {
      await db.exec("update public.stock set quantity = 100");
      const issue = "select public.distribute_ration('42101-1000001-1', '2026-12-04') ->> 'slip' as slip";
      await db.exec(`begin; ${issue}; rollback;`);
      expect((await db.query(issue)).rows).toEqual([{ slip: "RD-000001" }]);
    } finally {
      await db.close();
    }
  });

  it("refuses a package when one item is short and changes nothing", async () => {
    const db = await createDatabase();
    await db.exec(`
      select public.add_stock('flour', 100);
      select public.add_stock('rice', 100);
      select public.add_stock('sugar', 100);
      select public.add_stock('oil', 100);
    `);

    await expect(
      db.query("select public.distribute_ration('42101-1000001-1', '2026-12-04')"),
    ).rejects.toThrow(/insufficient stock/i);

    const flour = await db.query<{ quantity: number }>("select quantity from public.stock where item = 'flour'");
    expect(flour.rows[0]?.quantity).toBe(100);
    await db.close();
  });

  it("PA3 resolves the staff role from the Clerk subject in the JSON claims", async () => {
    const db = await createDatabase();
    try {
      await db.exec(`set request.jwt.claim.sub = '';
        set request.jwt.claims = '{"sub":"${SUPERVISOR}","role":"authenticated"}';
        set role authenticated;`);
      const { rows } = await db.query("select public.current_role() as role");
      expect(rows).toEqual([{ role: "supervisor" }]);
    } finally {
      await db.close();
    }
  });

  it("PA2/PA4 refuses a decision without an invited staff role and preserves review", async () => {
    const db = await createDatabase();
    try {
      await db.exec(`set request.jwt.claims = '{"sub":"user_uninvited"}'; set role authenticated;`);
      await expect(db.query("select public.set_review_status('42101-2000002-2', 'eligible')"))
        .rejects.toThrow(/Only a supervisor/i);
      await db.exec("reset role");
      const { rows } = await db.query("select status from public.families where cnic = '42101-2000002-2'");
      expect(rows).toEqual([{ status: "review" }]);
      expect((await db.query("select * from public.review_decisions")).rows).toHaveLength(0);
    } finally {
      await db.close();
    }
  });

  it("R8/PA4 enforces the initial status and registrar for authenticated inserts", async () => {
    const db = await createDatabase();
    try {
      await db.exec("grant insert on public.families to authenticated; set role authenticated;");
      const register = (status: string, actor: string) => db.query(
        `insert into public.families (cnic, name, phone, area, members, income, status, created_by)
         values ('42101-3000003-3', 'Test Boundary', '03000000003', 'Malir', 2, 16001, $1, $2)`,
        [status, actor],
      );
      await expect(register("eligible", VOLUNTEER)).rejects.toThrow(/row-level security/i);
      await expect(register("review", SUPERVISOR)).rejects.toThrow(/row-level security/i);
      await register("review", VOLUNTEER);
    } finally {
      await db.close();
    }
  });

  it("PA4/PA5 blocks self-promotion; PA6 allows an audited supervisor decision", async () => {
    const db = await createDatabase();

    await expect(
      db.exec(`update public.staff set role = 'owner' where id = '${VOLUNTEER}'`),
    ).rejects.toThrow(/Only the project owner/i);

    await expect(
      db.query("select public.set_review_status('42101-2000002-2', 'eligible')"),
    ).rejects.toThrow(/Only a supervisor/i);

    await db.exec(`set request.jwt.claims = '{"sub":"${SUPERVISOR}"}'`);
    await db.query("select public.set_review_status('42101-2000002-2', 'eligible')");

    const audits = await db.query<{ count: string }>("select count(*)::text as count from public.review_decisions");
    expect(Number(audits.rows[0]?.count)).toBe(1);
    const history = await db.query("select from_status, to_status, decided_by from public.review_decisions");
    expect(history.rows).toEqual([{ from_status: "review", to_status: "eligible", decided_by: SUPERVISOR }]);
    await db.close();
  });
}, 60000);
