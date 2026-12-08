-- v39: ZATCA المرحلة الثانية (الربط) — بيانات الربط، فئات الضريبة في الفاتورة الإلكترونية، الهوية الوطنية، دوال الخدمة
-- آمن لإعادة التشغيل

-- ١) فئة الضريبة وسبب الإعفاء في الفاتورة الإلكترونية (قابلة للتعديل لكل دولة)
alter table public.acc_rules add column if not exists einv_category text check (einv_category is null or einv_category in ('S','Z','E','O'));
alter table public.acc_rules add column if not exists einv_reason_code text check (char_length(einv_reason_code) <= 40);
alter table public.acc_rules add column if not exists einv_reason text check (char_length(einv_reason) <= 200);

-- السعودية: الخدمة الصحية الخاصة للمواطن نسبة صفر (VATEX-SA-HEA) وتتطلب رقم الهوية الوطنية، والأدوية صفر (VATEX-SA-35)
update public.acc_rules set einv_category = 'S' where country = 'SA' and org_id is null and code in ('VAT_STD','VAT_INPUT') and einv_category is null;
update public.acc_rules set treatment = 'zero', rate = 0, einv_category = 'Z', einv_reason_code = 'VATEX-SA-HEA', einv_reason = 'Private healthcare to citizen',
  name_ar = 'خدمات صحية خاصة لمواطن (صفر)', name_en = 'Private healthcare to citizen (0%)',
  reference = 'دليل الرعاية الصحية — الخدمات الصحية الخاصة للمواطن بنسبة صفر، رمز الإعفاء VATEX-SA-HEA ويشترط رقم الهوية الوطنية في الفاتورة', updated_at = now()
where country = 'SA' and org_id is null and code = 'VAT_CITIZEN_HEALTH'
  and not exists (select 1 from acc_lines l where l.rule_id = acc_rules.id);
update public.acc_rules set einv_category = 'Z', einv_reason_code = 'VATEX-SA-35', einv_reason = 'Medicines and medical equipment', updated_at = now()
where country = 'SA' and org_id is null and code = 'VAT_MED_ZERO' and einv_reason_code is null;

-- ٢) رقم الهوية الوطنية للمريض (مطلوب لإعفاء المواطن في الفاتورة الإلكترونية)
alter table public.patients add column if not exists national_id text check (national_id is null or national_id ~ '^[0-9]{10}$');

create or replace function public.patient_set_nationality(p_patient uuid, p_nationality text, p_verified boolean, p_national_id text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid; nat text := upper(nullif(trim(p_nationality), '')); nid text := nullif(regexp_replace(coalesce(p_national_id, ''), '\D', '', 'g'), ''); cit boolean;
begin
  if not can_see_patient(p_patient) then raise exception 'غير مصرح'; end if;
  if nat is not null and nat !~ '^[A-Z]{2}$' then raise exception 'رمز دولة غير صحيح'; end if;
  select org_id into o from patients where id = p_patient;
  cit := nat = acc_org_country(o);
  if nid is not null and nid !~ '^[0-9]{10}$' then raise exception 'رقم الهوية يجب أن يكون ١٠ أرقام'; end if;
  if cit and nid is not null and acc_org_country(o) = 'SA' and left(nid, 1) <> '1' then raise exception 'رقم الهوية الوطنية للمواطن السعودي يبدأ بالرقم ١'; end if;
  if p_verified and cit and nid is null then raise exception 'أدخل رقم الهوية الوطنية قبل تأكيد التحقق'; end if;
  update patients set nationality = nat, national_id = coalesce(nid, case when p_national_id is null then national_id end),
    id_verified_at = case when p_verified then coalesce(id_verified_at, now()) else null end,
    id_verified_by = case when p_verified then coalesce(id_verified_by, auth.uid()) else null end
  where id = p_patient;
  return jsonb_build_object('nationality', nat, 'citizen', cit, 'id_verified', p_verified, 'national_id', nid is not null);
end $$;
grant execute on function public.patient_set_nationality(uuid, text, boolean, text) to authenticated;
revoke execute on function public.patient_set_nationality(uuid, text, boolean, text) from anon, public;
drop function if exists public.patient_set_nationality(uuid, text, boolean);

-- ٣) ضرائب البند تحمل فئة الفاتورة الإلكترونية
create or replace function public.acc_line_taxes(p_org uuid, p_on date, p_kind text, p_net numeric, p_citizen boolean, p_verified boolean)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('rule_id', r.id, 'code', r.code, 'name_ar', r.name_ar, 'name_en', r.name_en, 'rate', r.rate,
           'treatment', r.treatment, 'account_key', r.account_key,
           'einv_category', coalesce(r.einv_category, case r.treatment when 'standard' then 'S' when 'zero' then 'Z' when 'exempt' then 'E' when 'out_of_scope' then 'O' else 'S' end),
           'einv_reason_code', r.einv_reason_code, 'einv_reason', r.einv_reason,
           'amount', case when r.treatment in ('standard','borne_by_state') then round(p_net * r.rate / 100, 2) else 0 end) order by r.grp), '[]')
  from acc_pick_rules(p_org, 'sales', p_on, p_kind, p_citizen, p_verified, null, 'customer') r;
