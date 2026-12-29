-- PA1-PA6 and R8/R16. Apply after 0002_clerk_auth.sql.
begin;

create or replace function public.clerk_user_id()
returns text language sql stable set search_path = public as $$
  select nullif(auth.jwt() ->> 'sub', '');
$$;

-- Staff must register as themselves with the same rounded per-person
-- eligibility used by the desk. Final review decisions use the RPC below.
alter policy families_staff_insert on public.families
  with check (
    public.is_staff() and created_by = public.clerk_user_id()
    and status = case
      when round(income::numeric / nullif(members, 0)) <= 8000 then 'eligible'
      when round(income::numeric / nullif(members, 0)) <= 12000 then 'review'
      else 'not_eligible'
    end
  );

create or replace function public.set_review_status(p_cnic text, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.current_role(), '') not in ('supervisor', 'owner') then
    raise exception 'Only a supervisor can record a final review status';
  end if;
  if p_status is null or p_status not in ('eligible', 'not_eligible') then
    raise exception 'Invalid final review status';
  end if;

  update public.families set status = p_status
  where cnic = p_cnic and status = 'review';
  if not found then
    raise exception 'No family in review has this CNIC';
  end if;

  insert into public.review_decisions (cnic, from_status, to_status, decided_by)
  values (p_cnic, 'review', p_status, public.clerk_user_id());

  return jsonb_build_object('cnic', p_cnic, 'status', p_status);
end;
$$;

commit;
