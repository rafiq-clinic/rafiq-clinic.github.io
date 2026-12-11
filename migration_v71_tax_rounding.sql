alter table public.acc_invoices add column if not exists prices_incl boolean;
alter table public.acc_invoices add column if not exists rounding numeric(14,2) not null default 0;
drop function if exists public.acc_invoice_save(uuid, uuid, uuid, uuid, jsonb, text);
create or replace function public.acc_invoice_save(p_org uuid, p_id uuid, p_patient uuid, p_plan uuid, p_lines jsonb, p_note text default null, p_incl boolean default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices; p patients; cit boolean; ver boolean; ln jsonb; net numeric; tx jsonb; i int := 0;
  sub numeric := 0; tt numeric := 0; st numeric := 0; incl boolean; reg boolean; gross numeric; gsum numeric := 0; rate_sum numeric; rnd numeric := 0;
begin
  if not acc_can_bill(p_org) then raise exception 'غير مصرح'; end if;
  select * into p from patients where id = p_patient and org_id = p_org;
  if p.id is null or not can_see_patient(p_patient) then raise exception 'مريض غير صحيح'; end if;
  if p_plan is not null and not exists (select 1 from treatment_plans where id = p_plan and patient_id = p_patient) then raise exception 'خطة العلاج لا تخص هذا المريض'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 80 then raise exception 'أضف بنداً واحداً على الأقل'; end if;
  perform acc_ensure(p_org);
  cit := coalesce(p.nationality = acc_org_country(p_org), false);
  ver := p.id_verified_at is not null and (not cit or p.national_id is not null);
  select coalesce(prices_include_tax, false), coalesce(tax_registered, false) into incl, reg from acc_settings where org_id = p_org;
  if p_id is not null then
    select * into inv from acc_invoices where id = p_id and org_id = p_org;
    if inv.id is null then raise exception 'فاتورة غير موجودة'; end if;
    if inv.status <> 'draft' then raise exception 'لا يمكن تعديل فاتورة صادرة'; end if;
    incl := coalesce(p_incl, inv.prices_incl, incl);
    delete from acc_invoice_lines where invoice_id = inv.id;
    update acc_invoices set patient_id = p_patient, plan_id = p_plan, note = p_note, customer_citizen = cit, customer_id_verified = ver where id = inv.id;
  else
    incl := coalesce(p_incl, incl);
    insert into acc_invoices (org_id, patient_id, plan_id, currency, customer_citizen, customer_id_verified, note)
    values (p_org, p_patient, p_plan, acc_org_currency(p_org), cit, ver, p_note) returning * into inv;
  end if;
  for ln in select * from jsonb_array_elements(p_lines) loop
    i := i + 1;
    gross := round(coalesce((ln->>'qty')::numeric, 1) * coalesce((ln->>'unit_price')::numeric, 0) - coalesce((ln->>'discount')::numeric, 0), 2);
    if gross < 0 then raise exception 'الخصم أكبر من قيمة البند'; end if;
    gsum := gsum + gross;
    net := gross;
    if not reg then
      tx := '[]'::jsonb;   -- المنشأة غير مسجلة ضريبياً: لا تُحصَّل ضريبة
    else
      if incl then
        select coalesce(sum(r.rate), 0) into rate_sum from acc_pick_rules(p_org, 'sales', current_date, coalesce(ln->>'kind', 'service'), cit, ver, null, 'customer') r where r.treatment = 'standard';
        net := round(gross * 100 / (100 + rate_sum), 2);
      end if;
      tx := acc_line_taxes(p_org, current_date, coalesce(ln->>'kind', 'service'), net, cit, ver);
    end if;
    insert into acc_invoice_lines (invoice_id, position, description, kind, qty, unit_price, discount, net, taxes)
    values (inv.id, i, left(coalesce(nullif(trim(ln->>'description'), ''), '—'), 200), coalesce(ln->>'kind', 'service'),
            coalesce((ln->>'qty')::numeric, 1), coalesce((ln->>'unit_price')::numeric, 0), coalesce((ln->>'discount')::numeric, 0), net, tx);
    sub := sub + net;
  end loop;
  select coalesce(sum(round(b * rt / 100, 2)) filter (where tr = 'standard'), 0), coalesce(sum(round(b * rt / 100, 2)) filter (where tr = 'borne_by_state'), 0)
    into tt, st
  from (select x->>'rule_id' rid, (x->>'rate')::numeric rt, x->>'treatment' tr, sum(l.net) b
        from acc_invoice_lines l cross join lateral jsonb_array_elements(l.taxes) x where l.invoice_id = inv.id group by 1, 2, 3) z;
  -- الأسعار شاملة الضريبة: فرق التقريب (هللات) يجعل المستحق = مجموع الأسعار تماماً
  if reg and incl then
    rnd := gsum - (sub + tt);
    if abs(rnd) > least(1, 0.01 * i + 0.01) then rnd := 0; end if;
  end if;
  update acc_invoices set subtotal = sub, tax_total = tt, state_tax = st, rounding = rnd, prices_incl = incl, total = sub + tt + rnd where id = inv.id;
  return acc_invoice_get(inv.id);
end $$;
revoke all on function public.acc_invoice_save(uuid, uuid, uuid, uuid, jsonb, text, boolean) from public, anon;
grant execute on function public.acc_invoice_save(uuid, uuid, uuid, uuid, jsonb, text, boolean) to authenticated;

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
  if coalesce(inv.rounding, 0) > 0 then lines := lines || jsonb_build_array(jsonb_build_object('key', 'revenue_other', 'credit', inv.rounding, 'note', 'فرق تقريب'));
  elsif coalesce(inv.rounding, 0) < 0 then lines := lines || jsonb_build_array(jsonb_build_object('key', 'revenue_other', 'debit', -inv.rounding, 'note', 'فرق تقريب')); end if;
  update acc_invoices set status = 'issued', number = pref || '-' || lpad(nno::text, 6, '0'), issue_date = current_date, issued_at = now() where id = inv.id;
  perform acc_post(inv.org_id, current_date, 'invoice', inv.id, 'فاتورة ' || pref || '-' || lpad(nno::text, 6, '0'), lines);
  return acc_invoice_get(inv.id);
end $$;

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
  insert into acc_invoices (org_id, patient_id, plan_id, currency, customer_citizen, customer_id_verified, subtotal, discount, tax_total, state_tax, total, rounding, prices_incl, note,
                            kind, ref_invoice_id, ref_reason, number)
  values (inv.org_id, inv.patient_id, inv.plan_id, inv.currency, inv.customer_citizen, inv.customer_id_verified, inv.subtotal, inv.discount, inv.tax_total, inv.state_tax, inv.total, inv.rounding, inv.prices_incl,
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

create or replace function public.zatca_next(p_org uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when i.id is null then null else jsonb_build_object(
    'id', i.id, 'kind', i.kind, 'number', i.number, 'uuid', i.uuid, 'icv', i.icv, 'issued_at', i.issued_at, 'total', i.total, 'tax_total', i.tax_total, 'rounding', i.rounding,
    'ref', (select jsonb_build_object('number', r.number) from acc_invoices r where r.id = i.ref_invoice_id), 'reason', i.ref_reason,
    'patient', (select jsonb_build_object('full_name', p.full_name, 'national_id', p.national_id) from patients p where p.id = i.patient_id),
    'lines', (select jsonb_agg(jsonb_build_object('description', l.description, 'qty', l.qty, 'net', l.net, 'taxes', l.taxes) order by l.position) from acc_invoice_lines l where l.invoice_id = i.id),
    'last_hash', s.last_hash) end
  from acc_settings s left join lateral (
    select * from acc_invoices x where x.org_id = p_org and x.status = 'issued' and x.zatca_status = 'pending' and x.inv_hash is null order by x.icv limit 1) i on true
  where s.org_id = p_org;
$$;

select 'v71 ok';
