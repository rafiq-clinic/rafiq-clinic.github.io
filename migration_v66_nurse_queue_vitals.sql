-- v66: التمريض — قائمة مواعيد اليوم والاستدعاء، تجهيز الغرفة، العلامات الحيوية. آمن لإعادة التشغيل.

alter table public.appointments add column if not exists room text;
alter table public.appointments add column if not exists room_ready_at timestamptz;
alter table public.appointments add column if not exists called_at timestamptz;

-- العلامات الحيوية
create table if not exists public.patient_vitals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  bp_sys int check (bp_sys between 40 and 300),
  bp_dia int check (bp_dia between 20 and 200),
  pulse int check (pulse between 20 and 250),
  temp numeric(4,1) check (temp between 30 and 45),
  spo2 int check (spo2 between 50 and 100),
  glucose int check (glucose between 10 and 900),
  weight numeric(5,1) check (weight between 1 and 400),
  note text check (length(note) <= 500),
  recorded_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists patient_vitals_patient on public.patient_vitals (patient_id, created_at desc);
create index if not exists patient_vitals_org on public.patient_vitals (org_id);
alter table public.patient_vitals enable row level security;
grant select, insert, delete on public.patient_vitals to authenticated;
grant select, insert, update, delete on public.patient_vitals to service_role;

drop policy if exists pv_sel on public.patient_vitals;
drop policy if exists pv_ins on public.patient_vitals;
drop policy if exists pv_del on public.patient_vitals;
create policy pv_sel on public.patient_vitals for select to authenticated
  using (public.is_my_patient(patient_id) or public.has_role(org_id, 'nurse'));
create policy pv_ins on public.patient_vitals for insert to authenticated
  with check ((public.is_my_patient(patient_id) or public.has_role(org_id, 'nurse')) and recorded_by = (select auth.uid())
    and exists (select 1 from patients p where p.id = patient_vitals.patient_id and p.org_id = patient_vitals.org_id));
create policy pv_del on public.patient_vitals for delete to authenticated
  using (recorded_by = (select auth.uid()) and created_at > now() - interval '24 hours');

-- قائمة مواعيد اليوم للتمريض (بلا بيانات طبية)
create or replace function public.nurse_today(p_org uuid, p_day date default null)
returns table (id uuid, starts_at timestamptz, status text, patient_id uuid, patient_name text, file_no bigint,
  doctor_name text, type_name text, room text, room_ready_at timestamptz, called_at timestamptz, vitals_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
declare d date := coalesce(p_day, (now() at time zone 'Asia/Riyadh')::date);
begin
  if not public.has_role(p_org, 'nurse') then raise exception 'not_allowed' using errcode = '42501'; end if;
  return query
    select a.id, a.starts_at, a.status, a.patient_id, coalesce(p.full_name, a.booked_name), p.file_no,
      m.display_name, ty.name, a.room, a.room_ready_at, a.called_at,
      (select max(v.created_at) from patient_vitals v where v.appointment_id = a.id)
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

-- إجراءات التمريض على الموعد: وصل، الغرفة جاهزة، استدعاء للغرفة
create or replace function public.nurse_appt(p_id uuid, p_action text, p_room text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare a appointments;
begin
  select * into a from appointments where id = p_id;
  if a.id is null or not public.has_role(a.org_id, 'nurse') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if a.status in ('cancelled', 'done', 'pending') then raise exception 'bad_status' using errcode = '22023'; end if;
  if p_action = 'arrived' then
    update appointments set status = case when status = 'booked' then 'arrived' else status end where id = p_id;
  elsif p_action = 'room_ready' then
    update appointments set room_ready_at = now(), room = nullif(left(btrim(coalesce(p_room, room, '')), 20), '') where id = p_id;
  elsif p_action = 'room_clear' then
    update appointments set room_ready_at = null where id = p_id;
  elsif p_action = 'call' then
    update appointments set called_at = now(), status = 'in_room', room = coalesce(nullif(left(btrim(coalesce(p_room, '')), 20), ''), room) where id = p_id;
  else
    raise exception 'bad_action' using errcode = '22023';
  end if;
end $$;
revoke all on function public.nurse_appt(uuid, text, text) from public, anon;
grant execute on function public.nurse_appt(uuid, text, text) to authenticated;

select 'ok' as v66;
