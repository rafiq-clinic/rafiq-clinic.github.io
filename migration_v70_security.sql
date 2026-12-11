create or replace function public.enforce_org_lock() returns trigger
language plpgsql set search_path to 'public' as $$
declare sys boolean := is_platform_admin() or current_user in ('postgres', 'service_role', 'supabase_admin');
begin
  if new.kind <> old.kind and not is_platform_admin() then raise exception 'نوع الحساب مثبّت ولا يتغير إلا عن طريق الدعم'; end if;
  if new.owner_id <> old.owner_id and not is_platform_admin() then raise exception 'لا يمكن نقل ملكية الحساب إلا عن طريق الدعم'; end if;
  if (new.plan is distinct from old.plan or new.trial_ends_at is distinct from old.trial_ends_at or new.locked_at is distinct from old.locked_at or new.booking_slug is distinct from old.booking_slug) and not sys then
    raise exception 'الاشتراك يُدار من نظام الدفع فقط'; end if;
  if (new.id is distinct from old.id or new.created_at is distinct from old.created_at or new.company_id is distinct from old.company_id
      or new.referral_code is distinct from old.referral_code or new.referred_by is distinct from old.referred_by) and not sys then
    raise exception 'not_allowed' using errcode = '42501'; end if;
  return new;
end $$;

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke execute on function public.org_mod(uuid, text) from public, anon;
revoke execute on function public.hr_annual_used(uuid, integer) from public, anon, authenticated;
revoke execute on function public.acc_payroll_parts(uuid, date, boolean, text, numeric, numeric, numeric) from public, anon, authenticated;
select 'v70 ok';
