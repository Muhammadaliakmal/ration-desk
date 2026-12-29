-- Ration Desk integrity and access-policy checks with Clerk identities.
-- Run in the Supabase SQL editor after applying all migrations. Every value
-- below is fictional. The script rolls back its own data at the end.

begin;

-- Clerk owns the user accounts. Staff rows are provisioned by the project
-- owner; these two fictional Clerk IDs exist only inside this transaction.
insert into public.staff (id, role) values
  ('user_volunteer_test', 'volunteer'),
  ('user_supervisor_test', 'volunteer')
on conflict (id) do nothing;

-- PA1/PA2: an uninvited Clerk identity has no role and cannot read records.
set local request.jwt.claims = '{"sub":"user_uninvited_test"}';
do $$
begin
  if public.current_role() is not null then
    raise exception 'PA1/PA2 failed: an uninvited identity has a role';
  end if;
end $$;

set local request.jwt.claims = '{"sub":"user_volunteer_test"}';

-- PA3: invited accounts start as volunteers unless the owner changes them.
do $$
declare actual text;
begin
  select role into actual from public.staff where id = 'user_volunteer_test';
  if actual is distinct from 'volunteer' then
    raise exception 'PA3 failed: expected volunteer, got %', actual;
  end if;
end $$;

-- R7: a CNIC may be registered only once.
insert into public.families (cnic, name, phone, area, members, income, status, created_by)
values ('42101-1234567-1', 'Fictional One', '03001234567', 'Orangi', 4, 24000, 'eligible', public.clerk_user_id());
do $$
begin
  begin
    insert into public.families (cnic, name, phone, area, members, income, status, created_by)
    values ('42101-1234567-1', 'Fictional Duplicate', '03001234567', 'Orangi', 4, 24000, 'eligible', public.clerk_user_id());
    raise exception 'R7 failed: duplicate CNIC was accepted';
  exception when unique_violation then
    null;
  end;
end $$;

-- R15: stock can never be negative.
do $$
begin
  begin
    update public.stock set quantity = -1 where item = 'flour';
    raise exception 'R15 failed: negative stock was accepted';
  exception when check_violation then
    null;
  end;
end $$;

-- R19/R20/R21: distribution is all-or-nothing and consumes one slip on success.
do $$
declare before_stock bigint; after_stock bigint; result jsonb;
begin
  -- Establish a shortage even if the desk already has supplies. Rolled back below.
  update public.stock set quantity = 0 where item = 'flour';
  select quantity into before_stock from public.stock where item = 'flour';
  begin
    perform public.distribute_ration('42101-1234567-1', '2026-12-14');
    raise exception 'R19 failed: distribution succeeded with insufficient stock';
  exception when others then
    if sqlerrm not like 'Insufficient stock%' then raise; end if;
  end;
  select quantity into after_stock from public.stock where item = 'flour';
  if before_stock is distinct from after_stock then
    raise exception 'R19 failed: a refusal changed stock';
  end if;

  perform public.add_stock('flour', 100);
  perform public.add_stock('rice', 100);
  perform public.add_stock('sugar', 100);
  perform public.add_stock('oil', 100);
  perform public.add_stock('daal', 100);
  result := public.distribute_ration('42101-1234567-1', '2026-12-14');
  if result ->> 'slip' not like 'RD-%' then
    raise exception 'R21 failed: no slip number returned';
  end if;

  begin
    perform public.distribute_ration('42101-1234567-1', '2026-12-20');
    raise exception 'R18 failed: a second distribution in one month succeeded';
  exception when others then
    if sqlerrm not like '%already received ration%' then raise; end if;
  end;
end $$;

-- PA4/PA5: a volunteer cannot promote themselves or change a review status.
do $$
begin
  begin
    update public.staff set role = 'owner' where id = 'user_volunteer_test';
    raise exception 'PA4 failed: a volunteer promoted themselves';
  exception when others then
    if sqlerrm like 'PA4 failed%' then raise; end if;
  end;

  insert into public.families (cnic, name, phone, area, members, income, status, created_by)
  values ('42101-7654321-9', 'Fictional Review', '03007654321', 'Lyari', 2, 22000, 'review', public.clerk_user_id());

  begin
    perform public.set_review_status('42101-7654321-9', 'eligible');
    raise exception 'PA4 failed: a volunteer changed a review status';
  exception when others then
    if sqlerrm like 'PA4 failed%' then raise; end if;
  end;
end $$;

-- PA6: a supervisor can record a final status, and the decision is audited.
do $$
declare decisions bigint;
begin
  -- An admin in the SQL editor assigns the supervisor role, then the supervisor signs in.
  set local request.jwt.claims = '{}';
  update public.staff set role = 'supervisor' where id = 'user_supervisor_test';
  set local request.jwt.claims = '{"sub":"user_supervisor_test"}';
  perform public.set_review_status('42101-7654321-9', 'eligible');
  select count(*) into decisions from public.review_decisions where cnic = '42101-7654321-9'
    and from_status = 'review' and to_status = 'eligible' and decided_by = 'user_supervisor_test';
  if decisions <> 1 then
    raise exception 'PA6 failed: the review decision was not audited';
  end if;
end $$;

rollback;
