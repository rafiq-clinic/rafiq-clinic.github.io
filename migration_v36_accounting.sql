-- v36: المحاسبة الكاملة (قيد مزدوج) مع محرك قواعد مرن لكل دولة
-- آمن لإعادة التشغيل. القوانين بيانات تُدار من الواجهة، لا تحتاج برمجة عند إضافة دولة.
--
-- المكونات:
--   ١) الدول وقواعدها: acc_countries، acc_rules (ضريبة مبيعات/مشتريات، تأمينات الموظف/صاحب العمل)
--   ٢) دليل الحسابات: قوالب acc_chart_tpl تُنسخ لكل فرع في acc_accounts
--   ٣) القيود: acc_entries + acc_lines، تُكتب عبر acc_post فقط (تتحقق من التوازن والإقفال)
--   ٤) ترحيل تلقائي: الدفعات، المصروفات، الفواتير، مسير الرواتب المعتمد
--   ٥) التقارير: ميزان المراجعة، الأرباح والخسائر، الميزانية، الإقرار الضريبي، الذمم، تجميع الشركة

-- ===================================================================================
-- صلاحيات
-- ===================================================================================
create or replace function public.acc_can(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select has_role(p_org, 'admin')
      or coalesce(company_roles(org_company(p_org)) && array['owner','ceo','cfo','finance','accounting'], false);
$$;
create or replace function public.acc_can_company(p_company uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(company_roles(p_company) && array['owner','ceo','cfo','finance','accounting'], false);
$$;
revoke all on function public.acc_can(uuid), public.acc_can_company(uuid) from public;
grant execute on function public.acc_can(uuid), public.acc_can_company(uuid) to authenticated;

-- ===================================================================================
-- ١) الدول والقواعد
-- ===================================================================================
create table if not exists public.acc_countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  name_ar text not null check (char_length(name_ar) between 2 and 60),
  name_en text not null check (char_length(name_en) between 2 and 60),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  tax_label_ar text not null default 'ضريبة القيمة المضافة',
  tax_label_en text not null default 'VAT',
  tax_id_label_ar text not null default 'الرقم الضريبي',
  tax_id_label_en text not null default 'Tax number',
  social_label_ar text not null default 'التأمينات الاجتماعية',
  social_label_en text not null default 'Social insurance',
  fiscal_start_month smallint not null default 1 check (fiscal_start_month between 1 and 12),
  citizen_label_ar text not null default 'مواطن',
  citizen_label_en text not null default 'Citizen',
  notes text check (char_length(notes) <= 2000),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- كل قاعدة = بند واحد قابل للإضافة والحذف والتعديل.
--  domain:    sales (على فواتير المرضى) | purchase (على المصروفات) | payroll (على الرواتب)
--  party:     sales → customer | purchase → vendor | payroll → employee (يُخصم) أو employer (تكلفة على المنشأة)
--  grp:       القواعد في نفس المجموعة بدائل (تُختار الأعلى أولوية المطابقة)، والمجموعات المختلفة تتراكم
--  treatment: standard (تُحصّل) | zero (صفر) | exempt (معفاة) | borne_by_state (تتحملها الدولة، لا يدفعها المريض)
--             | out_of_scope | contribution (للرواتب)
--  الشروط (null = أي قيمة): cond_citizen، cond_id_verified، cond_kinds (نوع البند)، cond_track (مسار التأمين)
create table if not exists public.acc_rules (
  id uuid primary key default gen_random_uuid(),
  country text not null references public.acc_countries(code) on delete cascade,
  org_id uuid references public.organizations(id) on delete cascade,   -- قاعدة خاصة بفرع (تُلغي قاعدة الدولة بنفس الرمز)
  code text not null check (code ~ '^[A-Z0-9_]{2,40}$'),
  name_ar text not null check (char_length(name_ar) between 2 and 80),
  name_en text not null check (char_length(name_en) between 2 and 80),
  domain text not null check (domain in ('sales','purchase','payroll')),
  party text not null check (party in ('customer','vendor','employee','employer')),
  grp text not null default 'MAIN' check (grp ~ '^[A-Z0-9_]{1,30}$'),
  treatment text not null check (treatment in ('standard','zero','exempt','borne_by_state','out_of_scope','contribution')),
  rate numeric(7,4) not null default 0 check (rate >= 0 and rate <= 100),
  base text not null default 'line' check (base in ('line','gross','basic','basic_housing')),
  wage_ceiling numeric(12,2) check (wage_ceiling is null or wage_ceiling > 0),
  cond_citizen boolean,
  cond_id_verified boolean,
  cond_kinds text[] check (cond_kinds is null or cond_kinds <@ array['service','medicine','equipment','product','other']::text[]),
  cond_track text check (cond_track is null or char_length(cond_track) <= 20),
  priority int not null default 100,
  account_key text not null check (account_key ~ '^[a-z_]{2,40}$'),
  expense_key text check (expense_key is null or expense_key ~ '^[a-z_]{2,40}$'),
  effective_from date not null default date '2000-01-01',
  effective_to date,
  reference text check (char_length(reference) <= 300),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_to is null or effective_to > effective_from),
  check ((domain = 'sales' and party = 'customer') or (domain = 'purchase' and party = 'vendor') or (domain = 'payroll' and party in ('employee','employer')))
);
create unique index if not exists acc_rules_uniq on public.acc_rules (country, coalesce(org_id, '00000000-0000-0000-0000-000000000000'::uuid), code, effective_from);
create index if not exists acc_rules_lookup on public.acc_rules (country, domain, active);

alter table public.acc_countries enable row level security;
alter table public.acc_rules enable row level security;
drop policy if exists accc_read on public.acc_countries;
drop policy if exists accr_read on public.acc_rules;
create policy accc_read on public.acc_countries for select using (auth.uid() is not null);
create policy accr_read on public.acc_rules for select using (auth.uid() is not null and (org_id is null or acc_can(org_id) or is_member(org_id)));
revoke insert, update, delete on public.acc_countries, public.acc_rules from anon, authenticated;
grant select on public.acc_countries, public.acc_rules to authenticated;

-- دولة الفرع (افتراضي السعودية إن لم تُحدد)
create or replace function public.acc_org_country(p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(upper(trim(country)), ''), 'SA') from organizations where id = p_org;
$$;

-- القواعد السارية لفرع في تاريخ معيّن: قاعدة الفرع تحل محل قاعدة الدولة بنفس الرمز
create or replace function public.acc_rules_for(p_org uuid, p_domain text, p_on date default current_date)
returns setof public.acc_rules
language sql stable security definer set search_path = public as $$
  select r.* from acc_rules r
  where r.country = acc_org_country(p_org) and r.domain = p_domain
    and (r.org_id is null or r.org_id = p_org)
    and r.effective_from <= p_on and (r.effective_to is null or r.effective_to > p_on)
    and not exists (select 1 from acc_rules o where o.org_id = p_org and r.org_id is null and o.code = r.code and o.domain = r.domain
                    and o.effective_from <= p_on and (o.effective_to is null or o.effective_to > p_on))
    and r.active;
$$;

-- اختيار قواعد بند واحد: لكل مجموعة، أعلى أولوية تطابق شروطها
create or replace function public.acc_pick_rules(p_org uuid, p_domain text, p_on date, p_kind text, p_citizen boolean, p_id_verified boolean, p_track text default null, p_party text default null)
returns setof public.acc_rules
language sql stable security definer set search_path = public as $$
  select distinct on (r.grp, r.party) r.* from acc_rules_for(p_org, p_domain, p_on) r
  where (r.cond_citizen is null or r.cond_citizen = coalesce(p_citizen, false))
    and (r.cond_id_verified is null or r.cond_id_verified = coalesce(p_id_verified, false))
    and (r.cond_kinds is null or coalesce(p_kind, 'service') = any(r.cond_kinds))
    and (r.cond_track is null or r.cond_track = coalesce(p_track, 'default'))
    and (p_party is null or r.party = p_party)
  order by r.grp, r.party, r.priority desc, (r.org_id is not null) desc, r.effective_from desc;
$$;

-- ===================================================================================
-- ٢) دليل الحسابات
-- ===================================================================================
create table if not exists public.acc_chart_tpl (
  country text not null default '*',          -- '*' = القالب العام لكل الدول
  code text not null check (code ~ '^[0-9]{3,8}$'),
  name_ar text not null, name_en text not null,
  type text not null check (type in ('asset','liability','equity','revenue','expense')),
  parent_code text,
  key text check (key is null or key ~ '^[a-z_]{2,40}$'),
  primary key (country, code)
);
alter table public.acc_chart_tpl enable row level security;
drop policy if exists acct_read on public.acc_chart_tpl;
create policy acct_read on public.acc_chart_tpl for select using (auth.uid() is not null);
revoke insert, update, delete on public.acc_chart_tpl from anon, authenticated;
grant select on public.acc_chart_tpl to authenticated;

create table if not exists public.acc_accounts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null check (code ~ '^[0-9]{3,8}$'),
  name_ar text not null check (char_length(name_ar) between 2 and 80),
  name_en text not null check (char_length(name_en) between 2 and 80),
  type text not null check (type in ('asset','liability','equity','revenue','expense')),
  parent_code text,
  key text check (key is null or key ~ '^[a-z_]{2,40}$'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, code)
);
create unique index if not exists acc_accounts_key on public.acc_accounts (org_id, key) where key is not null;

create table if not exists public.acc_settings (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  tax_registered boolean not null default false,
  tax_number text check (char_length(tax_number) <= 30),
  prices_include_tax boolean not null default false,
  -- cash: الإيراد يُسجّل عند استلام الدفعة (أبسط، للعيادات غير المسجلة ضريبياً)
  -- invoice: الإيراد عند إصدار الفاتورة والدفعات تسدد الذمم (مطلوب عند التسجيل الضريبي)
  revenue_basis text not null default 'cash' check (revenue_basis in ('cash','invoice')),
  lock_until date,
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9-]{1,10}$'),
  next_invoice_no bigint not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.acc_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  no bigint generated always as identity,
  entry_date date not null,
  source text not null check (source in ('manual','payment','expense','invoice','payroll','opening','reversal')),
  source_id uuid,
  memo text check (char_length(memo) <= 300),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  reversal_of uuid references public.acc_entries(id),
  reversed_by uuid references public.acc_entries(id),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists acc_entries_org_date on public.acc_entries (org_id, entry_date);
create unique index if not exists acc_entries_source on public.acc_entries (org_id, source, source_id) where source_id is not null and reversal_of is null and reversed_by is null;

create table if not exists public.acc_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.acc_entries(id) on delete cascade,
  org_id uuid not null,
  account_id uuid not null references public.acc_accounts(id),
  debit numeric(14,2) not null default 0 check (debit >= 0),
  credit numeric(14,2) not null default 0 check (credit >= 0),
  patient_id uuid references public.patients(id) on delete set null,
  rule_id uuid references public.acc_rules(id) on delete set null,
  tax_base numeric(14,2),          -- مبلغ الأساس الخاضع للقاعدة (للإقرار الضريبي)
  note text check (char_length(note) <= 200),
  check ((debit > 0 and credit = 0) or (credit > 0 and debit = 0))
);
create index if not exists acc_lines_acct on public.acc_lines (account_id);
create index if not exists acc_lines_entry on public.acc_lines (entry_id);
create index if not exists acc_lines_patient on public.acc_lines (patient_id) where patient_id is not null;

create table if not exists public.acc_post_errors (
  id uuid primary key default gen_random_uuid(),
  org_id uuid, source text, source_id uuid, error text, at timestamptz not null default now(), resolved boolean not null default false
);

alter table public.acc_accounts enable row level security;
alter table public.acc_settings enable row level security;
alter table public.acc_entries enable row level security;
alter table public.acc_lines enable row level security;
alter table public.acc_post_errors enable row level security;
drop policy if exists acca_read on public.acc_accounts;
drop policy if exists accs_read on public.acc_settings;
drop policy if exists acce_read on public.acc_entries;
drop policy if exists accl_read on public.acc_lines;
drop policy if exists acpe_read on public.acc_post_errors;
create policy acca_read on public.acc_accounts for select using (acc_can(org_id));
create policy accs_read on public.acc_settings for select using (acc_can(org_id) or is_member(org_id));
create policy acce_read on public.acc_entries for select using (acc_can(org_id));
create policy accl_read on public.acc_lines for select using (acc_can(org_id));
create policy acpe_read on public.acc_post_errors for select using (acc_can(org_id) or is_platform_admin());
revoke insert, update, delete on public.acc_accounts, public.acc_settings, public.acc_entries, public.acc_lines, public.acc_post_errors from anon, authenticated;
grant select on public.acc_accounts, public.acc_settings, public.acc_entries, public.acc_lines, public.acc_post_errors to authenticated;

