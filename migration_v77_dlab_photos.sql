-- v77: (1) فني معمل الأسنان كعضو في الفريق + ملفات STL ومراحل الحالة (عضة، بروفة، تسليم...)
--      (2) تصوير المرضى: مجموعات صور قبل/أثناء/بعد، موافقة التصوير، الحالات المميزة لملف الأعمال
-- آمن لإعادة التشغيل.

-- ============ (1) معمل الأسنان ============
alter table public.org_members drop constraint if exists org_members_roles_check;
alter table public.org_members add constraint org_members_roles_check check (roles <@ array['admin','doctor','reception','lab','hr','nurse','radtech','dlab']::text[] and cardinality(roles) > 0);
alter table public.org_invites drop constraint if exists org_invites_role_check;
alter table public.org_invites add constraint org_invites_role_check check (role in ('doctor','reception','lab','hr','nurse','radtech','dlab'));

alter table public.lab_orders add column if not exists stages jsonb not null default '[]'::jsonb;
alter table public.lab_orders add column if not exists updated_at timestamptz not null default now();
alter table public.lab_orders drop constraint if exists lab_orders_stages_chk;
alter table public.lab_orders add constraint lab_orders_stages_chk check (jsonb_typeof(stages) = 'array' and jsonb_array_length(stages) <= 12);

-- من يرى طلب المعمل: الطبيب المعالج، المدير، الاستقبال، وفني معمل الأسنان في نفس الفرع
create or replace function public.lab_order_can(p_order uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from lab_orders o where o.id = p_order and (
    public.is_my_patient(o.patient_id) or public.has_role(o.org_id, 'admin') or public.has_role(o.org_id, 'reception') or public.has_role(o.org_id, 'dlab')));
$$;
create or replace function public.lab_order_doc(p_order uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from lab_orders o where o.id = p_order and (public.is_my_patient(o.patient_id) or public.has_role(o.org_id, 'admin')));
$$;
create or replace function public.lab_order_org(p_order uuid) returns uuid
language sql stable security definer set search_path = public as $$ select org_id from lab_orders where id = p_order; $$;
revoke all on function public.lab_order_can(uuid) from public, anon;
revoke all on function public.lab_order_doc(uuid) from public, anon;
revoke all on function public.lab_order_org(uuid) from public, anon;
grant execute on function public.lab_order_can(uuid) to authenticated;
grant execute on function public.lab_order_doc(uuid) to authenticated;
grant execute on function public.lab_order_org(uuid) to authenticated;

-- سياسات الطلب: الإنشاء والتعديل كما كانت، مع فحص الانتماء بدالة آمنة (درس v75)
drop policy if exists lab_ins on public.lab_orders;
create policy lab_ins on public.lab_orders for insert to authenticated
  with check (is_my_patient(patient_id) and doctor_id = (select auth.uid()) and patient_in_org(patient_id, org_id));
drop policy if exists lab_upd on public.lab_orders;
create policy lab_upd on public.lab_orders for update to authenticated
  using (can_see_patient(patient_id)) with check (patient_in_org(patient_id, org_id));
-- فني المعمل يقرأ طلبات فرعه (التعديل عنده عبر الدالة lab_stage_set فقط)
drop policy if exists lab_read_dlab on public.lab_orders;
create policy lab_read_dlab on public.lab_orders for select to authenticated using (has_role(org_id, 'dlab'));

