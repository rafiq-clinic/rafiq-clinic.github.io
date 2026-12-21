-- v88: طلب تقييم من ملف المريض مباشرة (بدون اشتراط موعد منتهٍ)
alter table public.reviews alter column appointment_id drop not null;
create table if not exists public.review_requests (
  token uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid not null references auth.users(id),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists review_requests_patient on public.review_requests (patient_id, created_at);
alter table public.review_requests enable row level security;
revoke all on public.review_requests from anon, authenticated;
alter table public.reviews add column if not exists request_token uuid unique references public.review_requests(token) on delete set null;

create or replace function public.staff_review_request(p_patient uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_doc uuid; v_tok uuid;
begin
  select org_id into v_org from patients where id = p_patient;
  if v_org is null or not (public.has_role(v_org, 'reception') or public.has_role(v_org, 'admin') or public.has_role(v_org, 'doctor') or public.has_role(v_org, 'nurse')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select q.token into v_tok from review_requests q
   where q.patient_id = p_patient and q.created_at > now() - interval '30 days'
     and not exists (select 1 from reviews r where r.request_token = q.token)
   order by q.created_at desc limit 1;
  if v_tok is not null then return v_tok; end if;
  if public.has_role(v_org, 'doctor') then v_doc := auth.uid(); end if;
  if v_doc is null then
    select a.doctor_id into v_doc from appointments a where a.patient_id = p_patient and a.status <> 'cancelled' order by a.starts_at desc limit 1;
  end if;
  if v_doc is null then
    select m.user_id into v_doc from org_members m where m.org_id = v_org and m.active and 'doctor' = any(m.roles) order by m.user_id limit 1;
  end if;
  if v_doc is null then raise exception 'لا يوجد طبيب في المنشأة لربط التقييم به'; end if;
  insert into review_requests (org_id, patient_id, doctor_id) values (v_org, p_patient, v_doc) returning token into v_tok;
  return v_tok;
end $$;
revoke all on function public.staff_review_request(uuid) from public, anon;
grant execute on function public.staff_review_request(uuid) to authenticated;

create or replace function public.public_review_info(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select x.j from (
    select 1 as o, jsonb_build_object('org', o.name, 'doctor', m.display_name,
      'patient_first_name', split_part(coalesce(a.booked_name, p.full_name), ' ', 1),
      'open', a.status = 'done' and a.starts_at > now() - interval '30 days' and not exists (select 1 from reviews r where r.appointment_id = a.id),
      'done', exists (select 1 from reviews r where r.appointment_id = a.id)) as j
    from appointments a join patients p on p.id = a.patient_id join organizations o on o.id = a.org_id
    left join org_members m on m.org_id = a.org_id and m.user_id = a.doctor_id
    where a.public_token = p_token
    union all
    select 2, jsonb_build_object('org', o.name, 'doctor', m.display_name,
      'patient_first_name', split_part(p.full_name, ' ', 1),
      'open', q.created_at > now() - interval '30 days' and not exists (select 1 from reviews r where r.request_token = q.token),
      'done', exists (select 1 from reviews r where r.request_token = q.token))
    from review_requests q join patients p on p.id = q.patient_id join organizations o on o.id = q.org_id
    left join org_members m on m.org_id = q.org_id and m.user_id = q.doctor_id
    where q.token = p_token
  ) x order by x.o limit 1;
$$;

create or replace function public.public_submit_review(p_token uuid, p_rating int, p_comment text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a appointments; q review_requests; url text; v_org uuid;
begin
  select * into a from appointments where public_token = p_token;
  if a.id is null then
    select * into q from review_requests where token = p_token;
    if q.token is null or q.created_at <= now() - interval '30 days' then raise exception 'الرابط غير صالح أو منتهي'; end if;
    if exists (select 1 from reviews where request_token = q.token) then raise exception 'تم إرسال تقييمك من قبل، شكراً لك'; end if;
    if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'اختر التقييم'; end if;
    insert into reviews (org_id, request_token, patient_id, doctor_id, rating, comment)
    values (q.org_id, q.token, q.patient_id, q.doctor_id, p_rating, nullif(left(trim(coalesce(p_comment, '')), 1000), ''));
    v_org := q.org_id;
  else
    if a.status <> 'done' or a.starts_at <= now() - interval '30 days' then raise exception 'الرابط غير صالح أو منتهي'; end if;
    if exists (select 1 from reviews where appointment_id = a.id) then raise exception 'تم إرسال تقييمك من قبل، شكراً لك'; end if;
    if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'اختر التقييم'; end if;
    insert into reviews (org_id, appointment_id, patient_id, doctor_id, rating, comment)
    values (a.org_id, a.id, a.patient_id, a.doctor_id, p_rating, nullif(left(trim(coalesce(p_comment, '')), 1000), ''));
    v_org := a.org_id;
  end if;
  select google_review_url into url from organizations where id = v_org;
  return jsonb_build_object('ok', true, 'google_url', case when p_rating >= 4 then url end);
end $$;
grant execute on function public.public_review_info(uuid), public.public_submit_review(uuid, int, text) to anon, authenticated;
