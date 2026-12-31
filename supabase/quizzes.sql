-- Prism LMS — Checkpoint Quizzes (Focus Player Quiz tab)
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run
-- once (running again is harmless). Staff (owner/admin/teacher) create a
-- quiz per lesson with MCQ questions (2-4 options). The correct option is
-- stored ONLY in quiz_questions, which students cannot read at all (RLS:
-- staff-only SELECT). Students fetch questions through the
-- get_quiz_for_attempt SECURITY DEFINER RPC (correct answers stripped) and
-- submit through submit_quiz_attempt, which grades server-side and records
-- the attempt; direct INSERT into quiz_attempts is not granted, so scores
-- cannot be forged. Attempts are readable by their owner or org staff
-- (teacher results view). Requires the helpers from schema.sql
-- (is_org_member / is_org_staff).

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  pass_percent integer not null default 50 check (pass_percent between 1 and 100),
  question_count integer not null default 0 check (question_count >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  position integer not null default 0,
  prompt text not null check (char_length(trim(prompt)) between 1 and 1000),
  options jsonb not null check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) between 2 and 4
  ),
  correct_option integer not null check (correct_option between 0 and 3),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  correct_count integer not null default 0 check (correct_count >= 0),
  total_questions integer not null default 0 check (total_questions >= 0),
  score_percent integer not null default 0 check (score_percent between 0 and 100),
  passed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_quizzes_org_lesson
  on public.quizzes (organization_id, lesson_id, created_at desc);
create index if not exists idx_quizzes_lesson
  on public.quizzes (lesson_id);
create index if not exists idx_quiz_questions_org_quiz
  on public.quiz_questions (organization_id, quiz_id, position);
create index if not exists idx_quiz_questions_quiz
  on public.quiz_questions (quiz_id);
create index if not exists idx_quiz_attempts_org_quiz
  on public.quiz_attempts (organization_id, quiz_id, created_at desc);
create index if not exists idx_quiz_attempts_user
  on public.quiz_attempts (user_id, created_at desc);

-- updated_at trigger (same helper as every other table; defined in
-- schema.sql, re-declared here so this migration works standalone)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end; $$;

drop trigger if exists trg_quizzes_updated_at on public.quizzes;
create trigger trg_quizzes_updated_at before update on public.quizzes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_quiz_questions_updated_at on public.quiz_questions;
create trigger trg_quiz_questions_updated_at before update on public.quiz_questions
  for each row execute function public.set_updated_at();

-- Integrity guards: lesson/quiz must belong to the row's organization,
-- identity fields immutable, options are non-empty strings and the correct
-- index points inside the options array.
create or replace function public.guard_same_org_quiz()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.lesson_id is distinct from old.lesson_id
    or new.author_id is distinct from old.author_id
  ) then
    raise exception 'quizzes identity fields are immutable';
  end if;
  if not exists (
    select 1 from public.lessons l
    where l.id = new.lesson_id
      and l.organization_id = new.organization_id
  ) then
    raise exception 'lesson/organization mismatch on quizzes';
  end if;
  return new;
end; $$;

drop trigger if exists trg_quizzes_same_org on public.quizzes;
create trigger trg_quizzes_same_org before insert or update on public.quizzes
  for each row execute function public.guard_same_org_quiz();

