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
  create or replace function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
  $$;
`;

async function createDatabase() {
  const db = new PGlite();
  await db.exec(SHIMS);
  await db.exec(INITIAL);
  await db.exec(CLERK_MIGRATION);
  // Admin context: no authenticated identity while bootstrapping roles and data.
  await db.exec("set request.jwt.claim.sub = ''");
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
  await db.exec(`set request.jwt.claim.sub = '${VOLUNTEER}'`);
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

  it("PA4/PA5 blocks self-promotion; PA6 allows an audited supervisor decision", async () => {
    const db = await createDatabase();

    await expect(
      db.exec(`update public.staff set role = 'owner' where id = '${VOLUNTEER}'`),
    ).rejects.toThrow(/Only the project owner/i);

    await expect(
      db.query("select public.set_review_status('42101-2000002-2', 'eligible')"),
    ).rejects.toThrow(/Only a supervisor/i);

    await db.exec(`set request.jwt.claim.sub = '${SUPERVISOR}'`);
    await db.query("select public.set_review_status('42101-2000002-2', 'eligible')");

    const audits = await db.query<{ count: string }>("select count(*)::text as count from public.review_decisions");
    expect(Number(audits.rows[0]?.count)).toBe(1);
    await db.close();
  });
}, 60000);