-- عملة الفرع من ملف الدولة
create or replace function public.acc_org_currency(p_org uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select currency from acc_countries where code = acc_org_country(p_org)), 'SAR');
$$;

-- تجهيز دفاتر الفرع أول مرة: نسخ قالب الدولة (أو العام) + الإعدادات
create or replace function public.acc_ensure(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c text := acc_org_country(p_org);
begin
  if exists (select 1 from acc_accounts where org_id = p_org) then
    -- حسابات جديدة أُضيفت للقالب لاحقاً
    insert into acc_accounts (org_id, code, name_ar, name_en, type, parent_code, key)
    select p_org, t.code, t.name_ar, t.name_en, t.type, t.parent_code, t.key
    from acc_chart_tpl t where t.country in ('*', c)
      and not exists (select 1 from acc_accounts a where a.org_id = p_org and (a.code = t.code or (t.key is not null and a.key = t.key)))
      and not exists (select 1 from acc_chart_tpl t2 where t2.country = c and t.country = '*' and t2.code = t.code)
    on conflict do nothing;
  else
    insert into acc_accounts (org_id, code, name_ar, name_en, type, parent_code, key)
    select p_org, t.code, t.name_ar, t.name_en, t.type, t.parent_code, t.key
    from acc_chart_tpl t where t.country = c
    union all
    select p_org, t.code, t.name_ar, t.name_en, t.type, t.parent_code, t.key
    from acc_chart_tpl t where t.country = '*' and not exists (select 1 from acc_chart_tpl t2 where t2.country = c and (t2.code = t.code or t2.key = t.key))
    on conflict do nothing;
  end if;
  insert into acc_settings (org_id) values (p_org) on conflict do nothing;
end $$;

create or replace function public.acc_acct(p_org uuid, p_key text) returns uuid
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select id into a from acc_accounts where org_id = p_org and key = p_key;
  if a is null then perform acc_ensure(p_org); select id into a from acc_accounts where org_id = p_org and key = p_key; end if;
  if a is null then raise exception 'حساب غير معرّف: %', p_key; end if;
  return a;
end $$;

-- ===================================================================================
-- ٣) كتابة القيود: المدخل الوحيد
--   p_lines: [{ "key": "cash" | "account_id": uuid, "debit": n, "credit": n, "patient_id", "rule_id", "tax_base", "note" }]
-- ===================================================================================
create or replace function public.acc_post(p_org uuid, p_date date, p_source text, p_source_id uuid, p_memo text, p_lines jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare e uuid; ln jsonb; d numeric := 0; c numeric := 0; lk date; acct uuid; n int := 0;
begin
  perform acc_ensure(p_org);
  select lock_until into lk from acc_settings where org_id = p_org;
  if lk is not null and p_date <= lk then raise exception 'الفترة مقفلة حتى %', lk; end if;
  for ln in select * from jsonb_array_elements(p_lines) loop
    d := d + round(coalesce((ln->>'debit')::numeric, 0), 2); c := c + round(coalesce((ln->>'credit')::numeric, 0), 2);
  end loop;
  if d <> c then raise exception 'القيد غير متوازن: مدين % ≠ دائن %', d, c; end if;
  if d = 0 then return null; end if;
  insert into acc_entries (org_id, entry_date, source, source_id, memo, currency)
  values (p_org, p_date, p_source, p_source_id, left(p_memo, 300), acc_org_currency(p_org)) returning id into e;
  for ln in select * from jsonb_array_elements(p_lines) loop
    if round(coalesce((ln->>'debit')::numeric, 0), 2) = 0 and round(coalesce((ln->>'credit')::numeric, 0), 2) = 0 then continue; end if;
    if ln ? 'account_id' then
      select id into acct from acc_accounts where id = (ln->>'account_id')::uuid and org_id = p_org and active;
      if acct is null then raise exception 'حساب غير صحيح'; end if;
    else acct := acc_acct(p_org, ln->>'key'); end if;
    insert into acc_lines (entry_id, org_id, account_id, debit, credit, patient_id, rule_id, tax_base, note)
    values (e, p_org, acct, round(coalesce((ln->>'debit')::numeric, 0), 2), round(coalesce((ln->>'credit')::numeric, 0), 2),
            nullif(ln->>'patient_id', '')::uuid, nullif(ln->>'rule_id', '')::uuid, (ln->>'tax_base')::numeric, left(ln->>'note', 200));
    n := n + 1;
  end loop;
  if n < 2 then raise exception 'القيد يحتاج سطرين على الأقل'; end if;
  return e;
end $$;

-- عكس قيد (بتاريخ اليوم حتى لا تُمس الفترات المقفلة)
create or replace function public.acc_reverse(p_entry uuid, p_memo text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare x acc_entries; r uuid;
begin
  select * into x from acc_entries where id = p_entry;
  if x.id is null or x.reversed_by is not null then return null; end if;
  insert into acc_entries (org_id, entry_date, source, source_id, memo, currency, reversal_of)
  values (x.org_id, greatest(current_date, coalesce((select lock_until + 1 from acc_settings where org_id = x.org_id), current_date)),
          'reversal', x.source_id, coalesce(p_memo, 'عكس القيد ' || x.no), x.currency, x.id) returning id into r;
  insert into acc_lines (entry_id, org_id, account_id, debit, credit, patient_id, rule_id, tax_base, note)
  select r, org_id, account_id, credit, debit, patient_id, rule_id, case when tax_base is null then null else -tax_base end, note from acc_lines where entry_id = x.id;
  update acc_entries set reversed_by = r where id = x.id;
  return r;
end $$;

create or replace function public.acc_reverse_source(p_org uuid, p_source text, p_source_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e uuid;
begin
  for e in select id from acc_entries where org_id = p_org and source = p_source and source_id = p_source_id and reversed_by is null and reversal_of is null loop
    perform acc_reverse(e);
  end loop;
end $$;

-- تسجيل الخطأ بدل إيقاف عمل العيادة
create or replace function public.acc_log_error(p_org uuid, p_source text, p_id uuid, p_err text) returns void
language sql security definer set search_path = public as $$
  insert into acc_post_errors (org_id, source, source_id, error) values (p_org, p_source, p_id, left(p_err, 500));
$$;

revoke all on function public.acc_post(uuid, date, text, uuid, text, jsonb), public.acc_reverse(uuid, text), public.acc_reverse_source(uuid, text, uuid),
  public.acc_ensure(uuid), public.acc_acct(uuid, text), public.acc_log_error(uuid, text, uuid, text) from public, anon, authenticated;

-- ===================================================================================
-- ٤-أ) جنسية المريض والتحقق من الهوية
-- ===================================================================================
alter table public.patients add column if not exists nationality text check (nationality is null or nationality ~ '^[A-Z]{2}$');
alter table public.patients add column if not exists id_verified_at timestamptz;
alter table public.patients add column if not exists id_verified_by uuid references auth.users(id);

create or replace function public.patient_set_nationality(p_patient uuid, p_nationality text, p_verified boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if not can_see_patient(p_patient) then raise exception 'غير مصرح'; end if;
  if p_nationality is not null and upper(p_nationality) !~ '^[A-Z]{2}$' then raise exception 'رمز دولة غير صحيح'; end if;
  update patients set nationality = upper(nullif(trim(p_nationality), '')),
    id_verified_at = case when p_verified then coalesce(id_verified_at, now()) else null end,
    id_verified_by = case when p_verified then coalesce(id_verified_by, auth.uid()) else null end
  where id = p_patient returning org_id into o;
  return jsonb_build_object('nationality', upper(nullif(trim(p_nationality), '')), 'citizen', upper(p_nationality) = acc_org_country(o), 'id_verified', p_verified);
end $$;
grant execute on function public.patient_set_nationality(uuid, text, boolean) to authenticated;

-- ===================================================================================
-- ٤-ب) الفواتير
-- ===================================================================================
create table if not exists public.acc_invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete restrict,
  plan_id uuid references public.treatment_plans(id) on delete set null,
  number text,
  status text not null default 'draft' check (status in ('draft','issued','void')),
  issue_date date,
  currency text not null,
  customer_citizen boolean not null default false,
  customer_id_verified boolean not null default false,
  subtotal numeric(14,2) not null default 0,
  discount numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,       -- ضريبة يدفعها المريض
  state_tax numeric(14,2) not null default 0,       -- ضريبة تتحملها الدولة
  total numeric(14,2) not null default 0,           -- ما يدفعه المريض
  note text check (char_length(note) <= 500),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  issued_at timestamptz, voided_at timestamptz, void_reason text
);
create unique index if not exists acc_inv_no on public.acc_invoices (org_id, number) where number is not null;
create index if not exists acc_inv_patient on public.acc_invoices (patient_id);

create table if not exists public.acc_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.acc_invoices(id) on delete cascade,
  position int not null default 0,
  description text not null check (char_length(description) between 1 and 200),
  kind text not null default 'service' check (kind in ('service','medicine','equipment','product','other')),
  qty numeric(10,2) not null default 1 check (qty > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  discount numeric(14,2) not null default 0 check (discount >= 0),
  net numeric(14,2) not null default 0,
  taxes jsonb not null default '[]'          -- [{rule_id, code, name_ar, name_en, rate, treatment, amount, account_key}]
);

alter table public.acc_invoices enable row level security;
alter table public.acc_invoice_lines enable row level security;
drop policy if exists acci_read on public.acc_invoices;
drop policy if exists accil_read on public.acc_invoice_lines;
create policy acci_read on public.acc_invoices for select using (acc_can(org_id) or can_see_patient(patient_id));
create policy accil_read on public.acc_invoice_lines for select using (exists (select 1 from acc_invoices i where i.id = invoice_id and (acc_can(i.org_id) or can_see_patient(i.patient_id))));
revoke insert, update, delete on public.acc_invoices, public.acc_invoice_lines from anon, authenticated;
grant select on public.acc_invoices, public.acc_invoice_lines to authenticated;

create or replace function public.acc_can_bill(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select acc_can(p_org) or has_role(p_org, 'reception') or has_role(p_org, 'doctor');
$$;

-- حساب الضريبة لبند: ترجع الأسطر الضريبية حسب قواعد الدولة وشروط المريض
create or replace function public.acc_line_taxes(p_org uuid, p_on date, p_kind text, p_net numeric, p_citizen boolean, p_verified boolean)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('rule_id', r.id, 'code', r.code, 'name_ar', r.name_ar, 'name_en', r.name_en, 'rate', r.rate,
           'treatment', r.treatment, 'account_key', r.account_key,
           'amount', case when r.treatment in ('standard','borne_by_state') then round(p_net * r.rate / 100, 2) else 0 end) order by r.grp), '[]')
  from acc_pick_rules(p_org, 'sales', p_on, p_kind, p_citizen, p_verified, null, 'customer') r;
$$;

