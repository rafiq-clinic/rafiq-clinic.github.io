alter table public.organizations add column if not exists walkin_assign text not null default 'choose';
alter table public.organizations drop constraint if exists organizations_walkin_assign_check;
alter table public.organizations add constraint organizations_walkin_assign_check check (walkin_assign in ('choose','auto'));

create or replace function public.public_walkin(p_slug text, p_doctor uuid, p_full_name text, p_phone text, p_type uuid default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_org uuid; v_doc uuid; v_on boolean; v_assign text;
begin
  select o.id, o.walkin_enabled, o.walkin_assign into v_org, v_on, v_assign from organizations o where o.booking_slug = p_slug;
  if v_org is not null then
    v_doc := case when v_assign = 'auto' then null else p_doctor end;
  else
    select m.org_id, m.user_id into v_org, v_doc from org_members m where m.booking_slug = p_slug and m.active;
    select walkin_enabled into v_on from organizations where id = v_org;
  end if;
  if v_org is null then raise exception 'bad_link' using errcode = 'P0001'; end if;
  if not coalesce(v_on, false) then raise exception 'walkin_off' using errcode = 'P0001'; end if;
  return public._walkin_create(v_org, v_doc, p_full_name, p_phone, p_type, 'qr', true);
end $$;
revoke all on function public.public_walkin(text, uuid, text, text, uuid) from public;
grant execute on function public.public_walkin(text, uuid, text, text, uuid) to anon, authenticated;

create or replace function public.public_walkin_cfg(p_slug text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(
    (select jsonb_build_object('enabled', o.walkin_enabled, 'assign', o.walkin_assign, 'fixed', false) from organizations o where o.booking_slug = p_slug),
    (select jsonb_build_object('enabled', o.walkin_enabled, 'assign', 'choose', 'fixed', true) from org_members m join organizations o on o.id = m.org_id where m.booking_slug = p_slug and m.active limit 1));
$$;
revoke all on function public.public_walkin_cfg(text) from public;
grant execute on function public.public_walkin_cfg(text) to anon, authenticated;

drop function if exists public.set_walkin(uuid, boolean, int);
create or replace function public.set_walkin(p_org uuid, p_enabled boolean, p_max int, p_assign text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.has_role(p_org, 'admin') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_assign is not null and p_assign not in ('choose','auto') then raise exception 'bad_data' using errcode = 'P0001'; end if;
  update organizations set walkin_enabled = coalesce(p_enabled, walkin_enabled),
    walkin_max = greatest(1, least(200, coalesce(p_max, walkin_max))),
    walkin_assign = coalesce(p_assign, walkin_assign) where id = p_org;
end $$;
revoke all on function public.set_walkin(uuid, boolean, int, text) from public, anon;
grant execute on function public.set_walkin(uuid, boolean, int, text) to authenticated;
select 'v68 ok';
