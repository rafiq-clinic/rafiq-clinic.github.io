-- v38: الفوترة الإلكترونية (ZATCA) — المرحلة الأولى + تجهيز الربط
--   ١) بيانات البائع المطلوبة في الفاتورة الضريبية (العنوان الوطني والسجل التجاري)
--   ٢) حقول الفاتورة للربط: UUID، عدّاد ICV، تجزئة الفاتورة السابقة PIH، حالة الإرسال
--   ٣) إشعار دائن بدل إلغاء الفاتورة الصادرة (الفاتورة الضريبية لا تُلغى)
-- آمن لإعادة التشغيل

alter table public.acc_settings add column if not exists legal_name text check (char_length(legal_name) <= 200);
alter table public.acc_settings add column if not exists cr_number text check (char_length(cr_number) <= 20);
alter table public.acc_settings add column if not exists street text check (char_length(street) <= 120);
alter table public.acc_settings add column if not exists building_no text check (building_no is null or building_no ~ '^[0-9]{4}$');
alter table public.acc_settings add column if not exists district text check (char_length(district) <= 80);
alter table public.acc_settings add column if not exists city text check (char_length(city) <= 80);
alter table public.acc_settings add column if not exists postal_code text check (postal_code is null or postal_code ~ '^[0-9]{5}$');
alter table public.acc_settings add column if not exists additional_no text check (additional_no is null or additional_no ~ '^[0-9]{4}$');
alter table public.acc_settings add column if not exists next_credit_no bigint not null default 1;
alter table public.acc_settings add column if not exists icv bigint not null default 0;
-- تجزئة آخر فاتورة (تبدأ بتجزئة الصفر المعتمدة من الهيئة لأول فاتورة)
alter table public.acc_settings add column if not exists last_hash text not null default 'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==';
alter table public.acc_settings add column if not exists zatca_mode text not null default 'off' check (zatca_mode in ('off','sandbox','simulation','production'));

alter table public.acc_invoices add column if not exists uuid uuid not null default gen_random_uuid();
alter table public.acc_invoices add column if not exists kind text not null default 'invoice' check (kind in ('invoice','credit','debit'));
alter table public.acc_invoices add column if not exists ref_invoice_id uuid references public.acc_invoices(id);
alter table public.acc_invoices add column if not exists ref_reason text check (char_length(ref_reason) <= 300);
alter table public.acc_invoices add column if not exists credited_total numeric(14,2) not null default 0;
alter table public.acc_invoices add column if not exists icv bigint;
alter table public.acc_invoices add column if not exists pih text;
alter table public.acc_invoices add column if not exists inv_hash text;
alter table public.acc_invoices add column if not exists qr text;
alter table public.acc_invoices add column if not exists signed_xml text;
alter table public.acc_invoices add column if not exists zatca_status text not null default 'none' check (zatca_status in ('none','pending','reported','warning','rejected','error'));
alter table public.acc_invoices add column if not exists zatca_resp jsonb;
alter table public.acc_invoices add column if not exists zatca_at timestamptz;
create unique index if not exists acc_inv_uuid on public.acc_invoices (uuid);
create index if not exists acc_inv_zatca_pending on public.acc_invoices (org_id) where zatca_status = 'pending';

-- عند الإصدار: عدّاد ICV ورابط الفاتورة السابقة (تُكمل دالة التوقيع على الخادم التجزئة والتوقيع)
create or replace function public.acc_invoice_chain() returns trigger
language plpgsql security definer set search_path = public as $$
declare s acc_settings;
begin
  if new.status = 'issued' and (tg_op = 'INSERT' or old.status is distinct from 'issued') and new.icv is null then
    update acc_settings set icv = icv + 1, updated_at = now() where org_id = new.org_id returning * into s;
    new.icv := s.icv;
    new.pih := s.last_hash;
    new.zatca_status := case when s.zatca_mode = 'off' then 'none' else 'pending' end;
  end if;
  return new;
end $$;
drop trigger if exists acc_invoice_chain on public.acc_invoices;
create trigger acc_invoice_chain before insert or update of status on public.acc_invoices for each row execute function public.acc_invoice_chain();

