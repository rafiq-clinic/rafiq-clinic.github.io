-- v64: رقم الملف لكل عيادة على حدة (كان عدّادًا واحدًا مشتركًا بين كل العيادات)
alter table public.patients alter column file_no drop identity if exists;

create or replace function public.patients_file_no() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.file_no is null then
    perform pg_advisory_xact_lock(hashtext('file_no:' || new.org_id::text));
    select coalesce(max(file_no), 0) + 1 into new.file_no from public.patients where org_id = new.org_id;
  end if;
  return new;
end $$;
revoke all on function public.patients_file_no() from public, anon, authenticated;

drop trigger if exists trg_patients_file_no on public.patients;
create trigger trg_patients_file_no before insert on public.patients
  for each row execute function public.patients_file_no();

-- إعادة ترقيم المرضى الحاليين داخل كل عيادة حسب تاريخ الإضافة
with r as (select id, row_number() over (partition by org_id order by created_at, id) n from public.patients)
update public.patients p set file_no = r.n from r where p.id = r.id;

create unique index if not exists patients_org_file_no on public.patients (org_id, file_no);

select org_id is not null has_org, string_agg(file_no::text, ',' order by file_no) nums from public.patients group by org_id;
