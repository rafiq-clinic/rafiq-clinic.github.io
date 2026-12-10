-- v50: الدخول بكلمة سر مع رقم الجوال، وقناة الإرسال المفضلة للمريض، وربط تيليجرام
-- لا دوال SECURITY DEFINER: الجداول محمية بسياسات RLS، والدوال الخارجية تعمل بمفتاح الخدمة داخل Edge Functions.

-- 1) رقم الجوال لتسجيل الدخول (لكل مستخدم رقم واحد، ولكل رقم مستخدم واحد)
create table if not exists public.login_phones (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique check (phone ~ '^[0-9]{8,15}$'),
  created_at timestamptz not null default now()
);
alter table public.login_phones enable row level security;
drop policy if exists "login_phones own select" on public.login_phones;
drop policy if exists "login_phones own insert" on public.login_phones;
drop policy if exists "login_phones own update" on public.login_phones;
drop policy if exists "login_phones own delete" on public.login_phones;
create policy "login_phones own select" on public.login_phones for select to authenticated using (user_id = (select auth.uid()));
create policy "login_phones own insert" on public.login_phones for insert to authenticated with check (user_id = (select auth.uid()));
create policy "login_phones own update" on public.login_phones for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "login_phones own delete" on public.login_phones for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.login_phones from anon;

-- 2) محاولات الدخول بالجوال (للحد من تخمين كلمات السر) — بلا أي سياسة: لا يصلها إلا مفتاح الخدمة
create table if not exists public.login_attempts (
  id bigint generated always as identity primary key,
  phone text not null,
  at timestamptz not null default now()
);
create index if not exists login_attempts_phone_at on public.login_attempts (phone, at desc);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

-- 3) قناة الإرسال المفضلة للمريض وربط تيليجرام
alter table public.patients
  add column if not exists contact_channel text check (contact_channel in ('whatsapp', 'sms', 'telegram')),
  add column if not exists telegram_chat_id bigint,
  add column if not exists telegram_token text not null default replace(gen_random_uuid()::text, '-', '');
create unique index if not exists patients_telegram_token_key on public.patients (telegram_token);

-- 4) صلاحيات الجداول الجديدة (لا تُمنح تلقائياً في هذا المشروع) — أُضيفت بعد اكتشاف خطأ «permission denied» عند الحفظ
grant select, insert, update, delete on public.login_phones to authenticated;
grant select, insert, update, delete on public.login_phones to service_role;
grant select, insert, update, delete on public.login_attempts to service_role;
grant usage, select on all sequences in schema public to service_role;
