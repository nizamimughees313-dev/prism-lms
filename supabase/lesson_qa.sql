-- Prism LMS — Lesson Q&A (Focus Player Q&A tab)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run once
-- (running again is harmless). Org members read questions/answers and post
-- their own; authors or staff (owner/admin/teacher) update/delete; only the
-- question author or staff can mark an answer accepted, via the
-- accept_lesson_answer SECURITY DEFINER RPC (direct is_accepted writes are
-- blocked by trigger, so an answer author cannot accept their own answer).
-- Requires the helpers from schema.sql (is_org_member / is_org_staff), which
-- already exist on any project where schema.sql was applied.

create table if not exists public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.lesson_answers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  question_id uuid not null references public.lesson_questions(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  is_accepted boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lesson_questions_org_lesson
  on public.lesson_questions (organization_id, lesson_id, created_at desc);
create index if not exists idx_lesson_questions_lesson
  on public.lesson_questions (lesson_id);
create index if not exists idx_lesson_answers_org_question
  on public.lesson_answers (organization_id, question_id, created_at);
create index if not exists idx_lesson_answers_question
  on public.lesson_answers (question_id);

-- updated_at trigger (same helper as every other table; defined in schema.sql,
-- re-declared here so this migration also works standalone on an existing DB)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end; $$;

drop trigger if exists trg_lesson_questions_updated_at on public.lesson_questions;
create trigger trg_lesson_questions_updated_at before update on public.lesson_questions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_lesson_answers_updated_at on public.lesson_answers;
create trigger trg_lesson_answers_updated_at before update on public.lesson_answers
  for each row execute function public.set_updated_at();

-- Integrity guards: question's lesson and answer's question must belong to
-- the row's organization; identity fields are immutable after insert.
create or replace function public.guard_same_org_lesson_question()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.lesson_id is distinct from old.lesson_id
    or new.author_id is distinct from old.author_id
  ) then
    raise exception 'lesson_questions identity fields are immutable';
  end if;
  if not exists (
    select 1 from public.lessons l
    where l.id = new.lesson_id
      and l.organization_id = new.organization_id
  ) then
    raise exception 'lesson/organization mismatch on lesson_questions';
  end if;
  return new;
end; $$;

drop trigger if exists trg_lesson_questions_same_org on public.lesson_questions;
create trigger trg_lesson_questions_same_org before insert or update on public.lesson_questions
  for each row execute function public.guard_same_org_lesson_question();

create or replace function public.guard_same_org_lesson_answer()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    -- Acceptance only ever happens through accept_lesson_answer().
    new.is_accepted = false;
  elsif tg_op = 'UPDATE' then
    if new.organization_id is distinct from old.organization_id
       or new.question_id is distinct from old.question_id
       or new.author_id is distinct from old.author_id then
      raise exception 'lesson_answers identity fields are immutable';
    end if;
    if new.is_accepted is distinct from old.is_accepted
       and coalesce(current_setting('prism.accepting_answer', true), '') <> '1' then
      raise exception 'use accept_lesson_answer to change the accepted answer';
    end if;
  end if;
  if not exists (
    select 1 from public.lesson_questions q
    where q.id = new.question_id
      and q.organization_id = new.organization_id
  ) then
    raise exception 'question/organization mismatch on lesson_answers';
  end if;
  return new;
end; $$;

drop trigger if exists trg_lesson_answers_same_org on public.lesson_answers;
create trigger trg_lesson_answers_same_org before insert or update on public.lesson_answers
  for each row execute function public.guard_same_org_lesson_answer();

-- Accept / un-accept an answer: question author or org staff only.
-- Accepting clears any previously accepted answer on the same question;
-- calling it on the already-accepted answer un-accepts it.
create or replace function public.accept_lesson_answer(p_answer_id uuid)
returns public.lesson_answers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_answer public.lesson_answers;
  v_question public.lesson_questions;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  select * into v_answer from public.lesson_answers where id = p_answer_id;
  if not found then
    raise exception 'answer not found' using errcode = '42501';
  end if;

  select * into v_question from public.lesson_questions where id = v_answer.question_id;
  if not found then
    raise exception 'question not found' using errcode = '42501';
  end if;

  if v_question.author_id <> auth.uid()
     and not public.is_org_staff(v_answer.organization_id) then
    raise exception 'only the question author or teaching staff can accept an answer'
      using errcode = '42501';
  end if;

  perform set_config('prism.accepting_answer', '1', true);

  if v_answer.is_accepted then
    update public.lesson_answers
       set is_accepted = false
     where id = p_answer_id
    returning * into v_answer;
  else
    update public.lesson_answers
       set is_accepted = false
     where question_id = v_answer.question_id
       and is_accepted = true;

    update public.lesson_answers
       set is_accepted = true
     where id = p_answer_id
    returning * into v_answer;
  end if;

  perform set_config('prism.accepting_answer', '', true);
  return v_answer;
end;
$$;

revoke all on function public.accept_lesson_answer(uuid) from public;
revoke all on function public.accept_lesson_answer(uuid) from anon;
grant execute on function public.accept_lesson_answer(uuid) to authenticated;

-- Row Level Security: members read; insert own; update/delete own or staff
alter table public.lesson_questions enable row level security;
alter table public.lesson_answers enable row level security;

drop policy if exists lesson_questions_select on public.lesson_questions;
create policy lesson_questions_select on public.lesson_questions
  for select using (public.is_org_member(organization_id));

drop policy if exists lesson_questions_insert on public.lesson_questions;
create policy lesson_questions_insert on public.lesson_questions
  for insert with check (author_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists lesson_questions_update on public.lesson_questions;
create policy lesson_questions_update on public.lesson_questions
  for update using (author_id = auth.uid() or public.is_org_staff(organization_id))
  with check (public.is_org_member(organization_id)
              and (author_id = auth.uid() or public.is_org_staff(organization_id)));

drop policy if exists lesson_questions_delete on public.lesson_questions;
create policy lesson_questions_delete on public.lesson_questions
  for delete using (author_id = auth.uid() or public.is_org_staff(organization_id));

drop policy if exists lesson_answers_select on public.lesson_answers;
create policy lesson_answers_select on public.lesson_answers
  for select using (public.is_org_member(organization_id));

drop policy if exists lesson_answers_insert on public.lesson_answers;
create policy lesson_answers_insert on public.lesson_answers
  for insert with check (author_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists lesson_answers_update on public.lesson_answers;
create policy lesson_answers_update on public.lesson_answers
  for update using (author_id = auth.uid() or public.is_org_staff(organization_id))
  with check (public.is_org_member(organization_id)
              and (author_id = auth.uid() or public.is_org_staff(organization_id)));

drop policy if exists lesson_answers_delete on public.lesson_answers;
create policy lesson_answers_delete on public.lesson_answers
  for delete using (author_id = auth.uid() or public.is_org_staff(organization_id));

-- Least-privilege grants (RLS governs every row; anon gets nothing)
revoke all on public.lesson_questions from anon;
revoke all on public.lesson_answers from anon;
grant select, insert, update, delete on public.lesson_questions to authenticated;
grant select, insert, update, delete on public.lesson_answers to authenticated;