create table if not exists public.lab_order_files (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null references public.lab_orders(id) on delete cascade,
  file_name text not null check (char_length(file_name) <= 300),
  storage_path text not null unique,
  mime text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  kind text not null default 'scan' check (kind in ('scan','photo','doc','other')),
  note text check (note is null or char_length(note) <= 500),
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists lab_order_files_order_idx on public.lab_order_files (order_id, created_at);
alter table public.lab_order_files enable row level security;
drop policy if exists lof_sel on public.lab_order_files;
drop policy if exists lof_ins on public.lab_order_files;
drop policy if exists lof_del on public.lab_order_files;
create policy lof_sel on public.lab_order_files for select to authenticated using (lab_order_can(order_id));
create policy lof_ins on public.lab_order_files for insert to authenticated
  with check (lab_order_can(order_id) and uploaded_by = (select auth.uid()) and org_id = lab_order_org(order_id));
create policy lof_del on public.lab_order_files for delete to authenticated
  using (uploaded_by = (select auth.uid()) or lab_order_doc(order_id));
grant select, insert, delete on public.lab_order_files to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('labfiles', 'labfiles', false, 209715200)
on conflict (id) do update set public = false, file_size_limit = 209715200;

-- المسار: <org>/<order>/<ملف>
create or replace function public.labfile_access(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_bucket = 'labfiles' and case
    when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.lab_order_can(split_part(p_name, '/', 2)::uuid)
    else false end;
$$;
create or replace function public.labfile_owner(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_bucket = 'labfiles' and case
    when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.lab_order_doc(split_part(p_name, '/', 2)::uuid)
    else false end;
$$;
revoke all on function public.labfile_access(text, text) from public, anon;
revoke all on function public.labfile_owner(text, text) from public, anon;
grant execute on function public.labfile_access(text, text) to authenticated;
grant execute on function public.labfile_owner(text, text) to authenticated;
drop policy if exists "labf read" on storage.objects;
drop policy if exists "labf insert" on storage.objects;
drop policy if exists "labf delete" on storage.objects;
create policy "labf read" on storage.objects for select to authenticated using (public.labfile_access(bucket_id, name));
create policy "labf insert" on storage.objects for insert to authenticated with check (public.labfile_access(bucket_id, name));
create policy "labf delete" on storage.objects for delete to authenticated
  using (public.labfile_access(bucket_id, name) and (owner_id = (select auth.uid())::text or public.labfile_owner(bucket_id, name)));

-- تحديث مرحلة: todo لم تبدأ · lab في المعمل · clinic وصلت العيادة/جاهزة للتجربة · done تمت مع المريض · redo إعادة
-- فني المعمل يضع lab أو clinic فقط. p_idx = -1 يعني الطلب كاملاً (إذا لم تُحدد مراحل).
create or replace function public.lab_stage_set(p_order uuid, p_idx int, p_status text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o lab_orders; st jsonb; n int; nm text; v_note text := nullif(btrim(left(coalesce(p_note, ''), 300)), ''); tech boolean; newst text;
begin
  select * into o from lab_orders where id = p_order for update;
  if o.id is null or not lab_order_can(p_order) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  tech := has_role(o.org_id, 'dlab') and not (is_my_patient(o.patient_id) or has_role(o.org_id, 'admin') or has_role(o.org_id, 'reception'));
  if p_status not in ('todo','lab','clinic','done','redo') then raise exception 'حالة غير معروفة'; end if;
  if tech and p_status not in ('lab','clinic') then raise exception 'فني المعمل يحدّث «في المعمل» و«أُرسلت للعيادة» فقط' using errcode = '42501'; end if;
  select m.display_name into nm from org_members m where m.org_id = o.org_id and m.user_id = auth.uid();
  st := o.stages; n := jsonb_array_length(st);
  if p_idx >= 0 then
    if p_idx >= n then raise exception 'مرحلة غير موجودة'; end if;
    st := jsonb_set(st, array[p_idx::text], (st -> p_idx) || jsonb_build_object('status', p_status, 'at', now(), 'by', nm, 'note', v_note));
    newst := case
      when not exists (select 1 from jsonb_array_elements(st) e where coalesce(e->>'status','todo') <> 'done') then 'fitted'
      when exists (select 1 from jsonb_array_elements(st) e where e->>'status' = 'redo') then 'remake'
      when exists (select 1 from jsonb_array_elements(st) e where e->>'status' = 'clinic') then 'received'
      else 'sent' end;
  else
    newst := case p_status when 'clinic' then 'received' when 'done' then 'fitted' when 'redo' then 'remake' else 'sent' end;
  end if;
  update lab_orders set stages = st, status = newst, updated_at = now(),
    received_at = case when newst in ('received','fitted') then coalesce(received_at, current_date) else received_at end,
    note = case when p_idx < 0 and v_note is not null then left(coalesce(note || ' · ', '') || v_note, 500) else note end
  where id = p_order;
  return jsonb_build_object('status', newst, 'stages', st);
end $$;
revoke all on function public.lab_stage_set(uuid, int, text, text) from public, anon;
grant execute on function public.lab_stage_set(uuid, int, text, text) to authenticated;

-- قائمة فني المعمل: بدون بيانات تواصل المريض (الاسم الأول ورقم الملف فقط) وبدون التكلفة
create or replace function public.dlab_orders(p_org uuid, p_open boolean default true)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_role(p_org, 'dlab') or has_role(p_org, 'admin')) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'due_at') nulls last, x->>'created_at') from (
    select jsonb_build_object('id', o.id, 'work', o.work, 'tooth', o.tooth, 'shade', o.shade, 'due_at', o.due_at, 'sent_at', o.sent_at,
      'status', o.status, 'note', o.note, 'stages', o.stages, 'created_at', o.created_at, 'lab_name', o.lab_name,
      'patient', split_part(btrim(p.full_name), ' ', 1), 'file_no', p.file_no,
      'doctor', (select m.display_name from org_members m where m.org_id = o.org_id and m.user_id = o.doctor_id),
      'files', (select count(*) from lab_order_files f where f.order_id = o.id)) x
    from lab_orders o join patients p on p.id = o.patient_id
    where o.org_id = p_org and (case when p_open then o.status <> 'fitted' else o.status = 'fitted' and o.updated_at > now() - interval '120 days' end)
    limit 300) q), '[]'::jsonb);
