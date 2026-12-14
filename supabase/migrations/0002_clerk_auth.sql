-- Ration Desk: use Clerk user IDs instead of Supabase Auth UUIDs.
-- Apply after 0001_initial_schema.sql. All values used in checks are fictional.
--
-- Clerk validates sign-ins and issues a JWT template named "supabase" with the
-- Clerk user ID in `sub`. Supabase is configured as a third-party auth provider
-- for that JWT, so PostgREST exposes the ID as request.jwt.claim.sub. The
-- built-in auth.uid() is uuid-typed and cannot hold a Clerk ID, so the desk
-- reads the claim as text through public.clerk_user_id().

begin;

-- Drop dependants of the columns whose types change -------------------------
drop policy if exists staff_read_own_or_owner on public.staff;
drop policy if exists staff_owner_updates on public.staff;
drop policy if exists families_staff_read on public.families;
drop policy if exists families_staff_insert on public.families;
drop policy if exists stock_staff_read on public.stock;
drop policy if exists distributions_staff_read on public.distributions;
drop policy if exists review_decisions_supervisor_read on public.review_decisions;

drop trigger if exists staff_role_guard on public.staff;
drop function if exists public.staff_role_guard();
drop function if exists public.current_role();
drop function if exists public.is_staff();

-- Clerk provisions users, not Supabase Auth --------------------------------
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

alter table public.staff drop constraint if exists staff_id_fkey;
alter table public.staff alter column id type text using id::text;

alter table public.families drop constraint if exists families_created_by_fkey;
alter table public.families alter column created_by type text using created_by::text;

alter table public.distributions drop constraint if exists distributions_created_by_fkey;
alter table public.distributions alter column created_by type text using created_by::text;

alter table public.review_decisions drop constraint if exists review_decisions_decided_by_fkey;
alter table public.review_decisions alter column decided_by type text using decided_by::text;

-- Identity and role helpers -------------------------------------------------
create or replace function public.clerk_user_id()
returns text language sql stable set search_path = public as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '');
$$;

create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.staff where id = public.clerk_user_id();
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where id = public.clerk_user_id());
$$;

-- Users may never change their own role; only the owner changes another's.
-- A null Clerk ID is the SQL-editor admin bootstrapping the first owner.
create or replace function public.staff_role_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then
    if public.clerk_user_id() is not null
       and (new.id = public.clerk_user_id() or public.current_role() is distinct from 'owner') then
      raise exception 'Only the project owner can change another user''s role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists staff_role_guard on public.staff;
create trigger staff_role_guard
  before update on public.staff for each row execute function public.staff_role_guard();

-- Atomic operations ---------------------------------------------------------
create or replace function public.add_stock(p_item text, p_quantity bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare new_quantity bigint;
begin
  if public.current_role() is null then
    raise exception 'You are not invited to this desk';
  end if;
  if p_item not in ('flour', 'rice', 'sugar', 'oil', 'daal') then
    raise exception 'Choose a valid stock item';
  end if;
  if p_quantity is null or p_quantity <> floor(p_quantity) or p_quantity <= 0 then
    raise exception 'Stock quantity must be a positive whole number';
  end if;

  insert into public.stock (item, quantity) values (p_item, p_quantity)
  on conflict (item) do update set quantity = public.stock.quantity + excluded.quantity
  returning quantity into new_quantity;

  return jsonb_build_object('item', p_item, 'quantity', new_quantity);
end;
$$;

create or replace function public.distribute_ration(p_cnic text, p_date date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  family_row public.families%rowtype;
  needed jsonb;
  short_item text;
  slip_no text;
  month_key text;
begin
  if public.current_role() is null then
    raise exception 'You are not invited to this desk';
  end if;

  select * into family_row from public.families where cnic = p_cnic;
  if not found then
    raise exception 'This CNIC is not registered';
  end if;
  if family_row.status = 'review' then
    raise exception 'This family is under review and cannot receive ration';
  end if;
  if family_row.status <> 'eligible' then
    raise exception 'This family is not eligible for ration';
  end if;

  month_key := to_char(p_date, 'YYYY-MM');
  if exists (select 1 from public.distributions where cnic = p_cnic and month = month_key) then
    raise exception 'This family has already received ration this month';
  end if;

  if family_row.members <= 4 then
    needed := '{"flour":10,"rice":5,"sugar":2,"oil":2,"daal":2}'::jsonb;
  else
    needed := '{"flour":20,"rice":10,"sugar":4,"oil":4,"daal":4}'::jsonb;
  end if;

  select item into short_item
  from public.stock s
  where s.quantity < (needed ->> s.item)::bigint
  limit 1;
  if short_item is not null then
    raise exception 'Insufficient stock: not enough %', short_item;
  end if;

  update public.stock s
  set quantity = s.quantity - (needed ->> s.item)::bigint
  where s.item in ('flour', 'rice', 'sugar', 'oil', 'daal');

  slip_no := 'RD-' || lpad(nextval('public.slip_number_seq')::text, 6, '0');
  insert into public.distributions (cnic, "date", slip, package, created_by)
  values (p_cnic, p_date, slip_no, needed, public.clerk_user_id());

  return jsonb_build_object('slip', slip_no, 'package', needed);
end;
$$;

create or replace function public.set_review_status(p_cnic text, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare previous_status text;
begin
  if public.current_role() not in ('supervisor', 'owner') then
    raise exception 'Only a supervisor can record a final review status';
  end if;
  if p_status not in ('eligible', 'not_eligible') then
    raise exception 'Invalid final review status';
  end if;

  update public.families set status = p_status
  where cnic = p_cnic and status = 'review'
  returning status into previous_status;
  if previous_status is null then
    raise exception 'No family in review has this CNIC';
  end if;

  insert into public.review_decisions (cnic, from_status, to_status, decided_by)
  values (p_cnic, previous_status, p_status, public.clerk_user_id());

  return jsonb_build_object('cnic', p_cnic, 'status', p_status);
end;
$$;

revoke all on function public.add_stock(text, bigint) from public;
revoke all on function public.distribute_ration(text, date) from public;
revoke all on function public.set_review_status(text, text) from public;
grant execute on function public.add_stock(text, bigint) to authenticated;
grant execute on function public.distribute_ration(text, date) to authenticated;
grant execute on function public.set_review_status(text, text) to authenticated;

-- Row-level security --------------------------------------------------------
drop policy if exists staff_read_own_or_owner on public.staff;
create policy staff_read_own_or_owner on public.staff for select to authenticated
  using (id = public.clerk_user_id() or public.current_role() = 'owner');

drop policy if exists staff_owner_updates on public.staff;
create policy staff_owner_updates on public.staff for update to authenticated
  using (public.current_role() = 'owner') with check (public.current_role() = 'owner');

drop policy if exists families_staff_read on public.families;
create policy families_staff_read on public.families for select to authenticated
  using (public.is_staff());

drop policy if exists families_staff_insert on public.families;
create policy families_staff_insert on public.families for insert to authenticated
  with check (public.current_role() in ('volunteer', 'supervisor', 'owner'));

drop policy if exists stock_staff_read on public.stock;
create policy stock_staff_read on public.stock for select to authenticated
  using (public.is_staff());

drop policy if exists distributions_staff_read on public.distributions;
create policy distributions_staff_read on public.distributions for select to authenticated
  using (public.is_staff());

drop policy if exists review_decisions_supervisor_read on public.review_decisions;
create policy review_decisions_supervisor_read on public.review_decisions for select to authenticated
  using (public.current_role() in ('supervisor', 'owner'));

commit;
