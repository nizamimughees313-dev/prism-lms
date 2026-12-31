-- Prism LMS — Weekly Timetable (staff schedule, members view)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run
-- once (running again is harmless). Staff (owner/admin/teacher) create
-- weekly recurring entries per container/course; every org member can read
-- the timetable. Requires the helpers from schema.sql
-- (is_org_member / is_org_staff).
--
-- Time semantics: start_time/end_time are WALL-CLOCK times in the
-- organization's timezone (organizations.timezone), stored as Postgres
-- `time` with no offset. A weekly entry therefore stays at the same local
-- time across DST changes, which is how school/academy timetables work.
-- day_of_week uses the JS convention: 0 = Sunday … 6 = Saturday.

create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid references public.containers(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(trim(title)) <= 180),
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  room text not null default '' check (char_length(trim(room)) <= 120),
  teacher_name text not null default '' check (char_length(trim(teacher_name)) <= 120),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (end_time > start_time)
);

create index if not exists idx_timetable_org_day
  on public.timetable_entries (organization_id, day_of_week, start_time);
create index if not exists idx_timetable_container
  on public.timetable_entries (container_id);

-- updated_at trigger (same helper as every other table; defined in
-- schema.sql, re-declared here so this migration works standalone)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end; $$;

drop trigger if exists trg_timetable_entries_updated_at on public.timetable_entries;
create trigger trg_timetable_entries_updated_at before update on public.timetable_entries
  for each row execute function public.set_updated_at();

-- Integrity guard: the container (when set) must belong to the row's
-- organization, and identity fields are immutable after insert.
create or replace function public.guard_same_org_timetable()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.container_id is distinct from old.container_id
    or new.author_id is distinct from old.author_id
  ) then
    raise exception 'timetable_entries identity fields are immutable';
  end if;
  if new.container_id is not null and not exists (
    select 1 from public.containers c
    where c.id = new.container_id
      and c.organization_id = new.organization_id
  ) then
    raise exception 'container/organization mismatch on timetable_entries';
  end if;
  return new;
end; $$;

drop trigger if exists trg_timetable_entries_same_org on public.timetable_entries;
create trigger trg_timetable_entries_same_org before insert or update on public.timetable_entries
  for each row execute function public.guard_same_org_timetable();

-- Row Level Security: org members read; staff (owner/admin/teacher) write.
alter table public.timetable_entries enable row level security;

drop policy if exists timetable_select on public.timetable_entries;
create policy timetable_select on public.timetable_entries
  for select using (public.is_org_member(organization_id));

drop policy if exists timetable_insert_staff on public.timetable_entries;
create policy timetable_insert_staff on public.timetable_entries
  for insert with check (author_id = auth.uid() and public.is_org_staff(organization_id));

drop policy if exists timetable_update_staff on public.timetable_entries;
create policy timetable_update_staff on public.timetable_entries
  for update using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

drop policy if exists timetable_delete_staff on public.timetable_entries;
create policy timetable_delete_staff on public.timetable_entries
  for delete using (public.is_org_staff(organization_id));

-- Least-privilege grants (RLS governs every row; anon gets nothing).
revoke all on public.timetable_entries from anon;
grant select, insert, update, delete on public.timetable_entries to authenticated;
