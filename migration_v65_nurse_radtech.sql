-- v65: دوران جديدان بدعوة رابط: «تمريض» و«فني أشعة»
-- التمريض: رفع الأشعة لأي مريض في الفرع + المخزون (المخزون متاح أصلًا لكل أعضاء الفرع)
-- فني الأشعة: رفع الأشعة لأي مريض في الفرع فقط
-- لا يرون الملف الطبي ولا الملاحظات ولا الحسابات. آمن لإعادة التشغيل.

alter table public.org_members drop constraint if exists org_members_roles_check;
alter table public.org_members add constraint org_members_roles_check check (roles <@ array['admin','doctor','reception','lab','hr','nurse','radtech']::text[] and cardinality(roles) > 0);
alter table public.org_invites drop constraint if exists org_invites_role_check;
alter table public.org_invites add constraint org_invites_role_check check (role in ('doctor','reception','lab','hr','nurse','radtech'));

-- من يستطيع رؤية أشعة مريض ورفعها: طبيبه، أو التمريض/فني الأشعة في فرع المريض
create or replace function public.rad_can(p_patient uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.is_my_patient(p_patient) or exists (
    select 1 from patients p where p.id = p_patient
      and (public.has_role(p.org_id, 'nurse') or public.has_role(p.org_id, 'radtech')));
$$;
revoke all on function public.rad_can(uuid) from public, anon;
grant execute on function public.rad_can(uuid) to authenticated, service_role;

drop policy if exists rs_doctor on public.radiology_studies;
drop policy if exists rs_sel on public.radiology_studies;
drop policy if exists rs_ins on public.radiology_studies;
drop policy if exists rs_upd on public.radiology_studies;
drop policy if exists rs_del on public.radiology_studies;
create policy rs_sel on public.radiology_studies for select to authenticated using (public.rad_can(patient_id));
create policy rs_ins on public.radiology_studies for insert to authenticated
  with check (public.rad_can(patient_id) and uploaded_by = (select auth.uid())
    and exists (select 1 from patients p where p.id = radiology_studies.patient_id and p.org_id = radiology_studies.org_id));
-- التعديل والحذف: الطبيب المعالج، أو من رفع الفحص نفسه
create policy rs_upd on public.radiology_studies for update to authenticated
  using (public.is_my_patient(patient_id) or uploaded_by = (select auth.uid()))
  with check (public.rad_can(patient_id));
create policy rs_del on public.radiology_studies for delete to authenticated
  using (public.is_my_patient(patient_id) or uploaded_by = (select auth.uid()));

-- التخزين: القراءة والرفع لمن يحق له، والحذف للطبيب أو صاحب الملف
create or replace function public.rad_access(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path to 'public' as $function$
  select p_bucket = 'radiology' and case
    when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.rad_can(split_part(p_name, '/', 2)::uuid)
    else false end;
$function$;
create or replace function public.rad_access_doc(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path to 'public' as $function$
  select p_bucket = 'radiology' and case
    when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_my_patient(split_part(p_name, '/', 2)::uuid)
    else false end;
$function$;
revoke all on function public.rad_access_doc(text, text) from public, anon;
grant execute on function public.rad_access_doc(text, text) to authenticated, service_role;
drop policy if exists "rad update" on storage.objects;
drop policy if exists "rad delete" on storage.objects;
create policy "rad update" on storage.objects for update to authenticated
  using (public.rad_access_doc(bucket_id, name) or (bucket_id = 'radiology' and owner_id = (select auth.uid())::text))
  with check (public.rad_access(bucket_id, name));
create policy "rad delete" on storage.objects for delete to authenticated
  using (public.rad_access_doc(bucket_id, name) or (bucket_id = 'radiology' and owner_id = (select auth.uid())::text));

-- البحث عن مريض لرفع الأشعة (الاسم ورقم الملف وآخر 4 أرقام من الجوال فقط)
create or replace function public.staff_find_patients(p_org uuid, p_q text)
returns table (id uuid, full_name text, file_no bigint, phone_tail text, birth_year int)
language plpgsql stable security definer set search_path to 'public' as $$
declare q text := btrim(coalesce(p_q, '')); d text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g');
begin
  if not (public.has_role(p_org, 'nurse') or public.has_role(p_org, 'radtech')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if length(q) < 2 and not (q ~ '^\d+$') then return; end if;
  return query
    select p.id, p.full_name, p.file_no, right(coalesce(p.phone, ''), 4), p.birth_year::int
    from patients p
    where p.org_id = p_org and (
      (q ~ '^\d{1,6}$' and p.file_no = q::bigint)
      or (length(d) >= 7 and p.phone like '%' || ltrim(d, '0'))
      or (length(q) >= 2 and q !~ '^\d+$' and p.full_name ilike '%' || q || '%'))
    order by p.created_at desc limit 20;
end $$;
revoke all on function public.staff_find_patients(uuid, text) from public, anon;
grant execute on function public.staff_find_patients(uuid, text) to authenticated;

select 'ok' as v65;