-- حفظ فاتورة (مسودة): p_lines = [{description, kind, qty, unit_price, discount}]
create or replace function public.acc_invoice_save(p_org uuid, p_id uuid, p_patient uuid, p_plan uuid, p_lines jsonb, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices; p patients; cit boolean; ver boolean; ln jsonb; net numeric; tx jsonb; i int := 0;
  sub numeric := 0; dis numeric := 0; tt numeric := 0; st numeric := 0; incl boolean; gross numeric; rate_sum numeric;
begin
  if not acc_can_bill(p_org) then raise exception 'غير مصرح'; end if;
  select * into p from patients where id = p_patient and org_id = p_org;
  if p.id is null or not can_see_patient(p_patient) then raise exception 'مريض غير صحيح'; end if;
  if p_plan is not null and not exists (select 1 from treatment_plans where id = p_plan and patient_id = p_patient) then raise exception 'خطة العلاج لا تخص هذا المريض'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 80 then raise exception 'أضف بنداً واحداً على الأقل'; end if;
  perform acc_ensure(p_org);
  cit := coalesce(p.nationality = acc_org_country(p_org), false);
  ver := p.id_verified_at is not null;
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
      -- الأسعار شاملة الضريبة المحصّلة من المريض: نستخرج الصافي
      select coalesce(sum(r.rate), 0) into rate_sum from acc_pick_rules(p_org, 'sales', current_date, coalesce(ln->>'kind', 'service'), cit, ver, null, 'customer') r where r.treatment = 'standard';
      net := round(gross * 100 / (100 + rate_sum), 2);
    end if;
    tx := acc_line_taxes(p_org, current_date, coalesce(ln->>'kind', 'service'), net, cit, ver);
    insert into acc_invoice_lines (invoice_id, position, description, kind, qty, unit_price, discount, net, taxes)
    values (inv.id, i, left(coalesce(nullif(trim(ln->>'description'), ''), '—'), 200), coalesce(ln->>'kind', 'service'),
            coalesce((ln->>'qty')::numeric, 1), coalesce((ln->>'unit_price')::numeric, 0), coalesce((ln->>'discount')::numeric, 0), net, tx);
    sub := sub + net;
    tt := tt + coalesce((select sum((x->>'amount')::numeric) from jsonb_array_elements(tx) x where x->>'treatment' = 'standard'), 0);
    st := st + coalesce((select sum((x->>'amount')::numeric) from jsonb_array_elements(tx) x where x->>'treatment' = 'borne_by_state'), 0);
  end loop;
  update acc_invoices set subtotal = sub, tax_total = tt, state_tax = st, total = sub + tt where id = inv.id;
  return acc_invoice_get(inv.id);
end $$;

create or replace function public.acc_invoice_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare inv acc_invoices;
begin
  select * into inv from acc_invoices where id = p_id;
  if inv.id is null or not (acc_can(inv.org_id) or can_see_patient(inv.patient_id)) then raise exception 'غير مصرح'; end if;
  return to_jsonb(inv) || jsonb_build_object(
    'patient', (select jsonb_build_object('full_name', full_name, 'phone', phone, 'nationality', nationality) from patients where id = inv.patient_id),
    'lines', (select coalesce(jsonb_agg(to_jsonb(l) - 'invoice_id' order by l.position), '[]') from acc_invoice_lines l where l.invoice_id = inv.id),
    'org', (select jsonb_build_object('name', o.name, 'country', acc_org_country(o.id), 'address', o.address, 'tax_number', s.tax_number, 'tax_registered', s.tax_registered,
                     'tax_label_ar', c.tax_label_ar, 'tax_label_en', c.tax_label_en, 'tax_id_label_ar', c.tax_id_label_ar, 'tax_id_label_en', c.tax_id_label_en)
            from organizations o left join acc_settings s on s.org_id = o.id left join acc_countries c on c.code = acc_org_country(o.id) where o.id = inv.org_id),
    'paid', (select coalesce(sum(amount), 0) from payments where patient_id = inv.patient_id));
end $$;

-- إصدار الفاتورة: رقم تسلسلي + قيد (مدين الذمم، دائن الإيراد والضريبة)
create or replace function public.acc_invoice_issue(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv acc_invoices; nno bigint; pref text; lines jsonb := '[]'; l record; t jsonb; rev_key text;
begin
  select * into inv from acc_invoices where id = p_id for update;
  if inv.id is null or not acc_can_bill(inv.org_id) then raise exception 'غير مصرح'; end if;
  if inv.status <> 'draft' then raise exception 'الفاتورة صادرة مسبقاً'; end if;
  if (select revenue_basis from acc_settings where org_id = inv.org_id) <> 'invoice' then raise exception 'فعّل «أساس الاستحقاق (الفواتير)» من إعدادات المحاسبة أولاً'; end if;
  update acc_settings set next_invoice_no = next_invoice_no + 1, updated_at = now() where org_id = inv.org_id returning next_invoice_no - 1, invoice_prefix into nno, pref;
  -- المريض: إجمالي ما يدفعه
  lines := lines || jsonb_build_array(jsonb_build_object('key', 'receivable', 'debit', inv.total, 'patient_id', inv.patient_id, 'note', 'فاتورة'));
  for l in select * from acc_invoice_lines where invoice_id = inv.id loop
    rev_key := case l.kind when 'medicine' then 'revenue_medicine' when 'product' then 'revenue_product' when 'equipment' then 'revenue_product' else 'revenue_service' end;
    lines := lines || jsonb_build_array(jsonb_build_object('key', rev_key, 'credit', l.net, 'note', left(l.description, 200)));
    for t in select * from jsonb_array_elements(l.taxes) loop
      if (t->>'amount')::numeric = 0 then continue; end if;   -- الصفر والإعفاء يظهران في الإقرار من الفاتورة نفسها
      if t->>'treatment' = 'standard' then
        lines := lines || jsonb_build_array(jsonb_build_object('key', t->>'account_key', 'credit', (t->>'amount')::numeric, 'rule_id', t->>'rule_id', 'tax_base', l.net));
      elsif t->>'treatment' = 'borne_by_state' then
        -- الدولة مدينة بالضريبة، والضريبة مستحقة للجهة الضريبية
        lines := lines || jsonb_build_array(jsonb_build_object('key', 'tax_state_receivable', 'debit', (t->>'amount')::numeric, 'rule_id', t->>'rule_id', 'note', t->>'name_ar'));
        lines := lines || jsonb_build_array(jsonb_build_object('key', t->>'account_key', 'credit', (t->>'amount')::numeric, 'rule_id', t->>'rule_id', 'tax_base', l.net));
      end if;
    end loop;
  end loop;
  update acc_invoices set status = 'issued', number = pref || '-' || lpad(nno::text, 6, '0'), issue_date = current_date, issued_at = now() where id = inv.id;
  perform acc_post(inv.org_id, current_date, 'invoice', inv.id, 'فاتورة ' || pref || '-' || lpad(nno::text, 6, '0'), lines);
  return acc_invoice_get(inv.id);
end $$;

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
  perform acc_reverse_source(inv.org_id, 'invoice', inv.id);
  update acc_invoices set status = 'void', voided_at = now(), void_reason = left(p_reason, 200) where id = inv.id;
  return acc_invoice_get(inv.id);
end $$;

create or replace function public.acc_invoices_list(p_org uuid, p_patient uuid default null, p_status text default null, p_limit int default 200)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if p_patient is not null then
    if not can_see_patient(p_patient) then raise exception 'غير مصرح'; end if;
  elsif not acc_can(p_org) and not has_role(p_org, 'reception') then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (
    select i.id, i.number, i.status, i.issue_date, i.total, i.tax_total, i.state_tax, i.currency, i.created_at, i.patient_id, p.full_name
    from acc_invoices i join patients p on p.id = i.patient_id
    where i.org_id = p_org and (p_patient is null or i.patient_id = p_patient) and (p_status is null or i.status = p_status)
    order by i.created_at desc limit least(coalesce(p_limit, 200), 1000)) x);
end $$;

grant execute on function public.acc_invoice_save(uuid, uuid, uuid, uuid, jsonb, text), public.acc_invoice_get(uuid), public.acc_invoice_issue(uuid),
  public.acc_invoice_void(uuid, text), public.acc_invoices_list(uuid, uuid, text, int) to authenticated;

-- ===================================================================================
-- ٤-ج) الدفعات: ترحيل تلقائي (مدين الصندوق/البنك، دائن ذمم المريض)
-- ===================================================================================
create or replace function public.acc_pay_key(p_method text) returns text
language sql immutable as $$ select case p_method when 'card' then 'card_clearing' when 'transfer' then 'bank' else 'cash' end $$;

create or replace function public.acc_payment_post(p payments, p_memo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare basis text;
begin
  perform acc_ensure(p.org_id);
  select revenue_basis into basis from acc_settings where org_id = p.org_id;
  return acc_post(p.org_id, (p.paid_at at time zone coalesce((select timezone from organizations where id = p.org_id), 'Asia/Riyadh'))::date,
    'payment', p.id, p_memo,
    jsonb_build_array(jsonb_build_object('key', acc_pay_key(p.method), 'debit', p.amount),
                      jsonb_build_object('key', case when basis = 'invoice' then 'receivable' else 'revenue_service' end, 'credit', p.amount, 'patient_id', p.patient_id)));
end $$;
revoke all on function public.acc_payment_post(payments, text) from public, anon, authenticated;

create or replace function public.acc_payment_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'INSERT' then
      perform acc_payment_post(new, 'دفعة مريض');
    elsif tg_op = 'DELETE' then
      perform acc_reverse_source(old.org_id, 'payment', old.id);
    end if;
  exception when others then
    perform acc_log_error(coalesce(new.org_id, old.org_id), 'payment', coalesce(new.id, old.id), sqlerrm);
  end;
  return coalesce(new, old);
end $$;
drop trigger if exists acc_payment on public.payments;
create trigger acc_payment after insert or delete on public.payments for each row execute function public.acc_payment_trg();

-- ===================================================================================
-- ٤-د) المصروفات (مع ضريبة المشتريات)
-- ===================================================================================
create table if not exists public.acc_expenses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  spent_on date not null default current_date,
  account_id uuid not null references public.acc_accounts(id),
  amount numeric(14,2) not null check (amount > 0 and amount < 100000000),   -- الصافي قبل الضريبة
  rule_id uuid references public.acc_rules(id) on delete set null,
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total numeric(14,2) not null default 0,
  method text not null default 'cash' check (method in ('cash','card','transfer','credit','other')),
  vendor text check (char_length(vendor) <= 120),
  vendor_tax_number text check (char_length(vendor_tax_number) <= 30),
  ref_no text check (char_length(ref_no) <= 40),
  note text check (char_length(note) <= 300),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists acc_exp_org_date on public.acc_expenses (org_id, spent_on);
alter table public.acc_expenses enable row level security;
drop policy if exists acx_read on public.acc_expenses;
create policy acx_read on public.acc_expenses for select using (acc_can(org_id));
revoke insert, update, delete on public.acc_expenses from anon, authenticated;
grant select on public.acc_expenses to authenticated;

create or replace function public.acc_expense_save(p_org uuid, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare x acc_expenses; a acc_accounts; r acc_rules; net numeric; tax numeric := 0; dt date; m text; pay_key text;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  perform acc_ensure(p_org);
  select * into a from acc_accounts where id = (p->>'account_id')::uuid and org_id = p_org and active and type in ('expense','asset');
  if a.id is null then raise exception 'اختر بند المصروف'; end if;
  net := round((p->>'amount')::numeric, 2);
  if net is null or net <= 0 then raise exception 'المبلغ غير صحيح'; end if;
  dt := coalesce((p->>'spent_on')::date, current_date);
  m := coalesce(p->>'method', 'cash');
  if nullif(p->>'rule_id', '') is not null then
    select * into r from acc_rules_for(p_org, 'purchase', dt) where id = (p->>'rule_id')::uuid;
    if r.id is null then raise exception 'قاعدة الضريبة غير صالحة لهذا التاريخ'; end if;
    tax := case when r.treatment = 'standard' then round(net * r.rate / 100, 2) else 0 end;
    if p ? 'tax_amount' and (p->>'tax_amount') is not null then tax := round((p->>'tax_amount')::numeric, 2); end if;  -- كما في فاتورة المورد
  end if;
  if p_id is not null then
    select * into x from acc_expenses where id = p_id and org_id = p_org;
    if x.id is null then raise exception 'غير موجود'; end if;
    perform acc_reverse_source(p_org, 'expense', x.id);
    update acc_expenses set spent_on = dt, account_id = a.id, amount = net, rule_id = r.id, tax_amount = tax, total = net + tax, method = m,
      vendor = nullif(trim(p->>'vendor'), ''), vendor_tax_number = nullif(trim(p->>'vendor_tax_number'), ''), ref_no = nullif(trim(p->>'ref_no'), ''), note = nullif(trim(p->>'note'), '')
    where id = x.id returning * into x;
  else
    insert into acc_expenses (org_id, spent_on, account_id, amount, rule_id, tax_amount, total, method, vendor, vendor_tax_number, ref_no, note)
    values (p_org, dt, a.id, net, r.id, tax, net + tax, m, nullif(trim(p->>'vendor'), ''), nullif(trim(p->>'vendor_tax_number'), ''), nullif(trim(p->>'ref_no'), ''), nullif(trim(p->>'note'), ''))
    returning * into x;
  end if;
  pay_key := case m when 'credit' then 'payable' else acc_pay_key(m) end;
  perform acc_post(p_org, dt, 'expense', x.id, coalesce(x.vendor, a.name_ar),
    jsonb_build_array(jsonb_build_object('account_id', a.id, 'debit', net, 'note', x.note))
    || case when tax > 0 then jsonb_build_array(jsonb_build_object('key', coalesce(r.account_key, 'tax_input'), 'debit', tax, 'rule_id', r.id, 'tax_base', net)) else '[]'::jsonb end
    || jsonb_build_array(jsonb_build_object('key', pay_key, 'credit', net + tax)));
  return to_jsonb(x);
end $$;

create or replace function public.acc_expense_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare x acc_expenses;
begin
  select * into x from acc_expenses where id = p_id;
  if x.id is null or not acc_can(x.org_id) then raise exception 'غير مصرح'; end if;
  perform acc_reverse_source(x.org_id, 'expense', x.id);
  delete from acc_expenses where id = x.id;
end $$;

create or replace function public.acc_expenses_list(p_org uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('account_name_ar', a.name_ar, 'account_name_en', a.name_en, 'account_code', a.code) order by e.spent_on desc, e.created_at desc), '[]')
    from acc_expenses e join acc_accounts a on a.id = e.account_id where e.org_id = p_org and e.spent_on >= p_from and e.spent_on < p_to);
