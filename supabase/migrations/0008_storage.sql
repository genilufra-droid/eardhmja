-- 0008 · Storage: fotot/skanimet që ushqejnë OCR (emërtim docs/<company_uuid>/<sha256>.jpg)
create extension if not exists pgcrypto with schema extensions;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('docs', 'docs', false, 8388608,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists docs_read on storage.objects;
create policy docs_read on storage.objects for select to authenticated
  using (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name)));
drop policy if exists docs_write on storage.objects;
create policy docs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name)));
drop policy if exists docs_update on storage.objects;
create policy docs_update on storage.objects for update to authenticated
  using (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name), public.writable_roles()));
drop policy if exists docs_delete on storage.objects;
create policy docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name), array['owner']));
