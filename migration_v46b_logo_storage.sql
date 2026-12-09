-- v46b — مخزن شعارات العيادات (عام للقراءة، والرفع لمدير المنشأة فقط داخل مجلد منشأته)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('org-logos', 'org-logos', true, 524288, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "org logos read" on storage.objects;
drop policy if exists "org logos insert" on storage.objects;
drop policy if exists "org logos update" on storage.objects;
drop policy if exists "org logos delete" on storage.objects;

create policy "org logos read" on storage.objects for select to authenticated
  using (bucket_id = 'org-logos');
create policy "org logos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
              and public.has_role(((storage.foldername(name))[1])::uuid, 'admin'));
create policy "org logos update" on storage.objects for update to authenticated
  using (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.has_role(((storage.foldername(name))[1])::uuid, 'admin'))
  with check (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
              and public.has_role(((storage.foldername(name))[1])::uuid, 'admin'));
create policy "org logos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.has_role(((storage.foldername(name))[1])::uuid, 'admin'));