$$;

-- ٤) حفظ الفاتورة: الضريبة تُقرّب على مستوى الفاتورة لكل قاعدة (كما تحسبها الهيئة)، والتحقق يتطلب رقم الهوية
create or replace function public.acc_invoice_save(p_org uuid, p_id uuid, p_patient uuid, p_plan uuid, p_lines jsonb, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices; p patients; cit boolean; ver boolean; ln jsonb; net numeric; tx jsonb; i int := 0;
  sub numeric := 0; tt numeric := 0; st numeric := 0; incl boolean; gross numeric; rate_sum numeric;
begin
  if not acc_can_bill(p_org) then raise exception 'غير مصرح'; end if;
  select * into p from patients where id = p_patient and org_id = p_org;
  if p.id is null or not can_see_patient(p_patient) then raise exception 'مريض غير صحيح'; end if;
  if p_plan is not null and not exists (select 1 from treatment_plans where id = p_plan and patient_id = p_patient) then raise exception 'خطة العلاج لا تخص هذا المريض'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 80 then raise exception 'أضف بنداً واحداً على الأقل'; end if;
  perform acc_ensure(p_org);
  cit := coalesce(p.nationality = acc_org_country(p_org), false);
  ver := p.id_verified_at is not null and (not cit or p.national_id is not null);
  select coalesce(prices_include_tax, false) into incl from acc_settings where org_id = p_org;
  if p_id is not null then
    select * into inv from acc_invoices where id = p_id and org_id = p_org;
    if inv.id is null then raise exception 'فاتورة غير موجودة'; end if;
    if inv.status <> 'draft' then raise exception 'لا يمكن تعديل فاتورة صادرة'; end if;
    delete from acc_invoice_lines where invoice_id = inv.id;
    update acc_invoices set patient_id = p_patient, plan_id = p_plan, note = p_note, customer_citizen = cit, customer_id_verified = ver where id = inv.id;
  else
    insert into acc_invoices (org_id, patient_id, plan_id, currency, customer_citizen, customer_id_verified, note)
    values (p_org, p_patient, p_plan, acc_org_currency(p_org), cit, ver, p_note) returning * into inv;
  end if;
  for ln in select * from jsonb_array_elements(p_lines) loop
    i := i + 1;
    gross := round(coalesce((ln->>'qty')::numeric, 1) * coalesce((ln->>'unit_price')::numeric, 0) - coalesce((ln->>'discount')::numeric, 0), 2);
    if gross < 0 then raise exception 'الخصم أكبر من قيمة البند'; end if;
    net := gross;
    if incl then
      select coalesce(sum(r.rate), 0) into rate_sum from acc_pick_rules(p_org, 'sales', current_date, coalesce(ln->>'kind', 'service'), cit, ver, null, 'customer') r where r.treatment = 'standard';
      net := round(gross * 100 / (100 + rate_sum), 2);
    end if;
    tx := acc_line_taxes(p_org, current_date, coalesce(ln->>'kind', 'service'), net, cit, ver);
    insert into acc_invoice_lines (invoice_id, position, description, kind, qty, unit_price, discount, net, taxes)
    values (inv.id, i, left(coalesce(nullif(trim(ln->>'description'), ''), '—'), 200), coalesce(ln->>'kind', 'service'),
            coalesce((ln->>'qty')::numeric, 1), coalesce((ln->>'unit_price')::numeric, 0), coalesce((ln->>'discount')::numeric, 0), net, tx);
    sub := sub + net;
  end loop;
  -- الضريبة لكل قاعدة = تقريب (مجموع الأساس × النسبة)
  select coalesce(sum(round(b * rt / 100, 2)) filter (where tr = 'standard'), 0), coalesce(sum(round(b * rt / 100, 2)) filter (where tr = 'borne_by_state'), 0)
    into tt, st
  from (select x->>'rule_id' rid, (x->>'rate')::numeric rt, x->>'treatment' tr, sum(l.net) b
        from acc_invoice_lines l cross join lateral jsonb_array_elements(l.taxes) x where l.invoice_id = inv.id group by 1, 2, 3) z;
  update acc_invoices set subtotal = sub, tax_total = tt, state_tax = st, total = sub + tt where id = inv.id;
  return acc_invoice_get(inv.id);
end $$;

-- ٥) الإصدار: الضريبة تُرحّل مجمّعة لكل قاعدة (تطابق الفاتورة الإلكترونية)
create or replace function public.acc_invoice_issue(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices; nno bigint; pref text; lines jsonb := '[]'; lr record; g record; rev_key text;
begin
  select * into inv from acc_invoices where id = p_id for update;
  if inv.id is null or not acc_can_bill(inv.org_id) then raise exception 'غير مصرح'; end if;
  if inv.status <> 'draft' then raise exception 'الفاتورة صادرة مسبقاً'; end if;
  if (select revenue_basis from acc_settings where org_id = inv.org_id) <> 'invoice' then raise exception 'فعّل «أساس الاستحقاق (الفواتير)» من إعدادات المحاسبة أولاً'; end if;
  update acc_settings set next_invoice_no = next_invoice_no + 1, updated_at = now() where org_id = inv.org_id returning next_invoice_no - 1, invoice_prefix into nno, pref;
  lines := lines || jsonb_build_array(jsonb_build_object('key', 'receivable', 'debit', inv.total, 'patient_id', inv.patient_id, 'note', 'فاتورة'));
  for lr in select * from acc_invoice_lines where invoice_id = inv.id loop
    rev_key := case lr.kind when 'medicine' then 'revenue_medicine' when 'product' then 'revenue_product' when 'equipment' then 'revenue_product' else 'revenue_service' end;
    lines := lines || jsonb_build_array(jsonb_build_object('key', rev_key, 'credit', lr.net, 'note', left(lr.description, 200)));
  end loop;
  for g in select x->>'rule_id' rid, x->>'account_key' akey, x->>'name_ar' nm, (x->>'rate')::numeric rt, x->>'treatment' tr, sum(l.net) b
           from acc_invoice_lines l cross join lateral jsonb_array_elements(l.taxes) x where l.invoice_id = inv.id group by 1, 2, 3, 4, 5 loop
    if g.tr = 'standard' and round(g.b * g.rt / 100, 2) > 0 then
      lines := lines || jsonb_build_array(jsonb_build_object('key', g.akey, 'credit', round(g.b * g.rt / 100, 2), 'rule_id', g.rid, 'tax_base', g.b));
    elsif g.tr = 'borne_by_state' and round(g.b * g.rt / 100, 2) > 0 then
      lines := lines || jsonb_build_array(jsonb_build_object('key', 'tax_state_receivable', 'debit', round(g.b * g.rt / 100, 2), 'rule_id', g.rid, 'note', g.nm),
                                          jsonb_build_object('key', g.akey, 'credit', round(g.b * g.rt / 100, 2), 'rule_id', g.rid, 'tax_base', g.b));
    end if;
  end loop;
  update acc_invoices set status = 'issued', number = pref || '-' || lpad(nno::text, 6, '0'), issue_date = current_date, issued_at = now() where id = inv.id;
  perform acc_post(inv.org_id, current_date, 'invoice', inv.id, 'فاتورة ' || pref || '-' || lpad(nno::text, 6, '0'), lines);
  return acc_invoice_get(inv.id);
end $$;

-- ٦) بيانات الربط (للخادم فقط: لا يصل إليها المتصفح أبداً)
create table if not exists public.zatca_egs (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  env text not null check (env in ('sandbox','simulation','production')),
  status text not null default 'new' check (status in ('new','compliance','active','failed')),
  private_key text,
  csr text,
  compliance_token text, compliance_secret text, compliance_request_id text,
  production_token text, production_secret text,
  cert_b64 text,
  checks jsonb,
  error text,
  onboarded_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.zatca_egs enable row level security;
revoke all on public.zatca_egs from anon, authenticated, public;

alter table public.acc_settings add column if not exists zatca_lock_at timestamptz;

-- الإصدار يحدد العدّاد فقط؛ التجزئة السابقة PIH تُحدد عند التوقيع بالترتيب
create or replace function public.acc_invoice_chain() returns trigger
language plpgsql security definer set search_path = public as $$
declare s acc_settings;
begin
  if new.status = 'issued' and (tg_op = 'INSERT' or old.status is distinct from 'issued') and new.icv is null then
    update acc_settings set icv = icv + 1, updated_at = now() where org_id = new.org_id returning * into s;
    new.icv := s.icv;
    new.zatca_status := case when s.zatca_mode = 'off' then 'none' else 'pending' end;
  end if;
  return new;
end $$;

-- صلاحية تشغيل الإرسال: من يصدر الفواتير
create or replace function public.zatca_can(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$ select acc_can_bill(p_org); $$;
grant execute on function public.zatca_can(uuid) to authenticated;
revoke execute on function public.zatca_can(uuid) from anon, public;

-- حالة الربط للواجهة (بدون أسرار)
create or replace function public.zatca_status(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can_bill(p_org) then raise exception 'غير مصرح'; end if;
  return jsonb_build_object(
    'mode', (select zatca_mode from acc_settings where org_id = p_org),
    'egs', (select jsonb_build_object('env', env, 'status', status, 'onboarded_at', onboarded_at, 'error', error, 'checks', checks) from zatca_egs where org_id = p_org),
    'counts', (select coalesce(jsonb_object_agg(zatca_status, n), '{}') from (select zatca_status, count(*) n from acc_invoices where org_id = p_org and status = 'issued' group by 1) z),
    'recent', (select coalesce(jsonb_agg(x order by x.icv desc), '[]') from (
        select id, number, kind, icv, zatca_status, zatca_at, zatca_resp->'validationResults' as results
        from acc_invoices where org_id = p_org and zatca_status in ('rejected','error','warning') order by icv desc limit 10) x));
end $$;
grant execute on function public.zatca_status(uuid) to authenticated;
revoke execute on function public.zatca_status(uuid) from anon, public;

-- إيقاف الربط (يبقى السجل، ولا تُرسل فواتير جديدة)
create or replace function public.zatca_disable(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  update acc_settings set zatca_mode = 'off', updated_at = now() where org_id = p_org;
end $$;
grant execute on function public.zatca_disable(uuid) to authenticated;
revoke execute on function public.zatca_disable(uuid) from anon, public;

-- ===== دوال الخادم (Edge Function بمفتاح الخدمة فقط) =====
create or replace function public.zatca_lock(p_org uuid) returns boolean
language sql security definer set search_path = public as $$
  update acc_settings set zatca_lock_at = now() where org_id = p_org and (zatca_lock_at is null or zatca_lock_at < now() - interval '3 minutes') returning true;
$$;
create or replace function public.zatca_unlock(p_org uuid) returns void
language sql security definer set search_path = public as $$ update acc_settings set zatca_lock_at = null where org_id = p_org; $$;

-- الفاتورة التالية للتوقيع مع كل بياناتها
create or replace function public.zatca_next(p_org uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when i.id is null then null else jsonb_build_object(
    'id', i.id, 'kind', i.kind, 'number', i.number, 'uuid', i.uuid, 'icv', i.icv, 'issued_at', i.issued_at, 'total', i.total, 'tax_total', i.tax_total,
    'ref', (select jsonb_build_object('number', r.number) from acc_invoices r where r.id = i.ref_invoice_id), 'reason', i.ref_reason,
    'patient', (select jsonb_build_object('full_name', p.full_name, 'national_id', p.national_id) from patients p where p.id = i.patient_id),
    'lines', (select jsonb_agg(jsonb_build_object('description', l.description, 'qty', l.qty, 'net', l.net, 'taxes', l.taxes) order by l.position) from acc_invoice_lines l where l.invoice_id = i.id),
    'last_hash', s.last_hash) end
  from acc_settings s left join lateral (
    select * from acc_invoices x where x.org_id = p_org and x.status = 'issued' and x.zatca_status = 'pending' and x.inv_hash is null order by x.icv limit 1) i on true
  where s.org_id = p_org;
$$;

create or replace function public.zatca_store_signed(p_inv uuid, p_pih text, p_hash text, p_qr text, p_xml text) returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  update acc_invoices set pih = p_pih, inv_hash = p_hash, qr = p_qr, signed_xml = p_xml where id = p_inv and inv_hash is null returning org_id into o;
  if o is null then raise exception 'already signed'; end if;
  update acc_settings set last_hash = p_hash, updated_at = now() where org_id = o;
end $$;

create or replace function public.zatca_store_result(p_inv uuid, p_status text, p_resp jsonb) returns void
language sql security definer set search_path = public as $$
  update acc_invoices set zatca_status = p_status, zatca_resp = p_resp, zatca_at = now() where id = p_inv;
$$;

-- ربط ناجح: كل جهاز جديد يبدأ سلسلته من القيمة الأولى المعتمدة
create or replace function public.zatca_activate(p_org uuid, p_env text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update acc_settings set zatca_mode = p_env, updated_at = now(),
    last_hash = 'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ=='
  where org_id = p_org;
end $$;

revoke execute on function public.zatca_lock(uuid), public.zatca_unlock(uuid), public.zatca_next(uuid), public.zatca_store_signed(uuid, text, text, text, text),
  public.zatca_store_result(uuid, text, jsonb), public.zatca_activate(uuid, text) from anon, authenticated, public;
grant execute on function public.zatca_lock(uuid), public.zatca_unlock(uuid), public.zatca_next(uuid), public.zatca_store_signed(uuid, text, text, text, text),
  public.zatca_store_result(uuid, text, jsonb), public.zatca_activate(uuid, text) to service_role;
grant all on public.zatca_egs to service_role;

-- الإعدادات المعروضة تشمل وضع الربط
grant select (zatca_mode) on public.acc_settings to authenticated;
