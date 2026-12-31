-- Prism LMS — Lesson File Uploads (Supabase Storage, private bucket)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run
-- once (running again is harmless). Requires schema.sql helpers
-- (is_org_member / is_org_staff) and the lesson_resources table
-- (supabase/lesson_resources.sql) to already exist.
--
-- What it does:
--   1. lesson_resources gains file columns (storage_path, file_name,
--      file_size, mime_type) and url becomes nullable — a resource is now
--      EITHER an https link OR an uploaded file (CHECK enforces one of them).
--   2. Creates the PRIVATE storage bucket "lesson-files" (10 MB limit).
--   3. Storage RLS on storage.objects: object paths are
--      orgId/lessonId/<file>, so the first path folder is the organization.
--      Org members can read (signed URLs), staff (owner/admin/teacher)
--      can insert/update/delete. Anon gets nothing; bucket is not public.

-- ---------------------------------------------------------------------------
-- 1. lesson_resources: file columns + url nullable
-- ---------------------------------------------------------------------------
alter table public.lesson_resources add column if not exists storage_path text;
alter table public.lesson_resources add column if not exists file_name text;
alter table public.lesson_resources add column if not exists file_size bigint
  check (file_size is null or (file_size >= 0 and file_size <= 10485760));
alter table public.lesson_resources add column if not exists mime_type text;

alter table public.lesson_resources alter column url drop not null;

-- Replace the old url-only CHECK (auto-named) with link-or-file checks.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'lesson_resources_url_check'
      and conrelid = 'public.lesson_resources'::regclass
  ) then
    alter table public.lesson_resources drop constraint lesson_resources_url_check;
  end if;
end $$;

alter table public.lesson_resources
  drop constraint if exists lesson_resources_url_https_check;
alter table public.lesson_resources
  add constraint lesson_resources_url_https_check check (
    url is null or (char_length(url) between 12 and 2048 and url ~ '^https://[^[:space:]]+$')
  );

alter table public.lesson_resources
  drop constraint if exists lesson_resources_link_or_file_check;
alter table public.lesson_resources
  add constraint lesson_resources_link_or_file_check check (
    url is not null or storage_path is not null
  );

-- Guard trigger: derive resource_type from the URL for links, from the file
-- name for uploads; storage_path identity is immutable like the other ids.
create or replace function public.guard_same_org_lesson_resource()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.lesson_id is distinct from old.lesson_id
    or new.author_id is distinct from old.author_id
    or new.storage_path is distinct from old.storage_path
  ) then
    raise exception 'lesson_resources identity fields are immutable';
  end if;
  if not exists (
    select 1 from public.lessons l
    where l.id = new.lesson_id
      and l.organization_id = new.organization_id
  ) then
    raise exception 'lesson/organization mismatch on lesson_resources';
  end if;
  new.resource_type := public.detect_resource_type(coalesce(new.url, new.file_name, new.storage_path));
  return new;
end; $$;

drop trigger if exists trg_lesson_resources_same_org on public.lesson_resources;
create trigger trg_lesson_resources_same_org before insert or update on public.lesson_resources
  for each row execute function public.guard_same_org_lesson_resource();

-- ---------------------------------------------------------------------------
-- 2. Private bucket (10 MB per file; common document/media types)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lesson-files', 'lesson-files', false, 10485760,
  array[
    'application/pdf',
    'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain', 'text/markdown', 'text/csv', 'application/rtf',
    'application/vnd.oasis.opendocument.text',
    'application/zip', 'application/x-zip-compressed',
    'audio/mpeg', 'video/mp4', 'video/webm', 'video/quicktime',
    'application/octet-stream'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- 3. Storage RLS: first path folder = organization id
-- ---------------------------------------------------------------------------
-- Safe uuid extraction: malformed paths yield null (denied), never an error.
create or replace function public.storage_org_id(p_name text)
returns uuid
language plpgsql
immutable
as $$
declare
  v text := split_part(coalesce(p_name, ''), '/', 1);
begin
  if v ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return v::uuid;
  end if;
  return null;
end; $$;

revoke all on function public.storage_org_id(text) from public, anon;
grant execute on function public.storage_org_id(text) to authenticated;

drop policy if exists lesson_files_select_member on storage.objects;
create policy lesson_files_select_member on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lesson-files'
    and public.is_org_member(public.storage_org_id(name))
  );

drop policy if exists lesson_files_insert_staff on storage.objects;
create policy lesson_files_insert_staff on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lesson-files'
    and public.is_org_staff(public.storage_org_id(name))
  );

drop policy if exists lesson_files_update_staff on storage.objects;
create policy lesson_files_update_staff on storage.objects
  for update to authenticated
  using (
    bucket_id = 'lesson-files'
    and public.is_org_staff(public.storage_org_id(name))
  )
  with check (
    bucket_id = 'lesson-files'
    and public.is_org_staff(public.storage_org_id(name))
  );

drop policy if exists lesson_files_delete_staff on storage.objects;
create policy lesson_files_delete_staff on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'lesson-files'
    and public.is_org_staff(public.storage_org_id(name))
  );
