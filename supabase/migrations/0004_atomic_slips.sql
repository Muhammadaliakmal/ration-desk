-- R18-R21. Unlike nextval(), a counter update rolls back with the package.
begin;
lock table public.distributions in share row exclusive mode;

create table public.slip_counter (
  singleton boolean primary key default true check (singleton),
  last_number bigint not null check (last_number >= 0)
);
alter table public.slip_counter enable row level security;
revoke all on public.slip_counter from public, authenticated;
revoke usage on sequence public.slip_number_seq from authenticated;

-- Continue from issued slips, ignoring unused sequence values from rollbacks.
insert into public.slip_counter (last_number)
select coalesce(max(substring(slip from 4)::bigint), 0)
from public.distributions where slip ~ '^RD-[0-9]+$';

create or replace function public.distribute_ration(p_cnic text, p_date date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  family_row public.families%rowtype;
  needed jsonb;
  short_item text;
  slip_number bigint;
  slip_no text;
  month_key text;
begin
  if public.current_role() is null then
    raise exception 'You are not invited to this desk';
  end if;

  select * into family_row from public.families where cnic = p_cnic for update;
  if not found then
    raise exception 'This CNIC is not registered';
  end if;
  if family_row.status = 'review' then
    raise exception 'This family is under review and cannot receive ration';
  end if;
  if family_row.status <> 'eligible' then
    raise exception 'This family is not eligible for ration';
  end if;

  if p_date is null or not isfinite(p_date) then
    raise exception 'Enter a valid distribution date';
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

  -- Lock in a consistent order before testing availability. A missing
  -- inventory row counts as zero, just as it does in the desk preview.
  perform 1 from public.stock order by item for update;
  select required.item into short_item
  from jsonb_each_text(needed) as required(item, amount)
  left join public.stock s on s.item = required.item
  where coalesce(s.quantity, 0) < required.amount::bigint
  order by required.item
  limit 1;
  if short_item is not null then
    raise exception 'Insufficient stock: not enough %', short_item;
  end if;

  update public.stock s
  set quantity = s.quantity - (needed ->> s.item)::bigint
  where s.item in ('flour', 'rice', 'sugar', 'oil', 'daal');

  update public.slip_counter set last_number = last_number + 1
  where singleton returning last_number into strict slip_number;
  slip_no := 'RD-' || lpad(slip_number::text, greatest(6, length(slip_number::text)), '0');

  insert into public.distributions (cnic, "date", slip, package, created_by)
  values (p_cnic, p_date, slip_no, needed, public.clerk_user_id());

  return jsonb_build_object('slip', slip_no, 'package', needed);
end;
$$;

commit;
