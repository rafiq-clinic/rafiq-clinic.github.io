-- v75: فحص انتماء المريض للمنشأة بدالة آمنة، لأن التمريض وفني الأشعة لا يقرؤون جدول المرضى مباشرة
create or replace function public.patient_in_org(p_patient uuid, p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from patients where id = p_patient and org_id = p_org);
$$;
revoke all on function public.patient_in_org(uuid, uuid) from public, anon;
grant execute on function public.patient_in_org(uuid, uuid) to authenticated;

drop policy if exists rs_ins on public.radiology_studies;
create policy rs_ins on public.radiology_studies for insert to authenticated
  with check (rad_can(patient_id) and uploaded_by = (select auth.uid()) and patient_in_org(patient_id, org_id));

drop policy if exists pv_ins on public.patient_vitals;
create policy pv_ins on public.patient_vitals for insert to authenticated
  with check ((is_my_patient(patient_id) or has_role(org_id, 'nurse')) and recorded_by = (select auth.uid()) and patient_in_org(patient_id, org_id));

drop policy if exists ptn_ins on public.patient_team_notes;
create policy ptn_ins on public.patient_team_notes for insert to authenticated
  with check (is_member(org_id) and author_id = (select auth.uid()) and patient_in_org(patient_id, org_id));