end $$;
grant execute on function public.acc_expense_save(uuid, uuid, jsonb), public.acc_expense_delete(uuid), public.acc_expenses_list(uuid, date, date) to authenticated;

-- ===================================================================================
-- ٤-هـ) الرواتب: مسار التأمين للموظف + قواعد الدولة + الترحيل عند الاعتماد
-- ===================================================================================
alter table public.hr_employees add column if not exists social_track text not null default 'default' check (char_length(social_track) <= 20);
alter table public.hr_settings add column if not exists use_country_rules boolean not null default true;
update public.hr_settings set use_country_rules = false where (gosi_saudi_pct > 0 or gosi_nonsaudi_pct > 0) and use_country_rules;

-- اشتراكات موظف واحد حسب قواعد الدولة: [{code, name_ar, party, rate, base, amount, account_key, expense_key}]
create or replace function public.acc_payroll_parts(p_org uuid, p_on date, p_citizen boolean, p_track text, p_basic numeric, p_housing numeric, p_gross numeric)
returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('rule_id', r.id, 'code', r.code, 'name_ar', r.name_ar, 'name_en', r.name_en, 'party', r.party, 'rate', r.rate,
      'account_key', r.account_key, 'expense_key', r.expense_key,
      'amount', round(least(case r.base when 'basic' then p_basic when 'basic_housing' then p_basic + p_housing else p_gross end, coalesce(r.wage_ceiling, 1e12)) * r.rate / 100, 2))
      order by r.party, r.grp), '[]')
  from acc_pick_rules(p_org, 'payroll', p_on, null, p_citizen, null, p_track, null) r
  where r.treatment = 'contribution';
$$;
grant execute on function public.acc_payroll_parts(uuid, date, boolean, text, numeric, numeric, numeric) to authenticated;

-- نسبة خصم الموظف من قواعد الدولة (تُستخدم في مسودة المسير عند تفعيل «قواعد الدولة»)
create or replace function public.acc_employee_pct(p_org uuid, p_on date, p_citizen boolean, p_track text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(r.rate), 0) from acc_pick_rules(p_org, 'payroll', p_on, null, p_citizen, null, p_track, 'employee') r where r.treatment = 'contribution';
$$;

-- نُبقي منطق المسير كما هو، ونغيّر مصدر نسبة الخصم فقط
create or replace function public.hr_payroll_get(p_org uuid, p_month date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m date := date_trunc('month', p_month)::date; me date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date; s hr_settings; p hr_payroll; rules boolean;
begin
  if not hr_can_pay(p_org) then raise exception 'مسير الرواتب للموارد البشرية أو المالية'; end if;
  select * into p from hr_payroll where org_id = p_org and month = m;
  if p.id is not null then return jsonb_build_object('id', p.id, 'month', p.month, 'status', p.status, 'lines', p.lines, 'totals', p.totals, 'saved', true, 'approved_at', p.approved_at); end if;
  select * into s from hr_settings where org_id = p_org;
  rules := coalesce(s.use_country_rules, true);
  return jsonb_build_object('month', m, 'status', 'new', 'saved', false, 'rules', rules, 'lines', coalesce((select jsonb_agg(x order by x->>'name') from (
    select jsonb_build_object('employee_id', e.id, 'name', e.full_name, 'job_title', e.job_title, 'iban', e.iban, 'bank_name', e.bank_name, 'is_saudi', e.is_saudi,
      'social_track', e.social_track,
      'basic', e.basic_salary, 'housing', e.housing, 'transport', e.transport, 'other', e.other_allow,
      'unpaid_days', coalesce((select sum(least(l.to_date, me) - greatest(l.from_date, m) + 1) from hr_leaves l where l.employee_id = e.id and l.status = 'approved' and l.type = 'unpaid' and l.from_date <= me and l.to_date >= m), 0),
      'gosi_pct', case when rules then acc_employee_pct(p_org, m, e.is_saudi, e.social_track)
                       when e.is_saudi then coalesce(s.gosi_saudi_pct, 0) else coalesce(s.gosi_nonsaudi_pct, 0) end,
      'additions', 0, 'deductions', 0, 'note', null) x
    from hr_employees e where e.org_id = p_org and (e.status = 'active' or e.terminated_at >= m) and (e.hire_date is null or e.hire_date <= me)) z), '[]'));
end $$;

-- قيد المسير: مدين الرواتب + اشتراكات صاحب العمل، دائن الرواتب المستحقة + التأمينات المستحقة + خصومات أخرى
create or replace function public.acc_post_payroll(p_payroll uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare p hr_payroll; ln jsonb; e hr_employees; parts jsonb; pt jsonb; lines jsonb := '[]'; gross numeric := 0; net numeric := 0; emp_soc numeric := 0;
  other_ded numeric := 0; d numeric; basic numeric; housing numeric; g numeric; emp_ded numeric; dt date;
begin
  select * into p from hr_payroll where id = p_payroll;
  if p.id is null or p.status <> 'approved' then return null; end if;
  dt := (p.month + interval '1 month - 1 day')::date;
  for ln in select * from jsonb_array_elements(p.lines) loop
    select * into e from hr_employees where id = (ln->>'employee_id')::uuid;
    basic := coalesce((ln->>'basic')::numeric, 0); housing := coalesce((ln->>'housing')::numeric, 0); g := coalesce((ln->>'gross')::numeric, 0);
    gross := gross + g; net := net + coalesce((ln->>'net')::numeric, 0);
    emp_ded := round((basic + housing) * coalesce((ln->>'gosi_pct')::numeric, 0) / 100.0, 2);
    emp_soc := emp_soc + emp_ded;
    other_ded := other_ded + coalesce((ln->>'total_deductions')::numeric, 0) - emp_ded;
    -- اشتراكات صاحب العمل حسب قواعد الدولة (تكلفة إضافية على المنشأة)
    parts := acc_payroll_parts(p.org_id, p.month, coalesce((ln->>'is_saudi')::boolean, e.is_saudi, false), coalesce(ln->>'social_track', e.social_track, 'default'), basic, housing, g);
    for pt in select * from jsonb_array_elements(parts) loop
      if pt->>'party' = 'employer' and (pt->>'amount')::numeric > 0 then
        lines := lines || jsonb_build_array(jsonb_build_object('key', coalesce(pt->>'expense_key', 'expense_social'), 'debit', (pt->>'amount')::numeric, 'rule_id', pt->>'rule_id', 'note', pt->>'name_ar'),
                                            jsonb_build_object('key', pt->>'account_key', 'credit', (pt->>'amount')::numeric, 'rule_id', pt->>'rule_id', 'note', pt->>'name_ar'));
      end if;
    end loop;
  end loop;
  -- تكلفة الرواتب = الصافي + حصة الموظف في التأمينات (الخصومات الأخرى كالإجازة غير المدفوعة تقلل التكلفة)
  lines := jsonb_build_array(jsonb_build_object('key', 'expense_salaries', 'debit', net + emp_soc))
        || lines
        || jsonb_build_array(jsonb_build_object('key', 'salaries_payable', 'credit', net),
                             jsonb_build_object('key', 'social_payable', 'credit', emp_soc));
  return acc_post(p.org_id, dt, 'payroll', p.id, 'مسير رواتب ' || to_char(p.month, 'YYYY-MM'), lines);
end $$;

create or replace function public.acc_payroll_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
      perform acc_post_payroll(new.id);
    elsif tg_op = 'UPDATE' and old.status = 'approved' and new.status <> 'approved' then
      perform acc_reverse_source(new.org_id, 'payroll', new.id);
    end if;
  exception when others then
    perform acc_log_error(new.org_id, 'payroll', new.id, sqlerrm);
  end;
  return new;
end $$;
drop trigger if exists acc_payroll on public.hr_payroll;
create trigger acc_payroll after insert or update of status on public.hr_payroll for each row execute function public.acc_payroll_trg();

-- ===================================================================================
-- ٤-و) قيود يدوية، دليل الحسابات، الإعدادات، الإقفال
-- ===================================================================================
create or replace function public.acc_manual_entry(p_org uuid, p_date date, p_memo text, p_lines jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare ln jsonb;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  for ln in select * from jsonb_array_elements(p_lines) loop
    if not (ln ? 'account_id') then raise exception 'اختر الحساب لكل سطر'; end if;
  end loop;
  return acc_post(p_org, p_date, 'manual', null, p_memo, p_lines);
end $$;

create or replace function public.acc_entry_reverse(p_entry uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare x acc_entries;
begin
  select * into x from acc_entries where id = p_entry;
  if x.id is null or not acc_can(x.org_id) then raise exception 'غير مصرح'; end if;
  if x.source not in ('manual','opening') then raise exception 'هذا القيد آلي، عدّل مصدره (الفاتورة أو المصروف أو الدفعة)'; end if;
  return acc_reverse(x.id);
end $$;

create or replace function public.acc_account_save(p_org uuid, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a acc_accounts;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  perform acc_ensure(p_org);
  if p_id is null then
    insert into acc_accounts (org_id, code, name_ar, name_en, type, parent_code)
    values (p_org, p->>'code', trim(p->>'name_ar'), coalesce(nullif(trim(p->>'name_en'), ''), trim(p->>'name_ar')), p->>'type', nullif(p->>'parent_code', ''))
    returning * into a;
  else
    update acc_accounts set name_ar = coalesce(nullif(trim(p->>'name_ar'), ''), name_ar), name_en = coalesce(nullif(trim(p->>'name_en'), ''), name_en),
      active = case when key is not null then true else coalesce((p->>'active')::boolean, active) end
    where id = p_id and org_id = p_org returning * into a;
    if a.id is null then raise exception 'غير موجود'; end if;
  end if;
  return to_jsonb(a);
end $$;

create or replace function public.acc_settings_save(p_org uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s acc_settings;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  perform acc_ensure(p_org);
  if (p ? 'lock_until') and nullif(p->>'lock_until', '') is not null and (p->>'lock_until')::date >= current_date then raise exception 'تاريخ الإقفال يجب أن يكون قبل اليوم'; end if;
  update acc_settings set
    tax_registered = coalesce((p->>'tax_registered')::boolean, tax_registered),
    tax_number = case when p ? 'tax_number' then nullif(trim(p->>'tax_number'), '') else tax_number end,
    prices_include_tax = coalesce((p->>'prices_include_tax')::boolean, prices_include_tax),
    revenue_basis = case when coalesce((p->>'tax_registered')::boolean, tax_registered) then 'invoice'
                         else coalesce(nullif(p->>'revenue_basis', ''), revenue_basis) end,
    lock_until = case when p ? 'lock_until' then nullif(p->>'lock_until', '')::date else lock_until end,
    invoice_prefix = coalesce(nullif(upper(trim(p->>'invoice_prefix')), ''), invoice_prefix),
    updated_at = now()
  where org_id = p_org returning * into s;
  return to_jsonb(s);
end $$;

-- كل ما تحتاجه شاشة المحاسبة عند فتحها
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
    'settings', (select to_jsonb(s) from acc_settings s where org_id = p_org),
    'accounts', (select coalesce(jsonb_agg(to_jsonb(a) order by a.code), '[]') from acc_accounts a where a.org_id = p_org),
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc), '[]') from acc_rules_for(p_org, 'sales') r)
          || (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc), '[]') from acc_rules_for(p_org, 'purchase') r)
          || (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc), '[]') from acc_rules_for(p_org, 'payroll') r),
    'errors', (select count(*) from acc_post_errors where org_id = p_org and not resolved));
