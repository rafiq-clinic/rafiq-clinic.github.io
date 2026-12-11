-- v67: حضور بدون موعد (قائمة انتظار اليوم) — من رمز QR في الاستقبال أو من موظف الاستقبال. آمن لإعادة التشغيل.

alter table public.organizations add column if not exists walkin_enabled boolean not null default true;
alter table public.organizations add column if not exists walkin_max int not null default 15;
alter table public.organizations drop constraint if exists organizations_walkin_max_check;
alter table public.organizations add constraint organizations_walkin_max_check check (walkin_max between 1 and 200);
alter table public.appointments add column if not exists is_walkin boolean not null default false;
alter table public.appointments add column if not exists queue_no int;
create index if not exists appointments_walkin_day on public.appointments (org_id, starts_at) where is_walkin;

-- المنطق المشترك: يُنشئ أو يجد ملف المريض، ويضيفه لقائمة انتظار اليوم بحالة «وصل»
create or replace function public._walkin_create(p_org uuid, p_doctor uuid, p_name text, p_phone text, p_type uuid, p_source text, p_cap boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  d date := (now() at time zone 'Asia/Riyadh')::date;
  v_doc uuid := p_doctor; v_dep uuid; v_pid uuid; v_blocked timestamptz; v_phone text := public.norm_phone(p_phone);
  v_no int; v_wait int; v_id uuid; v_tok uuid; v_min int; v_name text := left(btrim(coalesce(p_name, '')), 120);
begin
  if length(v_name) < 2 or length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 then
    raise exception 'bad_data' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('walkin:' || p_org::text || ':' || d::text));

  select count(*) into v_wait from appointments a
   where a.org_id = p_org and a.is_walkin and a.status in ('arrived', 'ready') and (a.starts_at at time zone 'Asia/Riyadh')::date = d;
  if p_cap and v_wait >= (select walkin_max from organizations where id = p_org) then
    raise exception 'walkin_full' using errcode = 'P0001'; end if;

  if v_doc is not null and not exists (select 1 from org_members m where m.org_id = p_org and m.user_id = v_doc and m.active and 'doctor' = any(m.roles)) then
    raise exception 'bad_doctor' using errcode = '22023'; end if;
  if v_doc is null then  -- أي طبيب: الأقل انتظارًا اليوم
    select m.user_id into v_doc from org_members m
     where m.org_id = p_org and m.active and 'doctor' = any(m.roles)
     order by (select count(*) from appointments a where a.org_id = p_org and a.doctor_id = m.user_id and a.is_walkin
                 and a.status in ('arrived', 'ready') and (a.starts_at at time zone 'Asia/Riyadh')::date = d), m.created_at
     limit 1;
    if v_doc is null then raise exception 'no_doctor' using errcode = 'P0001'; end if;
  end if;
  select department_id into v_dep from org_members where org_id = p_org and user_id = v_doc;

  select id, blocked_at into v_pid, v_blocked from patients where org_id = p_org and phone = v_phone limit 1;
  if v_pid is null then
    insert into patients (org_id, full_name, phone) values (p_org, v_name, p_phone) returning id into v_pid;
  elsif v_blocked is not null then
    raise exception 'blocked' using errcode = 'P0001';
  end if;

  -- مسجّل اليوم في الانتظار بالفعل: أعد نفس الرقم
  select a.id, a.public_token, a.queue_no into v_id, v_tok, v_no from appointments a
   where a.patient_id = v_pid and a.is_walkin and a.status in ('arrived', 'ready') and (a.starts_at at time zone 'Asia/Riyadh')::date = d limit 1;
  if v_id is not null then
    select count(*) into v_wait from appointments a where a.org_id = p_org and a.is_walkin and a.status in ('arrived', 'ready')
      and (a.starts_at at time zone 'Asia/Riyadh')::date = d and a.queue_no < v_no;
    return jsonb_build_object('token', v_tok, 'queue_no', v_no, 'ahead', v_wait, 'again', true);
  end if;

  select coalesce(max(queue_no), 0) + 1 into v_no from appointments a
   where a.org_id = p_org and a.is_walkin and (a.starts_at at time zone 'Asia/Riyadh')::date = d;
  v_min := coalesce((select minutes from appointment_types where id = p_type and org_id = p_org), 15);
  insert into appointments (org_id, department_id, doctor_id, patient_id, type_id, starts_at, ends_at, status, source, is_walkin, queue_no)
  values (p_org, v_dep, v_doc, v_pid, case when exists (select 1 from appointment_types where id = p_type and org_id = p_org) then p_type end,
          now(), now() + make_interval(mins => v_min), 'arrived', p_source, true, v_no)
  returning id, public_token into v_id, v_tok;
  return jsonb_build_object('token', v_tok, 'queue_no', v_no, 'ahead', v_wait, 'doctor',
    (select display_name from org_members where org_id = p_org and user_id = v_doc));
