-- v40: البحث الذكي عن المرضى (المستوى الأول) — فلاتر منظمة تنفذها قاعدة البيانات بصلاحيات المستخدم (RLS)
create or replace function public.ar_norm(t text) returns text
language sql immutable as $$
  select translate(lower(coalesce(t, '')), 'أإآىةئؤ', 'ااايهيو');
$$;

create or replace function public.clamp_int(v text, lo int, hi int) returns int
language sql immutable as $$
  select case when nullif(trim(v), '') is null then null else least(greatest(trim(v)::int, lo), hi) end;
$$;

create or replace function public.patients_smart_search(p_org uuid, p_f jsonb) returns jsonb
language sql stable security invoker set search_path = public as $$
  with f as (
    select nullif(trim(p_f->>'name'), '') as name,
      nullif(p_f->>'sex', '') as sex,
      public.clamp_int(p_f->>'age_min', 0, 120) as age_min,
      public.clamp_int(p_f->>'age_max', 0, 120) as age_max,
      public.clamp_int(p_f->>'inactive_days', 1, 3650) as inactive_days,
      public.clamp_int(p_f->>'visited_within_days', 1, 3650) as visited_within_days,
      public.clamp_int(p_f->>'upcoming_days', 1, 365) as upcoming_days,
      coalesce((p_f->>'blocked')::boolean, false) as blocked_only
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select p.id, p.file_no, p.full_name, p.phone, p.phone2, p.phone2_label, p.birth_year, p.sex, p.created_at, p.blocked_at
    from public.patients p cross join f
    where p.org_id = p_org
      and (f.name is null or public.ar_norm(p.full_name) like '%' || public.ar_norm(f.name) || '%' or p.phone like '%' || f.name || '%')
      and (f.sex is null or p.sex = f.sex)
      and (f.age_min is null or (p.birth_year is not null and extract(year from now())::int - p.birth_year >= f.age_min))
      and (f.age_max is null or (p.birth_year is not null and extract(year from now())::int - p.birth_year <= f.age_max))
      and (not f.blocked_only or p.blocked_at is not null)
      and (f.inactive_days is null or not exists (
        select 1 from public.appointments a where a.patient_id = p.id
          and a.status in ('arrived', 'ready', 'in_room', 'done') and a.starts_at >= now() - make_interval(days => f.inactive_days)))
      and (f.visited_within_days is null or exists (
        select 1 from public.appointments a where a.patient_id = p.id
          and a.status in ('arrived', 'ready', 'in_room', 'done') and a.starts_at >= now() - make_interval(days => f.visited_within_days)))
      and (f.upcoming_days is null or exists (
        select 1 from public.appointments a where a.patient_id = p.id
          and a.status = 'booked' and a.starts_at between now() and now() + make_interval(days => f.upcoming_days)))
    order by p.created_at desc
    limit 50
  ) x;
$$;

revoke execute on function public.ar_norm(text), public.clamp_int(text, int, int), public.patients_smart_search(uuid, jsonb) from anon, public;
grant execute on function public.ar_norm(text), public.clamp_int(text, int, int), public.patients_smart_search(uuid, jsonb) to authenticated;