end $$;

grant execute on function public.acc_manual_entry(uuid, date, text, jsonb), public.acc_entry_reverse(uuid), public.acc_account_save(uuid, uuid, jsonb),
  public.acc_settings_save(uuid, jsonb), public.acc_bootstrap(uuid) to authenticated;

-- ===================================================================================
-- ٤-ز) إدارة الدول والقواعد (مدير المنصة)، وقواعد الفرع الخاصة (مدير الفرع/المحاسب)
-- ===================================================================================
create or replace function public.acc_country_save(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c acc_countries;
begin
  if not is_platform_admin() then raise exception 'لمدير المنصة فقط'; end if;
  insert into acc_countries (code, name_ar, name_en, currency, tax_label_ar, tax_label_en, tax_id_label_ar, tax_id_label_en, social_label_ar, social_label_en,
                             fiscal_start_month, citizen_label_ar, citizen_label_en, notes, active)
  values (upper(p->>'code'), p->>'name_ar', p->>'name_en', upper(p->>'currency'),
          coalesce(nullif(p->>'tax_label_ar', ''), 'ضريبة القيمة المضافة'), coalesce(nullif(p->>'tax_label_en', ''), 'VAT'),
          coalesce(nullif(p->>'tax_id_label_ar', ''), 'الرقم الضريبي'), coalesce(nullif(p->>'tax_id_label_en', ''), 'Tax number'),
          coalesce(nullif(p->>'social_label_ar', ''), 'التأمينات الاجتماعية'), coalesce(nullif(p->>'social_label_en', ''), 'Social insurance'),
          coalesce((p->>'fiscal_start_month')::smallint, 1), coalesce(nullif(p->>'citizen_label_ar', ''), 'مواطن'), coalesce(nullif(p->>'citizen_label_en', ''), 'Citizen'),
          nullif(p->>'notes', ''), coalesce((p->>'active')::boolean, true))
  on conflict (code) do update set name_ar = excluded.name_ar, name_en = excluded.name_en, currency = excluded.currency,
    tax_label_ar = excluded.tax_label_ar, tax_label_en = excluded.tax_label_en, tax_id_label_ar = excluded.tax_id_label_ar, tax_id_label_en = excluded.tax_id_label_en,
    social_label_ar = excluded.social_label_ar, social_label_en = excluded.social_label_en, fiscal_start_month = excluded.fiscal_start_month,
    citizen_label_ar = excluded.citizen_label_ar, citizen_label_en = excluded.citizen_label_en, notes = excluded.notes, active = excluded.active, updated_at = now()
  returning * into c;
  return to_jsonb(c);
end $$;

-- p_org = null → قاعدة دولة (مدير المنصة)، وإلا قاعدة خاصة بالفرع (مدير الفرع/المحاسب)
create or replace function public.acc_rule_save(p_id uuid, p jsonb, p_org uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r acc_rules; ctry text; kinds text[];
begin
  if p_org is null and not is_platform_admin() then raise exception 'لمدير المنصة فقط'; end if;
  if p_org is not null and not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  if p_id is not null then
    select * into r from acc_rules where id = p_id;
    if r.id is null or r.org_id is distinct from p_org then raise exception 'غير مصرح'; end if;
    -- إن كانت القاعدة مستخدمة في قيود: نغلقها بتاريخ ونُنشئ نسخة جديدة حتى تبقى القيود القديمة صحيحة
    if exists (select 1 from acc_lines where rule_id = r.id) and (r.rate <> coalesce((p->>'rate')::numeric, r.rate) or r.treatment <> coalesce(p->>'treatment', r.treatment)) then
      update acc_rules set effective_to = greatest(coalesce((p->>'effective_from')::date, current_date), r.effective_from + 1), updated_at = now() where id = r.id;
      p_id := null;
      -- النسخة الجديدة ترث كل حقول القديمة ما لم تُعدّل
      p := (to_jsonb(r) - 'id' - 'created_at' - 'updated_at' - 'effective_to' - 'org_id') || p
           || jsonb_build_object('effective_from', greatest(coalesce((p->>'effective_from')::date, current_date), r.effective_from + 1));
    end if;
  end if;
  ctry := case when p_org is null then upper(coalesce(p->>'country', r.country)) else acc_org_country(p_org) end;
  kinds := case when jsonb_typeof(p->'cond_kinds') = 'array' and jsonb_array_length(p->'cond_kinds') > 0 then array(select jsonb_array_elements_text(p->'cond_kinds')) end;
  if p_id is null then
    insert into acc_rules (country, org_id, code, name_ar, name_en, domain, party, grp, treatment, rate, base, wage_ceiling, cond_citizen, cond_id_verified,
                           cond_kinds, cond_track, priority, account_key, expense_key, effective_from, effective_to, reference, active)
    values (ctry, p_org, upper(p->>'code'), p->>'name_ar', coalesce(nullif(p->>'name_en', ''), p->>'name_ar'), p->>'domain', p->>'party',
            coalesce(nullif(upper(p->>'grp'), ''), 'MAIN'), p->>'treatment', coalesce((p->>'rate')::numeric, 0), coalesce(nullif(p->>'base', ''), 'line'),
            nullif(p->>'wage_ceiling', '')::numeric, (p->>'cond_citizen')::boolean, (p->>'cond_id_verified')::boolean, kinds, nullif(p->>'cond_track', ''),
            coalesce((p->>'priority')::int, 100), p->>'account_key', nullif(p->>'expense_key', ''),
            coalesce((p->>'effective_from')::date, date '2000-01-01'), nullif(p->>'effective_to', '')::date, nullif(p->>'reference', ''), coalesce((p->>'active')::boolean, true))
    returning * into r;
  else
    update acc_rules set name_ar = coalesce(p->>'name_ar', name_ar), name_en = coalesce(nullif(p->>'name_en', ''), name_en),
      grp = coalesce(nullif(upper(p->>'grp'), ''), grp), treatment = coalesce(p->>'treatment', treatment), rate = coalesce((p->>'rate')::numeric, rate),
      base = coalesce(nullif(p->>'base', ''), base), wage_ceiling = case when p ? 'wage_ceiling' then nullif(p->>'wage_ceiling', '')::numeric else wage_ceiling end,
      cond_citizen = case when p ? 'cond_citizen' then (p->>'cond_citizen')::boolean else cond_citizen end,
      cond_id_verified = case when p ? 'cond_id_verified' then (p->>'cond_id_verified')::boolean else cond_id_verified end,
      cond_kinds = case when p ? 'cond_kinds' then kinds else cond_kinds end,
      cond_track = case when p ? 'cond_track' then nullif(p->>'cond_track', '') else cond_track end,
      priority = coalesce((p->>'priority')::int, priority), account_key = coalesce(p->>'account_key', account_key),
      expense_key = case when p ? 'expense_key' then nullif(p->>'expense_key', '') else expense_key end,
      effective_to = case when p ? 'effective_to' then nullif(p->>'effective_to', '')::date else effective_to end,
      reference = case when p ? 'reference' then nullif(p->>'reference', '') else reference end,
      active = coalesce((p->>'active')::boolean, active), updated_at = now()
    where id = p_id returning * into r;
  end if;
  return to_jsonb(r);
end $$;

create or replace function public.acc_rule_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r acc_rules;
begin
  select * into r from acc_rules where id = p_id;
  if r.id is null then return; end if;
  if (r.org_id is null and not is_platform_admin()) or (r.org_id is not null and not acc_can(r.org_id)) then raise exception 'غير مصرح'; end if;
  if exists (select 1 from acc_lines where rule_id = r.id) then
    update acc_rules set active = false, effective_to = greatest(current_date, effective_from + 1), updated_at = now() where id = r.id;   -- مستخدمة: تُوقف ولا تُحذف
  else
    delete from acc_rules where id = r.id;
  end if;
end $$;

create or replace function public.acc_country_get(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('country', (select to_jsonb(c) from acc_countries c where code = upper(p_code)),
    'rules', (select coalesce(jsonb_agg(to_jsonb(r) order by r.domain, r.party, r.grp, r.priority desc, r.effective_from desc), '[]') from acc_rules r where r.country = upper(p_code) and r.org_id is null),
    'chart', (select coalesce(jsonb_agg(to_jsonb(t) order by t.code), '[]') from acc_chart_tpl t where t.country = upper(p_code)));
$$;

grant execute on function public.acc_country_save(jsonb), public.acc_rule_save(uuid, jsonb, uuid), public.acc_rule_delete(uuid), public.acc_country_get(text) to authenticated;

-- ===================================================================================
-- ٥) التقارير
-- ===================================================================================
-- ميزان المراجعة: الرصيد الافتتاحي، حركة الفترة، الختامي
create or replace function public.acc_trial_balance(p_org uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(x order by x.code), '[]') from (
    select a.id, a.code, a.name_ar, a.name_en, a.type, a.key,
      coalesce(sum(l.debit - l.credit) filter (where e.entry_date < p_from), 0) as opening,
      coalesce(sum(l.debit) filter (where e.entry_date >= p_from and e.entry_date < p_to), 0) as debit,
      coalesce(sum(l.credit) filter (where e.entry_date >= p_from and e.entry_date < p_to), 0) as credit,
      coalesce(sum(l.debit - l.credit) filter (where e.entry_date < p_to), 0) as closing
    from acc_accounts a left join acc_lines l on l.account_id = a.id left join acc_entries e on e.id = l.entry_id
    where a.org_id = p_org group by a.id
    having count(l.id) > 0) x);
end $$;

-- قائمة الدخل مع تفصيل شهري
create or replace function public.acc_profit_loss(p_org uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare rev numeric; exp numeric;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  select coalesce(sum(l.credit - l.debit) filter (where a.type = 'revenue'), 0), coalesce(sum(l.debit - l.credit) filter (where a.type = 'expense'), 0)
    into rev, exp
  from acc_lines l join acc_entries e on e.id = l.entry_id join acc_accounts a on a.id = l.account_id
  where l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to;
  return jsonb_build_object('revenue', rev, 'expenses', exp, 'profit', rev - exp, 'currency', acc_org_currency(p_org),
    'accounts', (select coalesce(jsonb_agg(x order by x.type desc, x.code), '[]') from (
      select a.code, a.name_ar, a.name_en, a.type, sum(case when a.type = 'revenue' then l.credit - l.debit else l.debit - l.credit end) amount
      from acc_lines l join acc_entries e on e.id = l.entry_id join acc_accounts a on a.id = l.account_id
      where l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to and a.type in ('revenue','expense')
      group by a.code, a.name_ar, a.name_en, a.type having sum(l.debit) <> 0 or sum(l.credit) <> 0) x),
    'months', (select coalesce(jsonb_agg(x order by x.month), '[]') from (
      select date_trunc('month', e.entry_date)::date as month,
        sum(l.credit - l.debit) filter (where a.type = 'revenue') as revenue, sum(l.debit - l.credit) filter (where a.type = 'expense') as expenses
      from acc_lines l join acc_entries e on e.id = l.entry_id join acc_accounts a on a.id = l.account_id
      where l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to and a.type in ('revenue','expense')
      group by 1) x));
end $$;

-- الميزانية العمومية في تاريخ (أرباح الفترات غير المقفلة تظهر ضمن حقوق الملكية)
create or replace function public.acc_balance_sheet(p_org uuid, p_as_of date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare earn numeric;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  select coalesce(sum(l.credit - l.debit), 0) into earn
  from acc_lines l join acc_entries e on e.id = l.entry_id join acc_accounts a on a.id = l.account_id
  where l.org_id = p_org and e.entry_date <= p_as_of and a.type in ('revenue','expense');
  return jsonb_build_object('as_of', p_as_of, 'currency', acc_org_currency(p_org), 'retained_earnings', earn,
    'accounts', (select coalesce(jsonb_agg(x order by x.code), '[]') from (
      select a.code, a.name_ar, a.name_en, a.type,
        sum(case when a.type = 'asset' then l.debit - l.credit else l.credit - l.debit end) as balance
      from acc_lines l join acc_entries e on e.id = l.entry_id join acc_accounts a on a.id = l.account_id
      where l.org_id = p_org and e.entry_date <= p_as_of and a.type in ('asset','liability','equity')
      group by a.code, a.name_ar, a.name_en, a.type having sum(l.debit - l.credit) <> 0) x));
end $$;

-- الإقرار الضريبي: لكل قاعدة، الأساس والضريبة (مبيعات/مشتريات/تتحملها الدولة)
create or replace function public.acc_tax_return(p_org uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare outp numeric; inp numeric;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  select coalesce(sum(l.credit - l.debit), 0) into outp from acc_lines l join acc_entries e on e.id = l.entry_id join acc_rules r on r.id = l.rule_id
    where l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to and r.domain = 'sales' and l.tax_base is not null;
  select coalesce(sum(l.debit - l.credit), 0) into inp from acc_lines l join acc_entries e on e.id = l.entry_id join acc_rules r on r.id = l.rule_id
    where l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to and r.domain = 'purchase' and l.tax_base is not null;
  return jsonb_build_object('output_tax', outp, 'input_tax', inp, 'net_payable', outp - inp, 'currency', acc_org_currency(p_org),
    'lines', (select coalesce(jsonb_agg(x order by x.domain desc, x.code), '[]') from (
      select r.domain, r.code, r.name_ar, r.name_en, r.treatment, r.rate,
        sum(l.tax_base) as base,
        sum(case when r.domain = 'sales' then l.credit - l.debit else l.debit - l.credit end) as tax
      from acc_lines l join acc_entries e on e.id = l.entry_id join acc_rules r on r.id = l.rule_id
      where l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to and l.tax_base is not null and r.domain in ('sales','purchase')
      group by r.domain, r.code, r.name_ar, r.name_en, r.treatment, r.rate) x),
    -- البنود بنسبة صفر أو معفاة (من الفواتير الصادرة، لا قيد ضريبي لها)
    'zero_exempt', (select coalesce(jsonb_agg(x), '[]') from (
      select t->>'code' as code, t->>'name_ar' as name_ar, t->>'name_en' as name_en, t->>'treatment' as treatment, sum(il.net) as base
      from acc_invoices i join acc_invoice_lines il on il.invoice_id = i.id cross join lateral jsonb_array_elements(il.taxes) t
      where i.org_id = p_org and i.status = 'issued' and i.issue_date >= p_from and i.issue_date < p_to and t->>'treatment' in ('zero','exempt','out_of_scope')
      group by 1, 2, 3, 4) x),
    'state_borne', (select coalesce(sum(state_tax), 0) from acc_invoices where org_id = p_org and status = 'issued' and issue_date >= p_from and issue_date < p_to));
end $$;

-- كشف حساب
create or replace function public.acc_ledger(p_org uuid, p_account uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare op numeric;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  select coalesce(sum(l.debit - l.credit), 0) into op from acc_lines l join acc_entries e on e.id = l.entry_id where l.account_id = p_account and l.org_id = p_org and e.entry_date < p_from;
  return jsonb_build_object('opening', op, 'rows', (select coalesce(jsonb_agg(x order by x.entry_date, x.no), '[]') from (
    select e.id as entry_id, e.no, e.entry_date, e.source, e.memo, l.debit, l.credit, l.note, p.full_name as patient
    from acc_lines l join acc_entries e on e.id = l.entry_id left join patients p on p.id = l.patient_id
    where l.account_id = p_account and l.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to limit 2000) x));
end $$;

-- دفتر اليومية
create or replace function public.acc_journal(p_org uuid, p_from date, p_to date, p_source text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(x order by x.entry_date desc, x.no desc), '[]') from (
    select e.id, e.no, e.entry_date, e.source, e.memo, e.reversal_of, e.reversed_by,
      (select jsonb_agg(jsonb_build_object('code', a.code, 'name_ar', a.name_ar, 'name_en', a.name_en, 'debit', l.debit, 'credit', l.credit, 'note', l.note) order by l.debit desc)
       from acc_lines l join acc_accounts a on a.id = l.account_id where l.entry_id = e.id) as lines
    from acc_entries e where e.org_id = p_org and e.entry_date >= p_from and e.entry_date < p_to and (p_source is null or e.source = p_source)
    order by e.entry_date desc, e.no desc limit 500) x);
end $$;

-- ذمم المرضى من دفتر الذمم (الفواتير − الدفعات). السالب = دفعة مقدمة
create or replace function public.acc_receivables(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ar uuid;
begin
  if not (acc_can(p_org) or has_role(p_org, 'reception')) then raise exception 'غير مصرح'; end if;
  ar := acc_acct(p_org, 'receivable');
  if (select revenue_basis from acc_settings where org_id = p_org) = 'cash' then
    -- أساس نقدي: المتبقي من خطط العلاج الموافق عليها
    return (select coalesce(jsonb_agg(x order by x.balance desc), '[]') from (
      select p.id, p.full_name, p.phone, a.accepted_total as invoiced, coalesce(pd.paid, 0) as paid, a.accepted_total - coalesce(pd.paid, 0) as balance,
        pd.last_paid::date as last_paid, a.last_accepted::date as last_invoice
      from (select patient_id, sum(total) accepted_total, max(accepted_at) last_accepted from treatment_plans where org_id = p_org and status = 'accepted' group by patient_id) a
      join patients p on p.id = a.patient_id
      left join (select patient_id, sum(amount) paid, max(paid_at) last_paid from payments where org_id = p_org group by patient_id) pd on pd.patient_id = a.patient_id
      where abs(a.accepted_total - coalesce(pd.paid, 0)) > 0.009 limit 1000) x);
  end if;
  return (select coalesce(jsonb_agg(x order by x.balance desc), '[]') from (
    select p.id, p.full_name, p.phone, sum(l.debit) as invoiced, sum(l.credit) as paid, sum(l.debit - l.credit) as balance,
      max(e.entry_date) filter (where l.credit > 0) as last_paid, max(e.entry_date) filter (where l.debit > 0) as last_invoice
    from acc_lines l join acc_entries e on e.id = l.entry_id join patients p on p.id = l.patient_id
    where l.account_id = ar
    group by p.id having abs(sum(l.debit - l.credit)) > 0.009 limit 1000) x);
end $$;

-- تجميع الشركة: قائمة الدخل لكل الفروع بعملة الأساس (أسعار التحويل يُدخلها المالية)
create table if not exists public.acc_fx (
  company_id uuid not null references public.companies(id) on delete cascade,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  rate numeric(18,8) not null check (rate > 0),        -- كم تساوي وحدة واحدة بعملة الأساس
  updated_at timestamptz not null default now(),
  primary key (company_id, currency)
);
alter table public.acc_fx enable row level security;
drop policy if exists accfx_read on public.acc_fx;
create policy accfx_read on public.acc_fx for select using (acc_can_company(company_id));
revoke insert, update, delete on public.acc_fx from anon, authenticated;
grant select on public.acc_fx to authenticated;

create or replace function public.acc_fx_save(p_company uuid, p_currency text, p_rate numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not acc_can_company(p_company) then raise exception 'غير مصرح'; end if;
  insert into acc_fx (company_id, currency, rate) values (p_company, upper(p_currency), p_rate)
  on conflict (company_id, currency) do update set rate = excluded.rate, updated_at = now();
end $$;

create or replace function public.acc_company_report(p_company uuid, p_from date, p_to date, p_base text default 'SAR') returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can_company(p_company) then raise exception 'غير مصرح'; end if;
  return jsonb_build_object('base', upper(p_base),
    'branches', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
      select o.id, o.name, acc_org_currency(o.id) as currency,
        case when acc_org_currency(o.id) = upper(p_base) then 1 else (select rate from acc_fx where company_id = p_company and currency = acc_org_currency(o.id)) end as fx,
        coalesce(sum(l.credit - l.debit) filter (where a.type = 'revenue'), 0) as revenue,
        coalesce(sum(l.debit - l.credit) filter (where a.type = 'expense'), 0) as expenses
      from organizations o
      left join acc_entries e on e.org_id = o.id and e.entry_date >= p_from and e.entry_date < p_to
      left join acc_lines l on l.entry_id = e.id
      left join acc_accounts a on a.id = l.account_id
      where o.company_id = p_company group by o.id) x),
    'accounts', (select coalesce(jsonb_agg(x order by x.type desc, x.code), '[]') from (
      select a.code, min(a.name_ar) name_ar, min(a.name_en) name_en, a.type,
        sum((case when a.type = 'revenue' then l.credit - l.debit else l.debit - l.credit end)
            * case when acc_org_currency(a.org_id) = upper(p_base) then 1 else coalesce((select rate from acc_fx where company_id = p_company and currency = acc_org_currency(a.org_id)), 0) end) as amount
      from organizations o join acc_accounts a on a.org_id = o.id join acc_lines l on l.account_id = a.id join acc_entries e on e.id = l.entry_id
      where o.company_id = p_company and e.entry_date >= p_from and e.entry_date < p_to and a.type in ('revenue','expense')
      group by a.code, a.type) x),
    'fx', (select coalesce(jsonb_object_agg(currency, rate), '{}') from acc_fx where company_id = p_company));
end $$;

grant execute on function public.acc_trial_balance(uuid, date, date), public.acc_profit_loss(uuid, date, date), public.acc_balance_sheet(uuid, date),
  public.acc_tax_return(uuid, date, date), public.acc_ledger(uuid, uuid, date, date), public.acc_journal(uuid, date, date, text), public.acc_receivables(uuid),
  public.acc_fx_save(uuid, text, numeric), public.acc_company_report(uuid, date, date, text) to authenticated;

-- ===================================================================================
-- بيانات أولية: دليل الحسابات العام + السعودية
-- ===================================================================================
insert into public.acc_chart_tpl (country, code, name_ar, name_en, type, parent_code, key) values
 ('*','1000','الأصول','Assets','asset',null,null),
 ('*','1100','الصندوق (نقد)','Cash on hand','asset','1000','cash'),
 ('*','1110','البنك','Bank','asset','1000','bank'),
 ('*','1120','مدفوعات البطاقات تحت التحصيل','Card payments clearing','asset','1000','card_clearing'),
 ('*','1200','ذمم المرضى','Patient receivables','asset','1000','receivable'),
 ('*','1210','ضريبة مستحقة على الدولة','Tax receivable from state','asset','1000','tax_state_receivable'),
 ('*','1300','ضريبة المدخلات (مشتريات)','Input tax','asset','1000','tax_input'),
 ('*','1400','المخزون والمواد','Inventory & supplies','asset','1000','inventory'),
 ('*','1500','الأجهزة والمعدات','Equipment','asset','1000','equipment'),
 ('*','2000','الالتزامات','Liabilities','liability',null,null),
 ('*','2100','الموردون','Suppliers payable','liability','2000','payable'),
 ('*','2200','ضريبة المخرجات (مبيعات)','Output tax','liability','2000','tax_output'),
 ('*','2300','رواتب مستحقة','Salaries payable','liability','2000','salaries_payable'),
 ('*','2310','تأمينات اجتماعية مستحقة','Social insurance payable','liability','2000','social_payable'),
 ('*','2400','دفعات مقدمة من المرضى','Patient advances','liability','2000','advances'),
 ('*','3000','حقوق الملكية','Equity','equity',null,null),
 ('*','3100','رأس المال','Capital','equity','3000','capital'),
 ('*','3200','جاري المالك','Owner drawings','equity','3000','drawings'),
 ('*','3300','الأرباح المبقاة','Retained earnings','equity','3000','retained'),
 ('*','4000','الإيرادات','Revenue','revenue',null,null),
 ('*','4100','إيراد الخدمات العلاجية','Treatment services revenue','revenue','4000','revenue_service'),
 ('*','4200','إيراد الأدوية','Medicines revenue','revenue','4000','revenue_medicine'),
 ('*','4300','إيراد المنتجات','Products revenue','revenue','4000','revenue_product'),
 ('*','4900','إيرادات أخرى','Other revenue','revenue','4000','revenue_other'),
 ('*','5000','المصروفات','Expenses','expense',null,null),
 ('*','5100','الرواتب والأجور','Salaries & wages','expense','5000','expense_salaries'),
 ('*','5110','اشتراكات التأمينات (صاحب العمل)','Employer social insurance','expense','5000','expense_social'),
 ('*','5200','الإيجار','Rent','expense','5000','expense_rent'),
 ('*','5300','مواد ومستهلكات طبية','Medical supplies','expense','5000','expense_materials'),
 ('*','5400','معامل الأسنان والمختبرات','Dental lab & laboratory','expense','5000','expense_lab'),
 ('*','5500','الكهرباء والماء والاتصالات','Utilities','expense','5000','expense_utilities'),
 ('*','5600','التسويق','Marketing','expense','5000','expense_marketing'),
 ('*','5700','الصيانة','Maintenance','expense','5000','expense_maintenance'),
 ('*','5800','رسوم حكومية وتراخيص','Government fees & licenses','expense','5000','expense_government'),
 ('*','5850','رسوم بنكية وعمولات البطاقات','Bank & card fees','expense','5000','expense_bank'),
 ('*','5900','مصروفات أخرى','Other expenses','expense','5000','expense_other')
on conflict (country, code) do nothing;

insert into public.acc_countries (code, name_ar, name_en, currency, tax_label_ar, tax_label_en, tax_id_label_ar, tax_id_label_en, social_label_ar, social_label_en, citizen_label_ar, citizen_label_en, notes)
values ('SA', 'السعودية', 'Saudi Arabia', 'SAR', 'ضريبة القيمة المضافة', 'VAT', 'الرقم الضريبي', 'VAT number', 'التأمينات الاجتماعية (GOSI)', 'Social insurance (GOSI)', 'سعودي', 'Saudi',
  'القواعد الأولية مأخوذة من أدلة هيئة الزكاة والضريبة والجمارك والتأمينات الاجتماعية. راجعها مع محاسب معتمد قبل الاعتماد عليها.')
on conflict (code) do nothing;

-- قواعد السعودية (تُعدّل أو تُحذف من شاشة مدير المنصة)
insert into public.acc_rules (country, code, name_ar, name_en, domain, party, grp, treatment, rate, cond_citizen, cond_id_verified, cond_kinds, priority, account_key, reference)
values
 ('SA','VAT_STD','ضريبة القيمة المضافة 15%','VAT 15%','sales','customer','VAT','standard',15,null,null,null,10,'tax_output','نظام ضريبة القيمة المضافة — النسبة الأساسية'),
 ('SA','VAT_CITIZEN_HEALTH','خدمات صحية لمواطن (تتحملها الدولة)','Healthcare for citizen (borne by state)','sales','customer','VAT','borne_by_state',15,true,true,array['service'],50,'tax_output','دليل الرعاية الصحية — تتحمل الدولة الضريبة عن المواطن بعد التحقق من الهوية'),
 ('SA','VAT_MED_ZERO','أدوية ومعدات طبية مؤهلة (صفر)','Qualifying medicines & equipment (0%)','sales','customer','VAT','zero',0,null,null,array['medicine','equipment'],60,'tax_output','دليل الرعاية الصحية — الأدوية والمعدات المؤهلة بنسبة صفر')
on conflict do nothing;
insert into public.acc_rules (country, code, name_ar, name_en, domain, party, grp, treatment, rate, priority, account_key, reference)
values
 ('SA','VAT_INPUT','ضريبة مدخلات 15%','Input VAT 15%','purchase','vendor','VAT','standard',15,10,'tax_input','ضريبة القيمة المضافة على المشتريات القابلة للخصم')
on conflict do nothing;
insert into public.acc_rules (country, code, name_ar, name_en, domain, party, grp, treatment, rate, base, wage_ceiling, cond_citizen, cond_track, priority, account_key, expense_key, effective_from, reference)
values
 ('SA','GOSI_ANN_EE','معاشات — حصة الموظف','Annuities — employee','payroll','employee','ANN','contribution',9,'basic_housing',45000,true,'default',10,'social_payable',null,'2000-01-01','النظام القائم'),
 ('SA','GOSI_ANN_ER','معاشات — حصة صاحب العمل','Annuities — employer','payroll','employer','ANN','contribution',9,'basic_housing',45000,true,'default',10,'social_payable','expense_social','2000-01-01','النظام القائم'),
 ('SA','GOSI_SANED_EE','ساند — حصة الموظف','SANED — employee','payroll','employee','SANED','contribution',0.75,'basic_housing',45000,true,null,10,'social_payable',null,'2000-01-01','التأمين ضد التعطل'),
 ('SA','GOSI_SANED_ER','ساند — حصة صاحب العمل','SANED — employer','payroll','employer','SANED','contribution',0.75,'basic_housing',45000,true,null,10,'social_payable','expense_social','2000-01-01','التأمين ضد التعطل'),
 ('SA','GOSI_OH','الأخطار المهنية','Occupational hazards','payroll','employer','OH','contribution',2,'basic_housing',45000,null,null,10,'social_payable','expense_social','2000-01-01','لكل الموظفين، على صاحب العمل'),
 ('SA','GOSI_ANN_EE_NEW','معاشات (النظام الجديد) — الموظف','Annuities (new law) — employee','payroll','employee','ANN','contribution',9,'basic_housing',45000,true,'new',20,'social_payable',null,'2024-07-03','نظام التأمينات الجديد — السنة الأولى'),
 ('SA','GOSI_ANN_ER_NEW','معاشات (النظام الجديد) — صاحب العمل','Annuities (new law) — employer','payroll','employer','ANN','contribution',9,'basic_housing',45000,true,'new',20,'social_payable','expense_social','2024-07-03','نظام التأمينات الجديد — السنة الأولى'),
 ('SA','GOSI_ANN_EE_NEW','معاشات (النظام الجديد) — الموظف','Annuities (new law) — employee','payroll','employee','ANN','contribution',9.5,'basic_housing',45000,true,'new',20,'social_payable',null,'2025-07-01','نظام التأمينات الجديد — زيادة يوليو 2025'),
 ('SA','GOSI_ANN_ER_NEW','معاشات (النظام الجديد) — صاحب العمل','Annuities (new law) — employer','payroll','employer','ANN','contribution',9.5,'basic_housing',45000,true,'new',20,'social_payable','expense_social','2025-07-01','نظام التأمينات الجديد — زيادة يوليو 2025'),
 ('SA','GOSI_ANN_EE_NEW','معاشات (النظام الجديد) — الموظف','Annuities (new law) — employee','payroll','employee','ANN','contribution',10,'basic_housing',45000,true,'new',20,'social_payable',null,'2026-07-01','نظام التأمينات الجديد — يرتفع تدريجياً كل يوليو؛ عدّل النسبة عند كل زيادة'),
 ('SA','GOSI_ANN_ER_NEW','معاشات (النظام الجديد) — صاحب العمل','Annuities (new law) — employer','payroll','employer','ANN','contribution',10,'basic_housing',45000,true,'new',20,'social_payable','expense_social','2026-07-01','نظام التأمينات الجديد — يرتفع تدريجياً كل يوليو؛ عدّل النسبة عند كل زيادة')
on conflict do nothing;
-- كل نسخة تنتهي عند بداية النسخة التالية بنفس الرمز
update public.acc_rules r set effective_to = n.next_from
from (select id, lead(effective_from) over (partition by country, coalesce(org_id::text, ''), code order by effective_from) next_from from public.acc_rules) n
where r.id = n.id and n.next_from is not null and r.effective_to is null;

-- ترحيل الدفعات القديمة مرة واحدة حتى تبدأ الدفاتر بأرصدة صحيحة
do $$
declare p record;
begin
  for p in select * from payments x where not exists (select 1 from acc_entries e where e.org_id = x.org_id and e.source = 'payment' and e.source_id = x.id) order by paid_at loop
    begin
      perform acc_payment_post(p::payments, 'دفعة مريض (ترحيل أولي)');
    exception when others then perform acc_log_error(p.org_id, 'payment', p.id, sqlerrm);
    end;
  end loop;
end $$;

-- ===================================================================================
-- الموارد البشرية: وضع قواعد الدولة، ومسار التأمين لكل موظف
-- ===================================================================================
create or replace function public.hr_rules_mode(p_org uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not hr_can(p_org) then raise exception 'للموارد البشرية أو المدير'; end if;
  insert into hr_settings (org_id, use_country_rules) values (p_org, p_on)
  on conflict (org_id) do update set use_country_rules = excluded.use_country_rules, updated_at = now();
end $$;
create or replace function public.hr_tracks(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not hr_can(p_org) then raise exception 'للموارد البشرية أو المدير'; end if;
  return jsonb_build_object('rules', coalesce((select use_country_rules from hr_settings where org_id = p_org), true),
    'tracks', (select coalesce(jsonb_object_agg(id, social_track), '{}') from hr_employees where org_id = p_org),
    'options', (select coalesce(jsonb_agg(distinct cond_track), '[]') from acc_rules_for(p_org, 'payroll') where cond_track is not null));
end $$;
create or replace function public.hr_set_track(p_org uuid, p_emp uuid, p_track text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not hr_can(p_org) then raise exception 'للموارد البشرية أو المدير'; end if;
  if char_length(coalesce(p_track, '')) > 20 then raise exception 'قيمة غير صحيحة'; end if;
  update hr_employees set social_track = coalesce(nullif(trim(p_track), ''), 'default'), updated_at = now() where id = p_emp and org_id = p_org;
end $$;
grant execute on function public.hr_rules_mode(uuid, boolean), public.hr_tracks(uuid), public.hr_set_track(uuid, uuid, text) to authenticated;

-- ===================================================================================
-- الصلاحيات النهائية: الجداول للقراءة فقط عبر RLS، والكتابة عبر الدوال
-- ===================================================================================
revoke all on public.acc_countries, public.acc_rules, public.acc_chart_tpl, public.acc_accounts, public.acc_settings, public.acc_entries, public.acc_lines,
  public.acc_post_errors, public.acc_invoices, public.acc_invoice_lines, public.acc_expenses, public.acc_fx from anon, authenticated;
grant select on public.acc_countries, public.acc_rules, public.acc_chart_tpl, public.acc_accounts, public.acc_settings, public.acc_entries, public.acc_lines,
  public.acc_post_errors, public.acc_invoices, public.acc_invoice_lines, public.acc_expenses, public.acc_fx to authenticated;
revoke all on function public.acc_post_payroll(uuid), public.acc_payment_post(payments, text) from public, anon, authenticated;
-- الزائر غير المسجل لا يحتاج أي دالة محاسبية (صفحات الحجز العامة لا تتأثر)
do $$ declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'acc\_%' or p.proname in ('hr_rules_mode','hr_tracks','hr_set_track','patient_set_nationality')) loop
    execute format('revoke execute on function %s from anon, public', f.sig);
  end loop;
end $$;

-- ===================================================================================
-- ٦) نقل شركة قائمة: الأرصدة الافتتاحية، ذمم المرضى، الأرشيف الشهري للسنوات السابقة
-- ===================================================================================
insert into public.acc_chart_tpl (country, code, name_ar, name_en, type, parent_code, key) values
 ('*','3400','أرصدة افتتاحية (تسوية)','Opening balance equity','equity','3000','opening_balance')
on conflict (country, code) do nothing;

create table if not exists public.acc_imports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('opening','receivables','history')),
  as_of date,
  rows_count int not null default 0,
  entry_id uuid references public.acc_entries(id) on delete set null,
  file_name text check (char_length(file_name) <= 200),
  summary jsonb not null default '{}',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.acc_history (
  org_id uuid not null references public.organizations(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  revenue numeric(14,2) not null default 0 check (revenue >= 0),
  expenses numeric(14,2) not null default 0 check (expenses >= 0),
  note text check (char_length(note) <= 200),
  updated_at timestamptz not null default now(),
  primary key (org_id, month)
);
alter table public.acc_imports enable row level security;
alter table public.acc_history enable row level security;
drop policy if exists acim_read on public.acc_imports;
drop policy if exists achi_read on public.acc_history;
create policy acim_read on public.acc_imports for select using (acc_can(org_id));
create policy achi_read on public.acc_history for select using (acc_can(org_id));
revoke all on public.acc_imports, public.acc_history from anon, authenticated;
grant select on public.acc_imports, public.acc_history to authenticated;

-- ميزان افتتاحي: p_lines = [{code, name, type, debit, credit}]
--   الحساب يُطابق برقمه، وإن لم يوجد يُنشأ (يحتاج الاسم والنوع، أو يُستنتج النوع من أول رقم: 1 أصول، 2 التزامات، 3 حقوق ملكية، 4 إيرادات، 5+ مصروفات)
--   p_plug: يُرحّل فرق عدم التوازن إلى «أرصدة افتتاحية (تسوية)» بدل الرفض
--   p_lock: إقفال الدفاتر حتى تاريخ القيد بعد الاستيراد
create or replace function public.acc_import_opening(p_org uuid, p_as_of date, p_lines jsonb, p_plug boolean default false, p_lock boolean default true, p_file text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare ln jsonb; v_code text; nm text; ty text; acc uuid; d numeric; c numeric; td numeric := 0; tc numeric := 0; lines jsonb := '[]'; created int := 0; n int := 0; e uuid; imp uuid; diff numeric;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  if p_as_of is null or p_as_of >= current_date + 1 then raise exception 'تاريخ الأرصدة غير صحيح'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 or jsonb_array_length(p_lines) > 2000 then raise exception 'الملف فارغ أو أكبر من ٢٠٠٠ سطر'; end if;
  perform acc_ensure(p_org);
  for ln in select * from jsonb_array_elements(p_lines) loop
    v_code := regexp_replace(coalesce(ln->>'code', ''), '\D', '', 'g');
    d := round(coalesce(nullif(ln->>'debit', '')::numeric, 0), 2); c := round(coalesce(nullif(ln->>'credit', '')::numeric, 0), 2);
    if d < 0 then c := c - d; d := 0; end if;
    if c < 0 then d := d - c; c := 0; end if;
    if d = 0 and c = 0 then continue; end if;
    if length(v_code) < 3 or length(v_code) > 8 then raise exception 'رقم حساب غير صحيح في السطر %: «%»', n + 1, ln->>'code'; end if;
    select id into acc from acc_accounts where org_id = p_org and code = v_code;
    if acc is null then
      nm := left(trim(coalesce(ln->>'name', '')), 80);
      ty := lower(trim(coalesce(ln->>'type', '')));
      ty := case when ty in ('asset','assets','أصول','اصول','أصل') then 'asset' when ty in ('liability','liabilities','التزامات','خصوم','التزام') then 'liability'
                 when ty in ('equity','حقوق ملكية','حقوق الملكية','رأس المال') then 'equity' when ty in ('revenue','income','إيرادات','ايرادات','إيراد') then 'revenue'
                 when ty in ('expense','expenses','مصروفات','مصروف','تكاليف') then 'expense'
                 else case left(v_code, 1) when '1' then 'asset' when '2' then 'liability' when '3' then 'equity' when '4' then 'revenue' else 'expense' end end;
      if char_length(nm) < 2 then raise exception 'الحساب % غير موجود، أضف اسمه في الملف لإنشائه', v_code; end if;
      insert into acc_accounts (org_id, code, name_ar, name_en, type, parent_code) values (p_org, v_code, nm, nm, ty, left(v_code, 1) || repeat('0', length(v_code) - 1))
      returning id into acc;
      created := created + 1;
    end if;
    lines := lines || jsonb_build_array(jsonb_build_object('account_id', acc, 'debit', d, 'credit', c, 'note', left(coalesce(ln->>'name', ''), 200)));
    td := td + d; tc := tc + c; n := n + 1;
  end loop;
  if n = 0 then raise exception 'لا توجد أرصدة في الملف'; end if;
  diff := td - tc;
  if diff <> 0 then
    if not p_plug then raise exception 'الميزان غير متوازن: المدين % والدائن % (الفرق %)', td, tc, diff; end if;
    lines := lines || jsonb_build_array(jsonb_build_object('key', 'opening_balance', case when diff > 0 then 'credit' else 'debit' end, abs(diff), 'note', 'فرق التوازن'));
  end if;
  e := acc_post(p_org, p_as_of, 'opening', gen_random_uuid(), 'أرصدة افتتاحية في ' || p_as_of, lines);
  insert into acc_imports (org_id, kind, as_of, rows_count, entry_id, file_name, summary)
  values (p_org, 'opening', p_as_of, n, e, p_file, jsonb_build_object('debit', td, 'credit', tc, 'plug', diff, 'created_accounts', created)) returning id into imp;
  if p_lock then update acc_settings set lock_until = greatest(coalesce(lock_until, p_as_of), p_as_of), updated_at = now() where org_id = p_org; end if;
  return jsonb_build_object('id', imp, 'entry_id', e, 'rows', n, 'debit', td, 'credit', tc, 'plug', diff, 'created_accounts', created);
end $$;

-- ذمم المرضى الافتتاحية: p_rows = [{file_no | phone, name, amount}] (موجب = على المريض، سالب = دفعة مقدمة)
--   p_create: إنشاء المريض إن لم يوجد (يحتاج الاسم والجوال)
create or replace function public.acc_import_receivables(p_org uuid, p_as_of date, p_rows jsonb, p_create boolean default true, p_file text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; pid uuid; ph text; cc text; amt numeric; lines jsonb := '[]'; tot numeric := 0; n int := 0; made int := 0; miss jsonb := '[]'; e uuid; imp uuid; i int := 0;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  perform acc_ensure(p_org);
  if (select revenue_basis from acc_settings where org_id = p_org) <> 'invoice' then raise exception 'استيراد الذمم يتطلب «أساس الاستحقاق (الفواتير)» من إعدادات المحاسبة'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 5000 then raise exception 'الملف فارغ أو أكبر من ٥٠٠٠ سطر'; end if;
  cc := acc_org_country(p_org);
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1; pid := null;
    amt := round(coalesce(nullif(regexp_replace(coalesce(r->>'amount', ''), '[^0-9.\-]', '', 'g'), '')::numeric, 0), 2);
    if amt = 0 then continue; end if;
    if coalesce(r->>'file_no', '') ~ '^\d+$' then select id into pid from patients where org_id = p_org and file_no = (r->>'file_no')::bigint; end if;
    if pid is null and coalesce(r->>'phone', '') <> '' then
      ph := norm_phone_cc(r->>'phone', cc);
      select id into pid from patients where org_id = p_org and phone = ph;
      if pid is null and p_create and char_length(trim(coalesce(r->>'name', ''))) >= 2 and length(ph) between 8 and 15 then
        insert into patients (org_id, full_name, phone, imported) values (p_org, left(trim(r->>'name'), 80), ph, true) returning id into pid;
        made := made + 1;
      end if;
    end if;
    if pid is null then miss := miss || jsonb_build_array(jsonb_build_object('row', i, 'name', r->>'name', 'phone', r->>'phone', 'file_no', r->>'file_no', 'amount', amt)); continue; end if;
    lines := lines || jsonb_build_array(jsonb_build_object('key', 'receivable', case when amt > 0 then 'debit' else 'credit' end, abs(amt), 'patient_id', pid, 'note', 'رصيد افتتاحي'));
    tot := tot + amt; n := n + 1;
  end loop;
  if n = 0 then return jsonb_build_object('rows', 0, 'missing', miss, 'created_patients', made); end if;
  lines := lines || jsonb_build_array(jsonb_build_object('key', 'opening_balance', case when tot > 0 then 'credit' else 'debit' end, abs(tot), 'note', 'ذمم افتتاحية'));
  e := acc_post(p_org, p_as_of, 'opening', gen_random_uuid(), 'ذمم المرضى الافتتاحية في ' || p_as_of, lines);
  insert into acc_imports (org_id, kind, as_of, rows_count, entry_id, file_name, summary)
  values (p_org, 'receivables', p_as_of, n, e, p_file, jsonb_build_object('total', tot, 'missing', jsonb_array_length(miss), 'created_patients', made)) returning id into imp;
  return jsonb_build_object('id', imp, 'entry_id', e, 'rows', n, 'total', tot, 'missing', miss, 'created_patients', made);
end $$;

-- الأرشيف الشهري (للمقارنات فقط، لا يدخل الدفاتر): p_rows = [{month: 'YYYY-MM', revenue, expenses, note}]
create or replace function public.acc_import_history(p_org uuid, p_rows jsonb, p_file text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; m date; n int := 0; bad int := 0;
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 600 then raise exception 'الملف أكبر من المسموح (٦٠٠ شهر)'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      m := date_trunc('month', (left(trim(r->>'month'), 7) || '-01')::date)::date;
      if m >= date_trunc('month', current_date) then bad := bad + 1; continue; end if;
      insert into acc_history (org_id, month, revenue, expenses, note)
      values (p_org, m, round(coalesce(nullif(r->>'revenue', '')::numeric, 0), 2), round(coalesce(nullif(r->>'expenses', '')::numeric, 0), 2), left(nullif(trim(r->>'note'), ''), 200))
      on conflict (org_id, month) do update set revenue = excluded.revenue, expenses = excluded.expenses, note = excluded.note, updated_at = now();
      n := n + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  insert into acc_imports (org_id, kind, rows_count, file_name, summary) values (p_org, 'history', n, p_file, jsonb_build_object('skipped', bad));
  return jsonb_build_object('rows', n, 'skipped', bad);
end $$;

create or replace function public.acc_history_clear(p_org uuid, p_month date default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  delete from acc_history where org_id = p_org and (p_month is null or month = date_trunc('month', p_month)::date);
end $$;

-- مقارنة سنوية: الأرشيف للأشهر غير المسجلة في الدفاتر + الدفاتر الفعلية
create or replace function public.acc_yearly(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('year', y, 'revenue', r, 'expenses', x, 'profit', r - x, 'archived_months', am) order by y), '[]') from (
    select y, sum(r) r, sum(x) x, sum(am) am from (
      select extract(year from e.entry_date)::int y,
        coalesce(sum(l.credit - l.debit) filter (where a.type = 'revenue'), 0) r, coalesce(sum(l.debit - l.credit) filter (where a.type = 'expense'), 0) x, 0 am
      from acc_lines l join acc_entries e on e.id = l.entry_id join acc_accounts a on a.id = l.account_id
      where l.org_id = p_org and a.type in ('revenue','expense') and e.source <> 'opening'
      group by 1
      union all
      select extract(year from h.month)::int, h.revenue, h.expenses, 1 from acc_history h
      where h.org_id = p_org and not exists (select 1 from acc_entries e where e.org_id = p_org and e.source <> 'opening' and date_trunc('month', e.entry_date) = h.month)
    ) z group by y) q);
end $$;

create or replace function public.acc_imports_list(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not acc_can(p_org) then raise exception 'غير مصرح'; end if;
  return jsonb_build_object(
    'imports', (select coalesce(jsonb_agg(to_jsonb(i) || jsonb_build_object('reversed', (select reversed_by is not null from acc_entries where id = i.entry_id)) order by i.created_at desc), '[]') from acc_imports i where i.org_id = p_org),
    'history', (select coalesce(jsonb_agg(to_jsonb(h) - 'org_id' order by h.month), '[]') from acc_history h where h.org_id = p_org));
end $$;

grant execute on function public.acc_import_opening(uuid, date, jsonb, boolean, boolean, text), public.acc_import_receivables(uuid, date, jsonb, boolean, text),
  public.acc_import_history(uuid, jsonb, text), public.acc_history_clear(uuid, date), public.acc_yearly(uuid), public.acc_imports_list(uuid) to authenticated;
do $$ declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'acc\_%' loop
    execute format('revoke execute on function %s from anon, public', f.sig);
  end loop;
end $$;