end $$;
revoke all on function public._walkin_create(uuid, uuid, text, text, uuid, text, boolean) from public, anon, authenticated;

-- من رمز QR (بلا تسجيل دخول): الرابط قد يكون للعيادة أو لطبيب
create or replace function public.public_walkin(p_slug text, p_doctor uuid, p_full_name text, p_phone text, p_type uuid default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_org uuid; v_doc uuid := p_doctor; v_on boolean;
begin
  select o.id, o.walkin_enabled into v_org, v_on from organizations o where o.booking_slug = p_slug;
  if v_org is null then
    select m.org_id, m.user_id into v_org, v_doc from org_members m where m.booking_slug = p_slug and m.active;
    select walkin_enabled into v_on from organizations where id = v_org;
  end if;
  if v_org is null then raise exception 'bad_link' using errcode = 'P0001'; end if;
  if not coalesce(v_on, false) then raise exception 'walkin_off' using errcode = 'P0001'; end if;
  return public._walkin_create(v_org, v_doc, p_full_name, p_phone, p_type, 'qr', true);
end $$;
revoke all on function public.public_walkin(text, uuid, text, text, uuid) from public;
grant execute on function public.public_walkin(text, uuid, text, text, uuid) to anon, authenticated;

-- من الاستقبال أو الطبيب داخل التطبيق (بلا حد أقصى)
create or replace function public.staff_walkin(p_doctor uuid, p_full_name text, p_phone text, p_type uuid default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_org uuid;
begin
  select org_id into v_org from org_members where user_id = p_doctor and active and 'doctor' = any(roles)
    and (public.has_role(org_id, 'reception') or public.has_role(org_id, 'admin') or public.has_role(org_id, 'doctor') or public.has_role(org_id, 'nurse'))
    limit 1;
  if v_org is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  return public._walkin_create(v_org, p_doctor, p_full_name, p_phone, p_type, 'staff', false);
end $$;
revoke all on function public.staff_walkin(uuid, text, text, uuid) from public, anon;
grant execute on function public.staff_walkin(uuid, text, text, uuid) to authenticated;

-- إعدادات الحضور بدون موعد (للمدير)
create or replace function public.set_walkin(p_org uuid, p_enabled boolean, p_max int)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.has_role(p_org, 'admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  update organizations set walkin_enabled = coalesce(p_enabled, walkin_enabled), walkin_max = greatest(1, least(200, coalesce(p_max, walkin_max))) where id = p_org;
end $$;
revoke all on function public.set_walkin(uuid, boolean, int) from public, anon;
grant execute on function public.set_walkin(uuid, boolean, int) to authenticated;

-- قائمة التمريض تعرض رقم الانتظار
drop function if exists public.nurse_today(uuid, date);
create or replace function public.nurse_today(p_org uuid, p_day date default null)
returns table (id uuid, starts_at timestamptz, status text, patient_id uuid, patient_name text, file_no bigint,
  doctor_name text, type_name text, room text, room_ready_at timestamptz, called_at timestamptz, vitals_at timestamptz,
  is_walkin boolean, queue_no int)
language plpgsql stable security definer set search_path to 'public' as $$
declare d date := coalesce(p_day, (now() at time zone 'Asia/Riyadh')::date);
begin
  if not public.has_role(p_org, 'nurse') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return query
    select a.id, a.starts_at, a.status, a.patient_id, coalesce(p.full_name, a.booked_name), p.file_no,
      m.display_name, ty.name, a.room, a.room_ready_at, a.called_at,
      (select max(v.created_at) from patient_vitals v where v.appointment_id = a.id), a.is_walkin, a.queue_no
    from appointments a
    left join patients p on p.id = a.patient_id
    left join org_members m on m.org_id = a.org_id and m.user_id = a.doctor_id
    left join appointment_types ty on ty.id = a.type_id
    where a.org_id = p_org and a.status not in ('cancelled', 'pending')
      and (a.starts_at at time zone 'Asia/Riyadh')::date = d
    order by a.starts_at;
end $$;
revoke all on function public.nurse_today(uuid, date) from public, anon;
grant execute on function public.nurse_today(uuid, date) to authenticated;

select 'ok' as v67;