create or replace function public.guard_same_org_quiz_question()
returns trigger language plpgsql as $$
declare
  v_opt jsonb;
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.quiz_id is distinct from old.quiz_id
  ) then
    raise exception 'quiz_questions identity fields are immutable';
  end if;
  if not exists (
    select 1 from public.quizzes q
    where q.id = new.quiz_id
      and q.organization_id = new.organization_id
  ) then
    raise exception 'quiz/organization mismatch on quiz_questions';
  end if;
  if new.correct_option >= jsonb_array_length(new.options) then
    raise exception 'correct_option out of range';
  end if;
  for v_opt in select value from jsonb_array_elements(new.options) loop
    if jsonb_typeof(v_opt) <> 'string'
       or char_length(trim(v_opt #>> '{}')) < 1
       or char_length(v_opt #>> '{}') > 500 then
      raise exception 'quiz options must be non-empty strings (max 500 chars)';
    end if;
  end loop;
  return new;
end; $$;

drop trigger if exists trg_quiz_questions_same_org on public.quiz_questions;
create trigger trg_quiz_questions_same_org before insert or update on public.quiz_questions
  for each row execute function public.guard_same_org_quiz_question();

create or replace function public.guard_same_org_quiz_attempt()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.quizzes q
    where q.id = new.quiz_id
      and q.organization_id = new.organization_id
  ) then
    raise exception 'quiz/organization mismatch on quiz_attempts';
  end if;
  return new;
end; $$;

drop trigger if exists trg_quiz_attempts_same_org on public.quiz_attempts;
create trigger trg_quiz_attempts_same_org before insert or update on public.quiz_attempts
  for each row execute function public.guard_same_org_quiz_attempt();

-- Create a quiz + its questions atomically (staff only). p_questions is a
-- JSON array of {prompt, options:[2-4 strings], correct_option:int}.
create or replace function public.create_quiz(
  p_org_id uuid,
  p_lesson_id uuid,
  p_title text,
  p_pass_percent integer,
  p_questions jsonb
)
returns public.quizzes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quiz public.quizzes;
  v_q jsonb;
  v_pos integer := 0;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not public.is_org_staff(p_org_id) then
    raise exception 'only teaching staff can create quizzes' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_title, ''))) < 1
     or char_length(trim(p_title)) > 180 then
    raise exception 'invalid quiz title' using errcode = '22023';
  end if;
  if p_pass_percent is null or p_pass_percent < 1 or p_pass_percent > 100 then
    raise exception 'pass_percent must be between 1 and 100' using errcode = '22023';
  end if;
  if p_questions is null or jsonb_typeof(p_questions) <> 'array' then
    raise exception 'questions must be a JSON array' using errcode = '22023';
  end if;
  v_count := jsonb_array_length(p_questions);
  if v_count < 1 or v_count > 50 then
    raise exception 'a quiz needs between 1 and 50 questions' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.lessons l
    where l.id = p_lesson_id and l.organization_id = p_org_id
  ) then
    raise exception 'lesson not found in organization' using errcode = '42501';
  end if;

  insert into public.quizzes
    (organization_id, lesson_id, author_id, title, pass_percent, question_count)
  values
    (p_org_id, p_lesson_id, auth.uid(), trim(p_title), p_pass_percent, v_count)
  returning * into v_quiz;

  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_pos := v_pos + 1;
    if jsonb_typeof(v_q -> 'options') <> 'array'
       or jsonb_array_length(v_q -> 'options') < 2
       or jsonb_array_length(v_q -> 'options') > 4 then
      raise exception 'each question needs 2 to 4 options' using errcode = '22023';
    end if;
    if (v_q ->> 'correct_option') is null
       or (v_q ->> 'correct_option') !~ '^[0-9]+$'
       or (v_q ->> 'correct_option')::integer >= jsonb_array_length(v_q -> 'options') then
      raise exception 'correct_option out of range' using errcode = '22023';
    end if;
    insert into public.quiz_questions
      (organization_id, quiz_id, position, prompt, options, correct_option)
    values
      (p_org_id, v_quiz.id, v_pos, trim(v_q ->> 'prompt'),
       v_q -> 'options', (v_q ->> 'correct_option')::integer);
  end loop;

  return v_quiz;
end;
$$;

revoke all on function public.create_quiz(uuid, uuid, text, integer, jsonb) from public;
revoke all on function public.create_quiz(uuid, uuid, text, integer, jsonb) from anon;
grant execute on function public.create_quiz(uuid, uuid, text, integer, jsonb) to authenticated;

-- Fetch a quiz for an attempt: metadata + questions WITHOUT correct answers.
create or replace function public.get_quiz_for_attempt(p_quiz_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_quiz public.quizzes;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  select * into v_quiz from public.quizzes where id = p_quiz_id;
  if not found or not public.is_org_member(v_quiz.organization_id) then
    raise exception 'quiz not found' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'id', v_quiz.id,
    'organization_id', v_quiz.organization_id,
    'lesson_id', v_quiz.lesson_id,
    'title', v_quiz.title,
    'pass_percent', v_quiz.pass_percent,
    'question_count', v_quiz.question_count,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', qq.id,
        'position', qq.position,
        'prompt', qq.prompt,
        'options', qq.options
      ) order by qq.position, qq.created_at)
      from public.quiz_questions qq
      where qq.quiz_id = v_quiz.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_quiz_for_attempt(uuid) from public;
revoke all on function public.get_quiz_for_attempt(uuid) from anon;
grant execute on function public.get_quiz_for_attempt(uuid) to authenticated;

