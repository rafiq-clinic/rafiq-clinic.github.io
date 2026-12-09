-- =====================================================================
-- v46 — تقوية الأمان والأداء + ربط المريض بطبيبه + استبيان بلا موعد + حد الذكاء الاصطناعي + شعار العيادة
-- آمن لإعادة التشغيل (كل خطوة if not exists / create or replace).
-- =====================================================================

-- ---------------------------------------------------------------------
-- ١) المريض المضاف يدوياً يرتبط بمن أضافه، وطبيب العيادة الفردية طبيب كل مرضاها
--    (يصلح فشل حفظ الإقرار/الملاحظة لمريض بلا موعد)
-- ---------------------------------------------------------------------
alter table public.patients add column if not exists added_by uuid default auth.uid() references auth.users(id) on delete set null;
create index if not exists patients_added_by_idx on public.patients(added_by) where added_by is not null;

create or replace function public.is_my_patient(p_patient uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (
    select 1 from patients p
    where p.id = p_patient and has_role(p.org_id, 'doctor') and (
      p.added_by = auth.uid()
      or exists (select 1 from organizations o where o.id = p.org_id and o.kind = 'clinic')
      or exists (select 1 from appointments a where a.patient_id = p.id and a.doctor_id = auth.uid())
      or exists (select 1 from visit_notes v where v.patient_id = p.id and v.doctor_id = auth.uid())
      or exists (select 1 from cases c where c.patient_id = p.id and c.doctor_id = auth.uid())
    ));
$function$;

-- ---------------------------------------------------------------------
-- ٢) الاستبيان الصحي برابط المريض نفسه (بلا موعد)
-- ---------------------------------------------------------------------
alter table public.patients add column if not exists intake_token uuid not null default gen_random_uuid();
create unique index if not exists patients_intake_token_key on public.patients(intake_token);

create or replace function public.public_intake_info_p(p_token uuid, p_dep uuid default null) returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object(
    'org', o.name,
    'patient_first_name', split_part(p.full_name, ' ', 1),
    'starts_at', null,
    'doctor', null,
    'specialty', coalesce((select d.specialty from departments d where d.id = p_dep and d.org_id = o.id),
                          (select d.specialty from departments d where d.org_id = o.id order by d.created_at limit 1)),
    'first_visit', not exists (select 1 from intake_responses i where i.patient_id = p.id),
    'already_done', exists (select 1 from intake_responses i where i.patient_id = p.id and i.appointment_id is null and i.created_at > now() - interval '12 hours'),
    'open', o.plan <> 'suspended' and p.blocked_at is null)
  from patients p join organizations o on o.id = p.org_id
  where p.intake_token = p_token;
$function$;

create or replace function public.public_submit_intake_p(p_token uuid, p_answers jsonb) returns void
language plpgsql security definer set search_path to 'public' as $function$
declare p patients;
begin
  select * into p from patients where intake_token = p_token and blocked_at is null;
  if p.id is null then raise exception 'الرابط غير صالح أو منتهي'; end if;
  if exists (select 1 from organizations where id = p.org_id and plan = 'suspended') then raise exception 'الرابط غير صالح أو منتهي'; end if;
  if exists (select 1 from intake_responses where patient_id = p.id and appointment_id is null and created_at > now() - interval '12 hours') then
    raise exception 'تم إرسال الاستبيان من قبل';
  end if;
  if pg_column_size(p_answers) > 20000 then raise exception 'الإجابات أكبر من المسموح'; end if;
  insert into intake_responses (org_id, patient_id, appointment_id, kind, answers)
  values (p.org_id, p.id, null,
          case when exists (select 1 from intake_responses where patient_id = p.id) then 'followup' else 'first' end,
          p_answers);
end $function$;

revoke all on function public.public_intake_info_p(uuid, uuid) from public;
revoke all on function public.public_submit_intake_p(uuid, jsonb) from public;
grant execute on function public.public_intake_info_p(uuid, uuid) to anon, authenticated;
grant execute on function public.public_submit_intake_p(uuid, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- ٣) حد يومي لاستخدام الذكاء الاصطناعي لكل منشأة (تستدعيه دوال Edge)
-- ---------------------------------------------------------------------
create table if not exists public.ai_usage (
  org_id uuid not null references public.organizations(id) on delete cascade,
  day date not null default current_date,
  kind text not null,
  n integer not null default 0,
  primary key (org_id, day, kind)
);
alter table public.ai_usage enable row level security; -- بلا سياسات: الوصول عبر الدالة فقط

create or replace function public.ai_usage_bump(p_kind text, p_limit integer default 200) returns boolean
language plpgsql security definer set search_path to 'public' as $function$
declare o uuid; v integer;
begin
  select org_id into o from org_members where user_id = auth.uid() and active order by via_company nulls first limit 1;
  if o is null then return false; end if;
  insert into ai_usage (org_id, day, kind, n) values (o, current_date, left(coalesce(p_kind, 'ai'), 20), 1)
  on conflict (org_id, day, kind) do update set n = ai_usage.n + 1
  returning n into v;
  return v <= greatest(1, least(coalesce(p_limit, 200), 5000));
end $function$;
revoke all on function public.ai_usage_bump(text, integer) from public, anon;
grant execute on function public.ai_usage_bump(text, integer) to authenticated;

-- ---------------------------------------------------------------------
-- ٤) شعار العيادة
-- ---------------------------------------------------------------------
alter table public.organizations add column if not exists logo_path text;

