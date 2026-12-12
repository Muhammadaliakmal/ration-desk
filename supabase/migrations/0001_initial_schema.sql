-- Ration Desk: initial schema, row-level security and atomic desk operations.
-- Apply this in the Supabase SQL editor (or with the Supabase CLI).
-- All example data in tests is fictional. Never load real family details here.

create extension if not exists pgcrypto;

-- Staff roles ---------------------------------------------------------------
create table if not exists public.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'volunteer' check (role in ('volunteer', 'supervisor', 'owner')),
  created_at timestamptz not null default now()
);

create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.staff where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where id = auth.uid());
$$;

-- Only invited accounts exist in auth.users; each new account is a volunteer.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.staff (id, role) values (new.id, 'volunteer')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- Users may never change their own role; only the owner changes other roles.
create or replace function public.staff_role_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then
    -- A null auth.uid() means an admin in the SQL editor bootstrapping the first owner.
    if auth.uid() is not null
       and (new.id = auth.uid() or public.current_role() is distinct from 'owner') then
      raise exception 'Only the project owner can change another user''s role';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists staff_role_guard on public.staff;
create trigger staff_role_guard
  before update on public.staff for each row execute function public.staff_role_guard();

-- Families ------------------------------------------------------------------
create table if not exists public.families (
  id bigint generated always as identity primary key,
  cnic text not null unique check (cnic ~ '^[0-9]{5}-[0-9]{7}-[0-9]$'),
  name text not null check (length(trim(name)) > 0),
  phone text not null check (phone ~ '^03[0-9]{9}$'),
  area text not null check (area in ('Naya Nazimabad', 'Orangi', 'Korangi', 'Lyari', 'Malir')),
  members integer not null check (members between 1 and 20),
  income bigint not null check (income >= 0),
  status text not null check (status in ('eligible', 'review', 'not_eligible')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Stock ---------------------------------------------------------------------
create table if not exists public.stock (
  item text primary key check (item in ('flour', 'rice', 'sugar', 'oil', 'daal')),
  quantity bigint not null default 0 check (quantity >= 0)
);

insert into public.stock (item, quantity)
select item, 0 from unnest(array['flour', 'rice', 'sugar', 'oil', 'daal']) as item
on conflict (item) do nothing;

-- Distributions -------------------------------------------------------------
create sequence if not exists public.slip_number_seq start 1;

create table if not exists public.distributions (
  id bigint generated always as identity primary key,
  cnic text not null references public.families(cnic),
  -- `date` is the Karachi-local calendar date recorded by the volunteer.
  "date" date not null,
  month text generated always as (
    extract(year from "date")::text || '-' || lpad(extract(month from "date")::text, 2, '0')
  ) stored,
  slip text not null unique,
  package jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (cnic, month)
);

create table if not exists public.review_decisions (
  id bigint generated always as identity primary key,
  cnic text not null references public.families(cnic),
  from_status text not null,
  to_status text not null,
  decided_by uuid not null references auth.users(id),
  decided_at timestamptz not null default now()
);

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

  -- Check every item before changing anything: one transaction, all-or-nothing.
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
  values (p_cnic, p_date, slip_no, needed, auth.uid());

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
  values (p_cnic, previous_status, p_status, auth.uid());

  return jsonb_build_object('cnic', p_cnic, 'status', p_status);
end;
$$;

revoke all on function public.add_stock(text, bigint) from public;
revoke all on function public.distribute_ration(text, date) from public;
revoke all on function public.set_review_status(text, text) from public;
grant execute on function public.add_stock(text, bigint) to authenticated;
grant execute on function public.distribute_ration(text, date) to authenticated;
grant execute on function public.set_review_status(text, text) to authenticated;
grant usage on sequence public.slip_number_seq to authenticated;

-- Row-level security --------------------------------------------------------
alter table public.staff enable row level security;
alter table public.families enable row level security;
alter table public.stock enable row level security;
alter table public.distributions enable row level security;
alter table public.review_decisions enable row level security;

drop policy if exists staff_read_own_or_owner on public.staff;
create policy staff_read_own_or_owner on public.staff for select to authenticated
  using (id = auth.uid() or public.current_role() = 'owner');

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