end $$;
revoke all on function public.dlab_orders(uuid, boolean) from public, anon;
grant execute on function public.dlab_orders(uuid, boolean) to authenticated;

-- ============ (2) تصوير المرضى ============
alter table public.consents add column if not exists scope text;
alter table public.consents drop constraint if exists consents_scope_chk;
alter table public.consents add constraint consents_scope_chk check (scope is null or scope in ('photo_clinical','photo_marketing'));

create or replace function public.photo_can(p_patient uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_my_patient(p_patient) or exists (select 1 from patients p where p.id = p_patient and public.has_role(p.org_id, 'admin'));
$$;
revoke all on function public.photo_can(uuid) from public, anon;
grant execute on function public.photo_can(uuid) to authenticated;

create table if not exists public.photo_sets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  category text check (category is null or char_length(category) <= 60),
  featured boolean not null default false,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists photo_sets_patient_idx on public.photo_sets (patient_id, created_at desc);
create index if not exists photo_sets_featured_idx on public.photo_sets (org_id, doctor_id) where featured;
create table if not exists public.clinical_photos (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  set_id uuid not null references public.photo_sets(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  stage text not null default 'before' check (stage in ('before','during','after')),
  storage_path text not null unique,
  file_name text check (file_name is null or char_length(file_name) <= 300),
  mime text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  taken_on date,
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists clinical_photos_set_idx on public.clinical_photos (set_id, stage, created_at);

alter table public.photo_sets enable row level security;
alter table public.clinical_photos enable row level security;
drop policy if exists ps_sel on public.photo_sets;
drop policy if exists ps_ins on public.photo_sets;
drop policy if exists ps_upd on public.photo_sets;
drop policy if exists ps_del on public.photo_sets;
create policy ps_sel on public.photo_sets for select to authenticated using (photo_can(patient_id));
create policy ps_ins on public.photo_sets for insert to authenticated
  with check (photo_can(patient_id) and doctor_id = (select auth.uid()) and patient_in_org(patient_id, org_id));
create policy ps_upd on public.photo_sets for update to authenticated using (photo_can(patient_id)) with check (patient_in_org(patient_id, org_id));
create policy ps_del on public.photo_sets for delete to authenticated using (photo_can(patient_id));
drop policy if exists cp_sel on public.clinical_photos;
drop policy if exists cp_ins on public.clinical_photos;
drop policy if exists cp_upd on public.clinical_photos;
drop policy if exists cp_del on public.clinical_photos;
create policy cp_sel on public.clinical_photos for select to authenticated using (photo_can(patient_id));
create policy cp_ins on public.clinical_photos for insert to authenticated
  with check (photo_can(patient_id) and uploaded_by = (select auth.uid()) and patient_in_org(patient_id, org_id)
    and exists (select 1 from photo_sets s where s.id = set_id and s.patient_id = clinical_photos.patient_id));
create policy cp_upd on public.clinical_photos for update to authenticated using (photo_can(patient_id)) with check (photo_can(patient_id));
create policy cp_del on public.clinical_photos for delete to authenticated using (photo_can(patient_id));
grant select, insert, update, delete on public.photo_sets, public.clinical_photos to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('clinphotos', 'clinphotos', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;
-- المسار: <org>/<patient>/<ملف>
create or replace function public.photo_access(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_bucket = 'clinphotos' and case
    when split_part(p_name, '/', 2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.photo_can(split_part(p_name, '/', 2)::uuid)
    else false end;
$$;
revoke all on function public.photo_access(text, text) from public, anon;
grant execute on function public.photo_access(text, text) to authenticated;
drop policy if exists "cph read" on storage.objects;
drop policy if exists "cph insert" on storage.objects;
drop policy if exists "cph delete" on storage.objects;
create policy "cph read" on storage.objects for select to authenticated using (public.photo_access(bucket_id, name));
create policy "cph insert" on storage.objects for insert to authenticated with check (public.photo_access(bucket_id, name));
create policy "cph delete" on storage.objects for delete to authenticated using (public.photo_access(bucket_id, name));

-- بيانات الطبيب لملف الأعمال (نبذة ومؤهلات)
alter table public.org_members add column if not exists bio text;
alter table public.org_members add column if not exists quals text;
alter table public.org_members drop constraint if exists org_members_bio_chk;
alter table public.org_members add constraint org_members_bio_chk check ((bio is null or char_length(bio) <= 1200) and (quals is null or char_length(quals) <= 1200));
create or replace function public.member_profile_save(p_org uuid, p_bio text, p_quals text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update org_members set bio = nullif(btrim(left(coalesce(p_bio, ''), 1200)), ''), quals = nullif(btrim(left(coalesce(p_quals, ''), 1200)), '')
  where org_id = p_org and user_id = auth.uid();
  if not found then raise exception 'غير مصرح' using errcode = '42501'; end if;
end $$;
revoke all on function public.member_profile_save(uuid, text, text) from public, anon;
grant execute on function public.member_profile_save(uuid, text, text) to authenticated;

-- الحالات المميزة لملف الأعمال: بدون أي بيانات تعريفية للمريض، ومع حالة موافقة النشر
create or replace function public.portfolio_cases(p_org uuid, p_doctor uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); adm boolean := has_role(p_org, 'admin');
begin
  if not (is_member(p_org) and (adm or has_role(p_org, 'doctor'))) then raise exception 'غير مصرح' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
    select jsonb_build_object('id', s.id, 'title', s.title, 'category', s.category, 'created_at', s.created_at, 'doctor_id', s.doctor_id,
      'doctor', (select m.display_name from org_members m where m.org_id = s.org_id and m.user_id = s.doctor_id),
      'consent', exists (select 1 from consents c where c.patient_id = s.patient_id and c.scope = 'photo_marketing' and c.signed_at is not null),
      'photos', coalesce((select jsonb_agg(jsonb_build_object('stage', cp.stage, 'path', cp.storage_path) order by cp.created_at) from clinical_photos cp where cp.set_id = s.id), '[]'::jsonb)) x
    from photo_sets s
    where s.org_id = p_org and s.featured
      and (case when adm then (p_doctor is null or s.doctor_id = p_doctor) else s.doctor_id = me end)
    limit 200) q), '[]'::jsonb);
end $$;
revoke all on function public.portfolio_cases(uuid, uuid) from public, anon;
grant execute on function public.portfolio_cases(uuid, uuid) to authenticated;
