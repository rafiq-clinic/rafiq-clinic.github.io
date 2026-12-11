alter table public.organizations add column if not exists modules jsonb;

create or replace function public.org_mod(p_org uuid, p_key text) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select case when o.modules is null then true else o.modules ? p_key end from organizations o where o.id = p_org), false);
$$;
grant execute on function public.org_mod(uuid, text) to authenticated;

create or replace function public.org_has_lab(p_org uuid) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select case when (select modules from organizations where id = p_org) is not null
    then coalesce((select modules ? 'lab' from organizations where id = p_org), false)
    else exists (select 1 from departments where org_id = p_org and specialty = 'lab')
      or exists (select 1 from org_members where org_id = p_org and active and 'lab' = any(roles)) end;
$$;

create or replace function public.set_org_modules(p_org uuid, p_mods text[])
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.has_role(p_org, 'admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if exists (select 1 from unnest(coalesce(p_mods, '{}'::text[])) k where k not in ('xray','ct','lab')) then raise exception 'bad_data' using errcode = 'P0001'; end if;
  update organizations set modules = to_jsonb(array(select distinct k from unnest(coalesce(p_mods, '{}'::text[])) k order by 1)) where id = p_org;
end $$;
revoke all on function public.set_org_modules(uuid, text[]) from public, anon;
grant execute on function public.set_org_modules(uuid, text[]) to authenticated;

alter table public.radiology_studies drop constraint if exists radiology_studies_kind_check;
alter table public.radiology_studies add constraint radiology_studies_kind_check check (kind in ('cbct','pano','ceph','periapical','xray','us','report','photo','other'));

create table if not exists public.patient_team_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  author_id uuid not null default auth.uid(),
  author_name text,
  author_role text,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists patient_team_notes_patient on public.patient_team_notes (patient_id, created_at desc);
create index if not exists patient_team_notes_org on public.patient_team_notes (org_id);
alter table public.patient_team_notes enable row level security;
grant select, insert, delete on public.patient_team_notes to authenticated;
grant select, insert, update, delete on public.patient_team_notes to service_role;

create or replace function public.ptn_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare m org_members;
begin
  select * into m from org_members where org_id = new.org_id and user_id = auth.uid() and active limit 1;
  new.author_id := auth.uid();
  new.author_name := m.display_name;
  new.author_role := case when 'doctor' = any(m.roles) then 'doctor' when 'nurse' = any(m.roles) then 'nurse'
    when 'reception' = any(m.roles) then 'reception' when 'admin' = any(m.roles) then 'admin' else 'other' end;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists ptn_fill on public.patient_team_notes;
create trigger ptn_fill before insert on public.patient_team_notes for each row execute function public.ptn_fill();

drop policy if exists ptn_sel on public.patient_team_notes;
drop policy if exists ptn_ins on public.patient_team_notes;
drop policy if exists ptn_del on public.patient_team_notes;
create policy ptn_sel on public.patient_team_notes for select to authenticated using (public.is_member(org_id));
create policy ptn_ins on public.patient_team_notes for insert to authenticated
  with check (public.is_member(org_id) and author_id = (select auth.uid())
    and exists (select 1 from patients p where p.id = patient_team_notes.patient_id and p.org_id = patient_team_notes.org_id));
create policy ptn_del on public.patient_team_notes for delete to authenticated
  using (author_id = (select auth.uid()) or public.has_role(org_id, 'admin'));
select 'v69 ok';
