-- v46c — تضييق سياسات مخزن الشعارات
-- السبب: سياسة القراءة السابقة كانت تسمح لأي مستخدم مسجّل بسرد كل ملفات المخزن (تحذير Supabase: Public Bucket Allows Listing).
-- عرض الشعار للعامة لا يحتاج سياسة (المخزن عام ويُقرأ بالرابط المباشر)؛ القراءة عبر الواجهة البرمجية تبقى لمدير المنشأة داخل مجلد منشأته فقط (يحتاجها الحذف والاستبدال).
-- واستُخدم CASE مع نمط UUID صارم حتى لا يُجرى التحويل إلى uuid على أسماء مجلدات لا تطابق النمط.
drop policy if exists "org logos read" on storage.objects;
drop policy if exists "org logos insert" on storage.objects;
drop policy if exists "org logos update" on storage.objects;
drop policy if exists "org logos delete" on storage.objects;

create or replace function public.org_logo_admin(p_bucket text, p_name text) returns boolean
language sql stable security invoker set search_path to 'public' as $function$
  select p_bucket = 'org-logos' and case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.has_role(split_part(p_name, '/', 1)::uuid, 'admin')
    else false end;
$function$;
revoke all on function public.org_logo_admin(text, text) from public, anon;
grant execute on function public.org_logo_admin(text, text) to authenticated, service_role;

create policy "org logos read" on storage.objects for select to authenticated
  using (public.org_logo_admin(bucket_id, name));
create policy "org logos insert" on storage.objects for insert to authenticated
  with check (public.org_logo_admin(bucket_id, name));
create policy "org logos update" on storage.objects for update to authenticated
  using (public.org_logo_admin(bucket_id, name)) with check (public.org_logo_admin(bucket_id, name));
create policy "org logos delete" on storage.objects for delete to authenticated
  using (public.org_logo_admin(bucket_id, name));

select jsonb_build_object(
  'policies', (select string_agg(policyname || ':' || cmd, ', ' order by policyname) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'org logos%'),
  'read_qual', (select qual from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'org logos read'),
  'bucket_public', (select public from storage.buckets where id = 'org-logos'),
  'files', (select count(*) from storage.objects where bucket_id = 'org-logos'),
  'has_role_def', (select prosecdef from pg_proc where proname = 'has_role' and pronamespace = 'public'::regnamespace limit 1)
) as r;
