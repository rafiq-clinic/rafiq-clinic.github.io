-- v53 — الأشعة والتصوير: جدول radiology_studies ومخزن radiology الخاص
-- يشمل: CBCT بصيغة DICOM، بانوراما، سيفالومتري، أشعة ذروية، تقارير PDF، صور.
-- الصلاحية: نفس قاعدة ملفات المريض (طبيب مرتبط بالمريض فقط).
-- تنبيه مهم: هذا المشروع لا يمنح صلاحيات الجداول الجديدة تلقائياً، فالـ GRANT صريح هنا.

create table if not exists public.radiology_studies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  kind text not null default 'cbct' check (kind in ('cbct','pano','ceph','periapical','report','photo','other')),
  label text check (label is null or char_length(label) <= 200),
  tooth text check (tooth is null or char_length(tooth) <= 40),
  note text check (note is null or char_length(note) <= 1000),
  taken_on date,
  file_name text not null check (char_length(file_name) <= 300),
  storage_path text not null unique,
  mime text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  is_dicom boolean not null default false,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists radiology_studies_patient_idx on public.radiology_studies (patient_id, created_at desc);
create index if not exists radiology_studies_org_idx on public.radiology_studies (org_id);
create index if not exists radiology_studies_uploader_idx on public.radiology_studies (uploaded_by);

alter table public.radiology_studies enable row level security;
drop policy if exists rs_doctor on public.radiology_studies;
create policy rs_doctor on public.radiology_studies for all to authenticated
  using (public.is_my_patient(patient_id))
  with check (
    public.is_my_patient(patient_id)
    and exists (select 1 from public.patients p where p.id = patient_id and p.org_id = radiology_studies.org_id)
  );

grant select, insert, update, delete on public.radiology_studies to authenticated, service_role;

-- مخزن خاص (غير عام). حد حجم الملف 600 ميجا. الحد العام للمشروع يُرفع من إعدادات Storage.
insert into storage.buckets (id, name, public, file_size_limit)
values ('radiology', 'radiology', false, 629145600)
on conflict (id) do update set public = false, file_size_limit = 629145600;

-- مسار الملف: <org>/<patient>/<ملف>. الوصول لمن تحق له رؤية المريض فقط.
-- CASE مع نمط UUID صارم حتى لا يُجرى التحويل على أسماء لا تطابق النمط (درس v46c).
create or replace function public.rad_access(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path to 'public' as $function$
  select p_bucket = 'radiology' and case
    when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.is_my_patient(split_part(p_name, '/', 2)::uuid)
    else false end;
$function$;
revoke all on function public.rad_access(text, text) from public, anon;
grant execute on function public.rad_access(text, text) to authenticated, service_role;

drop policy if exists "rad read" on storage.objects;
drop policy if exists "rad insert" on storage.objects;
drop policy if exists "rad update" on storage.objects;
drop policy if exists "rad delete" on storage.objects;
create policy "rad read" on storage.objects for select to authenticated using (public.rad_access(bucket_id, name));
create policy "rad insert" on storage.objects for insert to authenticated with check (public.rad_access(bucket_id, name));
create policy "rad update" on storage.objects for update to authenticated using (public.rad_access(bucket_id, name)) with check (public.rad_access(bucket_id, name));
create policy "rad delete" on storage.objects for delete to authenticated using (public.rad_access(bucket_id, name));

select jsonb_build_object(
  'table_privs', (select string_agg(grantee || ':' || privilege_type, ',' order by grantee, privilege_type) from information_schema.role_table_grants where table_schema = 'public' and table_name = 'radiology_studies' and grantee in ('authenticated','service_role')),
  'rls', (select relrowsecurity from pg_class where oid = 'public.radiology_studies'::regclass),
  'policies', (select string_agg(policyname, ',') from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'rad %'),
  'bucket', (select jsonb_build_object('public', public, 'limit', file_size_limit) from storage.buckets where id = 'radiology')
) as r;