-- إشعار دائن كامل على فاتورة صادرة (يعكس الإيراد والضريبة والذمم)
create or replace function public.acc_invoice_credit(p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices; cn acc_invoices; nno bigint; pref text; e acc_entries; ln record;
begin
  select * into inv from acc_invoices where id = p_id for update;
  if inv.id is null or not acc_can(inv.org_id) then raise exception 'إشعار الدائن للمدير أو المحاسب'; end if;
  if inv.kind <> 'invoice' or inv.status <> 'issued' then raise exception 'يمكن إصدار إشعار دائن لفاتورة صادرة فقط'; end if;
  if inv.credited_total >= inv.total then raise exception 'صدر إشعار دائن لهذه الفاتورة مسبقاً'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'اكتب سبب إشعار الدائن'; end if;
  update acc_settings set next_credit_no = next_credit_no + 1, updated_at = now() where org_id = inv.org_id returning next_credit_no - 1, invoice_prefix into nno, pref;
  insert into acc_invoices (org_id, patient_id, plan_id, currency, customer_citizen, customer_id_verified, subtotal, discount, tax_total, state_tax, total, note,
                            kind, ref_invoice_id, ref_reason, number)
  values (inv.org_id, inv.patient_id, inv.plan_id, inv.currency, inv.customer_citizen, inv.customer_id_verified, inv.subtotal, inv.discount, inv.tax_total, inv.state_tax, inv.total,
          inv.note, 'credit', inv.id, left(trim(p_reason), 300), 'CN-' || pref || '-' || lpad(nno::text, 6, '0'))
  returning * into cn;
  insert into acc_invoice_lines (invoice_id, position, description, kind, qty, unit_price, discount, net, taxes)
  select cn.id, position, description, kind, qty, unit_price, discount, net, taxes from acc_invoice_lines where invoice_id = inv.id;
  update acc_invoices set status = 'issued', issue_date = current_date, issued_at = now() where id = cn.id returning * into cn;
  -- عكس قيد الفاتورة بتاريخ اليوم وربطه بالإشعار
  select * into e from acc_entries where org_id = inv.org_id and source = 'invoice' and source_id = inv.id and reversed_by is null and reversal_of is null;
  if e.id is not null then
    perform acc_reverse(e.id, 'إشعار دائن ' || cn.number || ' — ' || inv.number);
  end if;
  update acc_invoices set credited_total = total where id = inv.id;
  return acc_invoice_get(cn.id);
end $$;
grant execute on function public.acc_invoice_credit(uuid, text) to authenticated;
revoke execute on function public.acc_invoice_credit(uuid, text) from anon, public;

-- الإلغاء: المسودة تُحذف، والفاتورة الصادرة لمنشأة مسجلة ضريبياً لا تُلغى (يُستخدم إشعار دائن)
create or replace function public.acc_invoice_void(p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices;
begin
  select * into inv from acc_invoices where id = p_id for update;
  if inv.id is null then raise exception 'غير موجود'; end if;
  if inv.status = 'draft' then
    if not (acc_can_bill(inv.org_id) and can_see_patient(inv.patient_id)) then raise exception 'غير مصرح'; end if;
    delete from acc_invoices where id = inv.id; return jsonb_build_object('deleted', true);
  end if;
  if not acc_can(inv.org_id) then raise exception 'إلغاء الفاتورة للمدير أو المحاسب'; end if;
  if inv.status = 'void' then raise exception 'الفاتورة ملغاة مسبقاً'; end if;
  if coalesce((select tax_registered from acc_settings where org_id = inv.org_id), false) or inv.icv is not null and inv.zatca_status <> 'none' then
    raise exception 'الفاتورة الضريبية الصادرة لا تُلغى. أصدر «إشعار دائن» بدلاً منها';
  end if;
  perform acc_reverse_source(inv.org_id, 'invoice', inv.id);
  update acc_invoices set status = 'void', voided_at = now(), void_reason = left(p_reason, 200) where id = inv.id;
  return acc_invoice_get(inv.id);
end $$;

-- إعدادات البائع
create or replace function public.acc_seller_save(p_org uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s acc_settings;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  perform acc_ensure(p_org);
  update acc_settings set
    legal_name = nullif(trim(p->>'legal_name'), ''), cr_number = nullif(trim(p->>'cr_number'), ''), street = nullif(trim(p->>'street'), ''),
    building_no = nullif(trim(p->>'building_no'), ''), district = nullif(trim(p->>'district'), ''), city = nullif(trim(p->>'city'), ''),
    postal_code = nullif(trim(p->>'postal_code'), ''), additional_no = nullif(trim(p->>'additional_no'), ''), updated_at = now()
  where org_id = p_org returning * into s;
  return to_jsonb(s) - 'last_hash';
end $$;
grant execute on function public.acc_seller_save(uuid, jsonb) to authenticated;
revoke execute on function public.acc_seller_save(uuid, jsonb) from anon, public;

-- قائمة الفواتير تشمل نوعها وحالة الإرسال
create or replace function public.acc_invoices_list(p_org uuid, p_patient uuid default null, p_status text default null, p_limit int default 200)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_patient is not null then
    if not can_see_patient(p_patient) then raise exception 'غير مصرح'; end if;
  elsif not acc_can(p_org) and not has_role(p_org, 'reception') then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (
    select i.id, i.number, i.status, i.kind, i.issue_date, i.total, i.tax_total, i.state_tax, i.currency, i.created_at, i.patient_id, p.full_name,
      i.credited_total, i.zatca_status
    from acc_invoices i join patients p on p.id = i.patient_id
    where i.org_id = p_org and (p_patient is null or i.patient_id = p_patient) and (p_status is null or i.status = p_status)
    order by i.created_at desc limit least(coalesce(p_limit, 200), 1000)) x);
end $$;

-- تفاصيل الفاتورة: بيانات البائع كاملة، والفاتورة الأصلية للإشعار
create or replace function public.acc_invoice_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare inv acc_invoices;
begin
  select * into inv from acc_invoices where id = p_id;
  if inv.id is null or not (acc_can(inv.org_id) or can_see_patient(inv.patient_id)) then raise exception 'غير مصرح'; end if;
  return (to_jsonb(inv) - 'signed_xml') || jsonb_build_object(
    'patient', (select jsonb_build_object('full_name', full_name, 'phone', phone, 'nationality', nationality) from patients where id = inv.patient_id),
    'lines', (select coalesce(jsonb_agg(to_jsonb(l) - 'invoice_id' order by l.position), '[]') from acc_invoice_lines l where l.invoice_id = inv.id),
    'ref', (select jsonb_build_object('number', r.number, 'issue_date', r.issue_date) from acc_invoices r where r.id = inv.ref_invoice_id),
    'org', (select jsonb_build_object('name', coalesce(s.legal_name, o.name), 'trade_name', o.name, 'country', acc_org_country(o.id),
                     'address', coalesce(nullif(concat_ws('، ', s.building_no, s.street, s.district, s.city, s.postal_code), ''), o.address),
                     'cr_number', s.cr_number, 'tax_number', s.tax_number, 'tax_registered', s.tax_registered,
                     'tax_label_ar', c.tax_label_ar, 'tax_label_en', c.tax_label_en, 'tax_id_label_ar', c.tax_id_label_ar, 'tax_id_label_en', c.tax_id_label_en)
            from organizations o left join acc_settings s on s.org_id = o.id left join acc_countries c on c.code = acc_org_country(o.id) where o.id = inv.org_id),
    'paid', (select coalesce(sum(amount), 0) from payments where patient_id = inv.patient_id));
end $$;

-- الإعدادات تُعاد بدون التجزئة الداخلية
create or replace function public.acc_bootstrap(p_org uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text := acc_org_country(p_org);
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  perform acc_ensure(p_org);
  return jsonb_build_object(
    'country', (select to_jsonb(x) from acc_countries x where code = c),
    'country_code', c,
    'currency', acc_org_currency(p_org),
    'settings', (select to_jsonb(s) - 'last_hash' from acc_settings s where org_id = p_org),
    'accounts', (select coalesce(jsonb_agg(to_jsonb(a) order by a.code), '[]') from acc_accounts a where a.org_id = p_org),
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc), '[]') from acc_rules_for(p_org, 'sales') r)
          || (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc), '[]') from acc_rules_for(p_org, 'purchase') r)
          || (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc), '[]') from acc_rules_for(p_org, 'payroll') r),
    'errors', (select count(*) from acc_post_errors where org_id = p_org and not resolved));
end $$;

-- إعدادات الفرع تُقرأ عبر الدوال فقط (فيها تجزئة السلسلة)
drop policy if exists accs_read on public.acc_settings;
create policy accs_read on public.acc_settings for select using (acc_can(org_id));
revoke all on public.acc_settings from anon, authenticated;
grant select (org_id, tax_registered, tax_number, prices_include_tax, revenue_basis, lock_until, invoice_prefix, legal_name, cr_number, street, building_no, district, city, postal_code, additional_no, zatca_mode)
  on public.acc_settings to authenticated;