create or replace function public.org_set_logo(p_org uuid, p_path text) returns void
language plpgsql security definer set search_path to 'public' as $function$
begin
  if not has_role(p_org, 'admin') then raise exception 'غير مصرح'; end if;
  if p_path is not null and (p_path !~ ('^' || p_org::text || '/[A-Za-z0-9._-]{1,80}$')) then raise exception 'مسار غير صالح'; end if;
  update organizations set logo_path = p_path where id = p_org;
end $function$;
revoke all on function public.org_set_logo(uuid, text) from public, anon;
grant execute on function public.org_set_logo(uuid, text) to authenticated;

create or replace function public.public_org_brand(p_slug text) returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('logo', o.logo_path, 'name', o.name)
  from organizations o
  where o.plan <> 'suspended' and (o.booking_slug = p_slug
     or o.id = (select m.org_id from org_members m where m.booking_slug = p_slug and m.active limit 1))
  limit 1;
$function$;
revoke all on function public.public_org_brand(text) from public;
grant execute on function public.public_org_brand(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- ٥) مسار بحث ثابت للدوال التسع التي نبّه عليها فاحص الأمان
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('freeze_signed_consent','guard_consent_sign','norm_phone','norm_phone_cc','acc_pay_key','lab_check_components','_plan_items_total','clamp_int','ar_norm')
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, extensions', r.sig);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- ٦) سحب صلاحية الاستدعاء من الزائر غير المسجل عن الدوال الداخلية
--    (تبقى للمستخدم المسجل؛ دوال الصفحات العامة public_* ودوال السياسات لا تُمس)
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
      and (p.prorettype = 'trigger'::regtype
        or p.proname in ('admin_marketing_list','admin_overview','admin_referrals','admin_update_org','am_i_platform_admin',
          'commission_report','company_branch_scope','free_limit','hr_annual_used','hr_can','hr_can_pay','hr_local_today','hr_my_emp',
          'import_patients','intake_done','inventory_adjust','lab_staff','mark_recall_contacted','my_referrals','org_company',
          'org_effective_plan','org_has_lab','org_kpis','patient_balance','plan_usage','recall_list','reset_portal_link',
          'set_patient_block','set_referral'))
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- ٧) سياسات RLS: هوية المستخدم تُحسب مرة واحدة لكل استعلام بدل كل صف
--    (نفس الشرط تماماً، بصياغة (select auth.uid()))
-- ---------------------------------------------------------------------
do $$
declare r record; q text; w text;
begin
  for r in select schemaname, tablename, policyname, qual, with_check from pg_policies
           where schemaname = 'public'
             and (coalesce(qual, '') ~ 'auth\.(uid|role|jwt)\(\)' or coalesce(with_check, '') ~ 'auth\.(uid|role|jwt)\(\)')
  loop
    q := r.qual; w := r.with_check;
    if q is not null then
      q := regexp_replace(q, '\(\s*select\s+auth\.(uid|role|jwt)\(\)\s*(as\s+\w+)?\s*\)', '@@\1@@', 'gi');
      q := regexp_replace(q, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g');
      q := regexp_replace(q, '@@(uid|role|jwt)@@', '(select auth.\1())', 'g');
    end if;
    if w is not null then
      w := regexp_replace(w, '\(\s*select\s+auth\.(uid|role|jwt)\(\)\s*(as\s+\w+)?\s*\)', '@@\1@@', 'gi');
      w := regexp_replace(w, 'auth\.(uid|role|jwt)\(\)', '(select auth.\1())', 'g');
      w := regexp_replace(w, '@@(uid|role|jwt)@@', '(select auth.\1())', 'g');
    end if;
    if q is not distinct from r.qual and w is not distinct from r.with_check then continue; end if;
    execute format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename)
      || case when q is not null then ' using (' || q || ')' else '' end
      || case when w is not null then ' with check (' || w || ')' else '' end;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- ٨) فهرس لكل مفتاح أجنبي بلا فهرس
-- ---------------------------------------------------------------------
do $$
declare r record; cols text;
begin
  for r in
    select c.oid, c.conname, c.conrelid, c.conkey, cl.relname
    from pg_constraint c join pg_class cl on cl.oid = c.conrelid join pg_namespace n on n.oid = cl.relnamespace
    where c.contype = 'f' and n.nspname = 'public' and cl.relkind = 'r'
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid and i.indpred is null and i.indnatts >= array_length(c.conkey, 1)
          and (select array_agg(k order by k) from unnest((i.indkey::int2[])[0:array_length(c.conkey, 1) - 1]) k)
              = (select array_agg(k order by k) from unnest(c.conkey) k))
  loop
    select string_agg(quote_ident(a.attname), ', ' order by u.ord) into cols
    from unnest(r.conkey) with ordinality u(attnum, ord) join pg_attribute a on a.attrelid = r.conrelid and a.attnum = u.attnum;
    execute format('create index if not exists %I on public.%I (%s)',
      left(r.relname, 40) || '_fk_' || substr(md5(r.conname), 1, 8), r.relname, cols);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- ٩) تحديث لحظي للمواعيد (يستخدمه التطبيق لإعادة تحميل الجدول عند أي تغيير)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appointments') then
    execute 'alter publication supabase_realtime add table public.appointments';
  end if;
end $$;

notify pgrst, 'reload schema';

-- =====================================================================
-- التراجع عن الخطوة ٦ عند الحاجة (لدالة واحدة):
--   grant execute on function public.<name>(<args>) to anon;
-- =====================================================================
