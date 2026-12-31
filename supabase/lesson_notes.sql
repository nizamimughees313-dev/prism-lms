-- Prism LMS — Private lesson notes (Focus Player Notes tab)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run once
-- (running again is harmless). Notes are PRIVATE: RLS allows select/insert/
-- update/delete only on the owner's own rows, and only while the owner is an
-- active member of the note's organization. Staff/admins cannot read them.

create table if not exists public.lesson_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  timestamp_seconds integer check (timestamp_seconds is null or timestamp_seconds >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lesson_notes_org_user_lesson
  on public.lesson_notes (organization_id, user_id, lesson_id, created_at desc);
create index if not exists idx_lesson_notes_lesson
  on public.lesson_notes (lesson_id);

-- updated_at trigger (same helper as every other table; defined in schema.sql,
-- re-declared here so this migration also works standalone on an existing DB)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end; $$;

drop trigger if exists trg_lesson_notes_updated_at on public.lesson_notes;
create trigger trg_lesson_notes_updated_at before update on public.lesson_notes
  for each row execute function public.set_updated_at();

-- Integrity guard: a note's lesson must belong to the note's organization
create or replace function public.guard_same_org_lesson_note()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.lessons l
    where l.id = new.lesson_id
      and l.organization_id = new.organization_id
  ) then
    raise exception 'lesson/organization mismatch on lesson_notes';
  end if;
  return new;
end; $$;

drop trigger if exists trg_lesson_notes_same_org on public.lesson_notes;
create trigger trg_lesson_notes_same_org before insert or update on public.lesson_notes
  for each row execute function public.guard_same_org_lesson_note();

-- Row Level Security: own rows only + active org membership (private notes)
alter table public.lesson_notes enable row level security;

drop policy if exists lesson_notes_select_own on public.lesson_notes;
create policy lesson_notes_select_own on public.lesson_notes
  for select using (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists lesson_notes_insert_own on public.lesson_notes;
create policy lesson_notes_insert_own on public.lesson_notes
  for insert with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists lesson_notes_update_own on public.lesson_notes;
create policy lesson_notes_update_own on public.lesson_notes
  for update using (user_id = auth.uid() and public.is_org_member(organization_id))
  with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists lesson_notes_delete_own on public.lesson_notes;
create policy lesson_notes_delete_own on public.lesson_notes
  for delete using (user_id = auth.uid() and public.is_org_member(organization_id));

-- Least-privilege grants (RLS governs every row; anon gets nothing)
revoke all on public.lesson_notes from anon;
grant select, insert, update, delete on public.lesson_notes to authenticated;
