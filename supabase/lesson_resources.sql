-- Prism LMS — Lesson Resource Links (Focus Player Resources tab)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run once
-- (running again is harmless). Staff (owner/admin/teacher) add resource LINKS
-- (title + https URL) per lesson; every org member can list/open them; staff
-- delete. resource_type (pdf/video/doc/link) is auto-detected from the URL by
-- trigger, so clients cannot mislabel a resource. File upload/storage comes
-- later — links only for now.
-- Requires the helpers from schema.sql (is_org_member / is_org_staff), which
-- already exist on any project where schema.sql was applied.

create table if not exists public.lesson_resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  url text not null check (
    char_length(url) between 12 and 2048
    and url ~ '^https://[^[:space:]]+$'
  ),
  resource_type text not null default 'link'
    check (resource_type in ('pdf', 'video', 'doc', 'link')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lesson_resources_org_lesson
  on public.lesson_resources (organization_id, lesson_id, created_at desc);
create index if not exists idx_lesson_resources_lesson
  on public.lesson_resources (lesson_id);

-- updated_at trigger (same helper as every other table; defined in schema.sql,
-- re-declared here so this migration also works standalone on an existing DB)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end; $$;

drop trigger if exists trg_lesson_resources_updated_at on public.lesson_resources;
create trigger trg_lesson_resources_updated_at before update on public.lesson_resources
  for each row execute function public.set_updated_at();

-- Auto-detect resource_type from the URL (mirrors detectResourceType in db.js).
create or replace function public.detect_resource_type(p_url text)
returns text language plpgsql immutable as $$
declare
  v text := lower(coalesce(p_url, ''));
begin
  if v ~ '\.pdf($|[?#])' then
    return 'pdf';
  end if;
  if v ~ '(youtube\.com|youtu\.be|vimeo\.com)'
     or v ~ '\.(mp4|webm|mov|m4v)($|[?#])' then
    return 'video';
  end if;
  if v ~ 'docs\.google\.com'
     or v ~ '\.(docx?|xlsx?|pptx?|txt|md|csv|rtf|odt)($|[?#])' then
    return 'doc';
  end if;
  return 'link';
end; $$;

-- Integrity guard: resource's lesson must belong to the row's organization;
-- identity fields immutable; type always re-derived from the URL.
create or replace function public.guard_same_org_lesson_resource()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.lesson_id is distinct from old.lesson_id
    or new.author_id is distinct from old.author_id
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
  new.resource_type := public.detect_resource_type(new.url);
  return new;
end; $$;

drop trigger if exists trg_lesson_resources_same_org on public.lesson_resources;
create trigger trg_lesson_resources_same_org before insert or update on public.lesson_resources
  for each row execute function public.guard_same_org_lesson_resource();

-- Row Level Security: members read; staff write (insert own author only)
alter table public.lesson_resources enable row level security;

drop policy if exists lesson_resources_select on public.lesson_resources;
create policy lesson_resources_select on public.lesson_resources
  for select using (public.is_org_member(organization_id));

drop policy if exists lesson_resources_insert_staff on public.lesson_resources;
create policy lesson_resources_insert_staff on public.lesson_resources
  for insert with check (author_id = auth.uid() and public.is_org_staff(organization_id));

drop policy if exists lesson_resources_update_staff on public.lesson_resources;
create policy lesson_resources_update_staff on public.lesson_resources
  for update using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

drop policy if exists lesson_resources_delete_staff on public.lesson_resources;
create policy lesson_resources_delete_staff on public.lesson_resources
  for delete using (public.is_org_staff(organization_id));

-- Least-privilege grants (RLS governs every row; anon gets nothing)
revoke all on public.lesson_resources from anon;
grant select, insert, update, delete on public.lesson_resources to authenticated;
