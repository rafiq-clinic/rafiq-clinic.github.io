-- v74: رقم الملف في النظام القديم + بيانات اختيارية عند الحجز
alter table public.patients add column if not exists legacy_no text;
create index if not exists patients_legacy_no_idx on public.patients (org_id, legacy_no) where legacy_no is not null;

create or replace function public.patient_set_extra(
  p_patient uuid default null, p_phone text default null, p_doctor uuid default null,
  p_legacy text default null, p_nid text default null, p_birth int default null, p_sex text default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_pid uuid; v_org uuid; v_cc text; v_lg text := nullif(btrim(left(coalesce(p_legacy, ''), 40)), '');
  v_nid text := nullif(regexp_replace(coalesce(p_nid, ''), '\s', '', 'g'), ''); v_note text := nullif(btrim(left(coalesce(p_note, ''), 2000)), '');
begin
  if p_patient is not null then
    select id, org_id into v_pid, v_org from patients where id = p_patient;
  elsif p_phone is not null and p_doctor is not null then
    select m.org_id into v_org from org_members m where m.user_id = p_doctor and m.active
      and (has_role(m.org_id, 'reception') or has_role(m.org_id, 'admin') or has_role(m.org_id, 'doctor')) limit 1;
    select country into v_cc from organizations where id = v_org;
    select id into v_pid from patients where org_id = v_org and phone = norm_phone_cc(p_phone, v_cc) order by created_at desc limit 1;
  end if;
  if v_pid is null then raise exception 'غير موجود'; end if;
  if not (has_role(v_org, 'reception') or has_role(v_org, 'admin') or is_my_patient(v_pid)) then raise exception 'غير مصرح'; end if;
  if p_sex is not null and p_sex not in ('m', 'f') then p_sex := null; end if;
  if p_birth is not null and (p_birth < 1900 or p_birth > extract(year from now())::int) then p_birth := null; end if;
  update patients set
    legacy_no = coalesce(v_lg, legacy_no),
    national_id = coalesce(v_nid, national_id),
    birth_year = coalesce(p_birth::smallint, birth_year),
    sex = coalesce(p_sex, sex)
  where id = v_pid;
  if v_note is not null then insert into patient_team_notes (org_id, patient_id, body) values (v_org, v_pid, v_note); end if;
  return v_pid;
end $$;
revoke all on function public.patient_set_extra(uuid, text, uuid, text, text, int, text, text) from public, anon;
grant execute on function public.patient_set_extra(uuid, text, uuid, text, text, int, text, text) to authenticated;
