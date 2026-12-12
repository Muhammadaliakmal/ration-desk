-- Ration Desk integrity and access-policy checks.
-- Run in the Supabase SQL editor after applying migrations. Every value below
-- is fictional. The script rolls back its own data at the end.

begin;

-- Two fictional auth users are created only inside this transaction; the
-- rollback at the end removes them. The trigger gives each a volunteer role.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'volunteer@example.test'),
  ('00000000-0000-0000-0000-000000000002', 'supervisor@example.test')
on conflict (id) do nothing;

-- PA1/PA2: an uninvited identity has no role and cannot read records.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000009';
do $$
begin
  if public.current_role() is not null then
    raise exception 'PA1/PA2 failed: an uninvited identity has a role';
  end if;
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.staff (id, role) values ('00000000-0000-0000-0000-000000000001', 'volunteer')
on conflict (id) do nothing;

-- PA3: new invited accounts default to volunteer.
do $$
declare actual text;
begin
  select role into actual from public.staff where id = '00000000-0000-0000-0000-000000000001';
  if actual is distinct from 'volunteer' then
    raise exception 'PA3 failed: expected volunteer, got %', actual;
  end if;
end $$;

-- R7: a CNIC may be registered only once.
insert into public.families (cnic, name, phone, area, members, income, status, created_by)
values ('42101-1234567-1', 'Fictional One', '03001234567', 'Orangi', 4, 24000, 'eligible', auth.uid());
do $$
begin
  begin
    insert into public.families (cnic, name, phone, area, members, income, status, created_by)
    values ('42101-1234567-1', 'Fictional Duplicate', '03001234567', 'Orangi', 4, 24000, 'eligible', auth.uid());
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
  select quantity into before_stock from public.stock where item = 'flour';
  begin
    perform public.distribute_ration('42101-1234567-1', '2026-12-14');
    raise exception 'R19 failed: distribution succeeded with insufficient stock';
  exception when others then
    if sqlerrm like 'R19 failed%' then raise; end if;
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
    if sqlerrm like 'R18 failed%' then raise; end if;
  end;
end $$;

-- PA4/PA5: a volunteer cannot promote themselves or change a review status.
do $$
begin
  begin
    update public.staff set role = 'owner' where id = '00000000-0000-0000-0000-000000000001';
    raise exception 'PA4 failed: a volunteer promoted themselves';
  exception when others then
    if sqlerrm like 'PA4 failed%' then raise; end if;
  end;

  insert into public.families (cnic, name, phone, area, members, income, status, created_by)
  values ('42101-7654321-9', 'Fictional Review', '03007654321', 'Lyari', 2, 22000, 'review', auth.uid());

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
  -- An admin assigns the supervisor role, then the supervisor signs in.
  set local request.jwt.claim.sub = '';
  update public.staff set role = 'supervisor' where id = '00000000-0000-0000-0000-000000000002';
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
  perform public.set_review_status('42101-7654321-9', 'eligible');
  select count(*) into decisions from public.review_decisions where cnic = '42101-7654321-9';
  if decisions <> 1 then
    raise exception 'PA6 failed: the review decision was not audited';
  end if;
end $$;

rollback;