-- Submit answers ({question_id: option_index}) and grade server-side.
-- Missing/invalid answers count as wrong; unknown question ids are ignored.
-- The returned attempt never reveals which option was correct.
create or replace function public.submit_quiz_attempt(p_quiz_id uuid, p_answers jsonb)
returns public.quiz_attempts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_quiz public.quizzes;
  v_total integer := 0;
  v_correct integer := 0;
  v_score integer := 0;
  v_attempt public.quiz_attempts;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  select * into v_quiz from public.quizzes where id = p_quiz_id;
  if not found or not public.is_org_member(v_quiz.organization_id) then
    raise exception 'quiz not found' using errcode = '42501';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'answers must be a JSON object' using errcode = '22023';
  end if;

  select count(*)::integer,
         count(*) filter (
           where (p_answers ->> qq.id::text) ~ '^[0-9]+$'
             and (p_answers ->> qq.id::text)::integer = qq.correct_option
         )::integer
    into v_total, v_correct
    from public.quiz_questions qq
   where qq.quiz_id = v_quiz.id;

  if v_total < 1 then
    raise exception 'quiz has no questions' using errcode = '22023';
  end if;
  v_score := round((v_correct::numeric / v_total::numeric) * 100)::integer;

  insert into public.quiz_attempts
    (organization_id, quiz_id, user_id, answers,
     correct_count, total_questions, score_percent, passed)
  values
    (v_quiz.organization_id, v_quiz.id, auth.uid(), p_answers,
     v_correct, v_total, v_score, v_score >= v_quiz.pass_percent)
  returning * into v_attempt;

  return v_attempt;
end;
$$;

revoke all on function public.submit_quiz_attempt(uuid, jsonb) from public;
revoke all on function public.submit_quiz_attempt(uuid, jsonb) from anon;
grant execute on function public.submit_quiz_attempt(uuid, jsonb) to authenticated;

-- Row Level Security
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;

-- Quiz metadata: org members read; staff manage.
drop policy if exists quizzes_select on public.quizzes;
create policy quizzes_select on public.quizzes
  for select using (public.is_org_member(organization_id));

drop policy if exists quizzes_insert_staff on public.quizzes;
create policy quizzes_insert_staff on public.quizzes
  for insert with check (author_id = auth.uid() and public.is_org_staff(organization_id));

drop policy if exists quizzes_update_staff on public.quizzes;
create policy quizzes_update_staff on public.quizzes
  for update using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

drop policy if exists quizzes_delete_staff on public.quizzes;
create policy quizzes_delete_staff on public.quizzes
  for delete using (public.is_org_staff(organization_id));

-- Questions (incl. correct_option): STAFF ONLY. Students never read this
-- table; they use get_quiz_for_attempt / submit_quiz_attempt instead.
drop policy if exists quiz_questions_select_staff on public.quiz_questions;
create policy quiz_questions_select_staff on public.quiz_questions
  for select using (public.is_org_staff(organization_id));

drop policy if exists quiz_questions_insert_staff on public.quiz_questions;
create policy quiz_questions_insert_staff on public.quiz_questions
  for insert with check (public.is_org_staff(organization_id));

drop policy if exists quiz_questions_update_staff on public.quiz_questions;
create policy quiz_questions_update_staff on public.quiz_questions
  for update using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

drop policy if exists quiz_questions_delete_staff on public.quiz_questions;
create policy quiz_questions_delete_staff on public.quiz_questions
  for delete using (public.is_org_staff(organization_id));

-- Attempts: owner or staff read (teacher results); staff may delete.
-- No INSERT/UPDATE policy: rows are created only by submit_quiz_attempt.
drop policy if exists quiz_attempts_select on public.quiz_attempts;
create policy quiz_attempts_select on public.quiz_attempts
  for select using (
    (user_id = auth.uid() and public.is_org_member(organization_id))
    or public.is_org_staff(organization_id)
  );

drop policy if exists quiz_attempts_delete_staff on public.quiz_attempts;
create policy quiz_attempts_delete_staff on public.quiz_attempts
  for delete using (public.is_org_staff(organization_id));

-- Least-privilege grants (RLS governs every row; anon gets nothing).
-- quiz_attempts intentionally has no INSERT/UPDATE grant.
revoke all on public.quizzes from anon;
revoke all on public.quiz_questions from anon;
revoke all on public.quiz_attempts from anon;
grant select, insert, update, delete on public.quizzes to authenticated;
grant select, insert, update, delete on public.quiz_questions to authenticated;
grant select, delete on public.quiz_attempts to authenticated;
