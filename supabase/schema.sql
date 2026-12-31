-- =============================================================================
-- Prism Universal LMS — Phase 2A Database Schema & Row Level Security (Supabase)
-- =============================================================================
-- Notes:
--   * Multi-tenant: every tenant-owned table includes organization_id NOT NULL.
--   * Global-ready: ISO-3166-1 alpha-2 country, ISO-4217 currency, IANA timezone,
--     locale fields, integer minor units for ALL money, UTC timestamptz everywhere.
--   * No hard-coded regional assumptions: regional payment/notification tools
--     live inside organizations.enabled_modules JSONB behind toggles.
--   * Privacy/compliance: strict RLS per org & role, export_my_data() and
--     request_delete_my_data() RPCs, no tracking tables.
--   * Safe to review before applying. Run in Supabase SQL Editor.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Utility Trigger: updated_at in UTC
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------

-- 2.1 User Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  locale text not null default 'en',
  timezone text not null default 'UTC',
  deletion_requested_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.2 Organizations (Tenants)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 140),
  mode text not null check (mode in ('school', 'university', 'academy', 'creator', 'corporate', 'learner')),
  country char(2) not null default 'US' check (country ~ '^[A-Z]{2}$'),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'UTC',
  default_locale text not null default 'en',
  branding jsonb not null default '{}'::jsonb,
  enabled_modules jsonb not null default '{
    "community": true,
    "attendance": false,
    "fees": false,
    "certificates": false,
    "gamification": true,
    "aiTutor": true,
    "payments_mor": false,
    "regional_jazzcash": false,
    "regional_easypaisa": false,
    "regional_raast": false,
    "regional_whatsapp": false
  }'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.3 Memberships (User <-> Organization with Role)
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'teacher', 'student', 'parent')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, user_id)
);

-- 2.4 Invitations (Invite by email before or after user signs up)
create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role text not null check (role in ('admin', 'teacher', 'student', 'parent')),
  invited_by uuid references auth.users(id) on delete set null,
  token uuid not null default gen_random_uuid() unique,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create unique index if not exists idx_org_inv_unique_open
  on public.organization_invitations (organization_id, lower(email))
  where accepted_at is null;

-- 2.5 Containers (Classes / Courses / Batches / Tracks / Study Goals)
create table if not exists public.containers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null default '',
  title text not null check (char_length(trim(title)) between 2 and 180),
  description text not null default '',
  category text not null default 'General',
  cohort text not null default '',
  accent text not null default 'teal' check (accent in ('teal', 'amber', 'cobalt', 'slate')),
  instructor_id uuid references auth.users(id) on delete set null,
  published boolean not null default true,
  price_minor integer not null default 0 check (price_minor >= 0),
  currency char(3) not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.6 Modules (Sections inside a Container)
create table if not exists public.modules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid not null references public.containers(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  position integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.7 Lessons (Video embed URL only — no file uploads in Phase 2A)
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid not null references public.containers(id) on delete cascade,
  module_id uuid not null references public.modules(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  summary text not null default '',
  lesson_type text not null default 'video' check (lesson_type in ('video', 'reading')),
  video_embed_url text check (
    video_embed_url is null
    or video_embed_url = ''
    or video_embed_url ~* '^https://'
  ),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  position integer not null default 0,
  checkpoint jsonb,
  resources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.8 Enrollments
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid not null references public.containers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'withdrawn')),
  enrolled_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (container_id, user_id)
);

-- 2.9 Lesson Progress
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid not null references public.containers(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  completed boolean not null default false,
  progress_pct integer not null default 0 check (progress_pct between 0 and 100),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (lesson_id, user_id)
);

-- 2.10 Attendance Records
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid not null references public.containers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_date date not null,
  status text not null check (status in ('present', 'late', 'absent', 'excused')),
  note text not null default '',
  marked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (container_id, user_id, session_date)
);

-- 2.11 Assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid not null references public.containers(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  instructions text not null default '',
  due_at timestamptz,
  max_score integer not null default 100 check (max_score > 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.12 Submissions
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '',
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'graded')),
  score integer check (score is null or score >= 0),
  feedback text not null default '',
  submitted_at timestamptz,
  graded_by uuid references auth.users(id) on delete set null,
  graded_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (assignment_id, user_id)
);

-- 2.13 Fee Records (Integer minor units + ISO-4217 currency ONLY — zero floats)
create table if not exists public.fee_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid references public.containers(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_label text not null,
  amount_minor integer not null check (amount_minor >= 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  method text not null default 'manual',
  provider text not null default 'manual',
  status text not null default 'pending' check (status in ('pending', 'paid', 'void', 'refunded')),
  receipt_url text check (receipt_url is null or receipt_url = '' or receipt_url ~* '^https://'),
  receipt_reference text,
  receipt_submitted_at timestamptz,
  due_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.14 Certificates (Public read ONLY via verify_certificate RPC)
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid references public.containers(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  verify_id text not null unique,
  holder_name text not null,
  course_title text not null,
  instructor_name text not null default '',
  issued_at timestamptz not null default timezone('utc', now()),
  revoked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.15 Community Posts
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid references public.containers(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  tag text not null default 'Discussion',
  title text not null check (char_length(trim(title)) between 1 and 180),
  body text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.16 Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  container_id uuid references public.containers(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  body text not null default '',
  pinned boolean not null default false,
  published_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.17 Lesson Notes (PRIVATE per-user notes in the Focus Player; own rows only)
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

-- 2.18 Lesson Q&A (Focus Player Q&A tab; org members read & post own)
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

-- 2.19 Community Likes & Replies (XP leaderboard aggregates these)
create table if not exists public.community_post_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (post_id, user_id)
);

create table if not exists public.community_post_replies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2.20 Checkpoint Quizzes (staff create; correct answers staff-only, see 8.11)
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

-- 2.21 Weekly Timetable (staff schedule; members read; see 9.26)
-- start_time/end_time are WALL-CLOCK times in the organization's timezone
-- (stored as `time`, no offset) so weekly entries keep local time across
-- DST. day_of_week: 0 = Sunday … 6 = Saturday (JS convention).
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

-- 2.22 Lesson Resources (staff add https links or upload files; members read; see 9.27)
-- A resource is EITHER an https link (url) OR an uploaded file in the private
-- "lesson-files" Storage bucket (storage_path, see section 10). resource_type
-- is auto-detected from the URL/file name by guard trigger (pdf/video/doc/link).
create table if not exists public.lesson_resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  url text check (
    url is null or (char_length(url) between 12 and 2048 and url ~ '^https://[^[:space:]]+$')
  ),
  storage_path text,
  file_name text,
  file_size bigint check (file_size is null or (file_size >= 0 and file_size <= 10485760)),
  mime_type text,
  resource_type text not null default 'link'
    check (resource_type in ('pdf', 'video', 'doc', 'link')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint lesson_resources_link_or_file_check check (url is not null or storage_path is not null)
);
-- Existing installs (url was NOT NULL before file uploads):
alter table public.lesson_resources add column if not exists storage_path text;
alter table public.lesson_resources add column if not exists file_name text;
alter table public.lesson_resources add column if not exists file_size bigint;
alter table public.lesson_resources add column if not exists mime_type text;
alter table public.lesson_resources alter column url drop not null;

-- 2.23 Privacy / GDPR Requests (Export & Delete-my-data tracking)
create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('export', 'delete')),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'cancelled')),
  requested_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 3. Indexes (organization_id + primary lookup columns)
-- -----------------------------------------------------------------------------
create index if not exists idx_memberships_org_user on public.memberships (organization_id, user_id);
create index if not exists idx_memberships_user on public.memberships (user_id);
create index if not exists idx_org_inv_org on public.organization_invitations (organization_id);
create index if not exists idx_org_inv_email on public.organization_invitations (lower(email));
create index if not exists idx_containers_org on public.containers (organization_id, published);
create index if not exists idx_modules_org_container on public.modules (organization_id, container_id, position);
create index if not exists idx_lessons_org_container on public.lessons (organization_id, container_id, module_id, position);
create index if not exists idx_enrollments_org_user on public.enrollments (organization_id, user_id);
create index if not exists idx_enrollments_org_container on public.enrollments (organization_id, container_id);
create index if not exists idx_progress_org_user on public.lesson_progress (organization_id, user_id);
create index if not exists idx_progress_org_lesson on public.lesson_progress (organization_id, lesson_id);
create index if not exists idx_attendance_org_date on public.attendance_records (organization_id, container_id, session_date);
create index if not exists idx_attendance_org_user on public.attendance_records (organization_id, user_id);
create index if not exists idx_assignments_org_container on public.assignments (organization_id, container_id);
create index if not exists idx_submissions_org_assign on public.submissions (organization_id, assignment_id);
create index if not exists idx_submissions_org_user on public.submissions (organization_id, user_id);
create index if not exists idx_fees_org_status on public.fee_records (organization_id, status);
create index if not exists idx_fees_org_user on public.fee_records (organization_id, user_id);
create index if not exists idx_certs_org_user on public.certificates (organization_id, user_id);
create index if not exists idx_community_org_created on public.community_posts (organization_id, created_at desc);
create index if not exists idx_announcements_org_pub on public.announcements (organization_id, pinned desc, published_at desc);
create index if not exists idx_lesson_notes_org_user_lesson on public.lesson_notes (organization_id, user_id, lesson_id, created_at desc);
create index if not exists idx_lesson_notes_lesson on public.lesson_notes (lesson_id);
create index if not exists idx_lesson_questions_org_lesson on public.lesson_questions (organization_id, lesson_id, created_at desc);
create index if not exists idx_lesson_questions_lesson on public.lesson_questions (lesson_id);
create index if not exists idx_lesson_answers_org_question on public.lesson_answers (organization_id, question_id, created_at);
create index if not exists idx_lesson_answers_question on public.lesson_answers (question_id);
create index if not exists idx_community_likes_org_post on public.community_post_likes (organization_id, post_id);
create index if not exists idx_community_likes_org_user on public.community_post_likes (organization_id, user_id);
create index if not exists idx_community_replies_org_post on public.community_post_replies (organization_id, post_id, created_at);
create index if not exists idx_community_replies_post on public.community_post_replies (post_id);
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

create index if not exists idx_timetable_org_day
  on public.timetable_entries (organization_id, day_of_week, start_time);
create index if not exists idx_timetable_container
  on public.timetable_entries (container_id);

create index if not exists idx_lesson_resources_org_lesson
  on public.lesson_resources (organization_id, lesson_id, created_at desc);
create index if not exists idx_lesson_resources_lesson
  on public.lesson_resources (lesson_id);
create index if not exists idx_privacy_user on public.privacy_requests (user_id, requested_at desc);

-- -----------------------------------------------------------------------------
-- 4. updated_at Triggers on all tables
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'organizations', 'memberships', 'organization_invitations',
    'containers', 'modules', 'lessons', 'enrollments', 'lesson_progress',
    'attendance_records', 'assignments', 'submissions', 'fee_records',
    'certificates', 'community_posts', 'announcements', 'lesson_notes',
    'lesson_questions', 'lesson_answers', 'community_post_replies',
    'quizzes', 'quiz_questions', 'timetable_entries', 'lesson_resources', 'privacy_requests'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 5. Integrity Guards (Prevent cross-org FK mismatch & student self-grading)
-- -----------------------------------------------------------------------------
create or replace function public.guard_same_org_module()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.containers c
    where c.id = new.container_id and c.organization_id = new.organization_id
  ) then
    raise exception 'container_id does not belong to organization_id';
  end if;
  return new;
end; $$;

drop trigger if exists trg_modules_same_org on public.modules;
create trigger trg_modules_same_org before insert or update on public.modules
  for each row execute function public.guard_same_org_module();

create or replace function public.guard_same_org_lesson()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.modules m
    where m.id = new.module_id
      and m.container_id = new.container_id
      and m.organization_id = new.organization_id
  ) then
    raise exception 'module/container/organization mismatch on lesson';
  end if;
  return new;
end; $$;

drop trigger if exists trg_lessons_same_org on public.lessons;
create trigger trg_lessons_same_org before insert or update on public.lessons
  for each row execute function public.guard_same_org_lesson();

create or replace function public.guard_same_org_progress()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.lessons l
    where l.id = new.lesson_id
      and l.container_id = new.container_id
      and l.organization_id = new.organization_id
  ) then
    raise exception 'lesson/container/organization mismatch on lesson_progress';
  end if;
  return new;
end; $$;

drop trigger if exists trg_progress_same_org on public.lesson_progress;
create trigger trg_progress_same_org before insert or update on public.lesson_progress
  for each row execute function public.guard_same_org_progress();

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

create or replace function public.guard_same_org_community_like()
returns trigger language plpgsql as $$
declare
  v_author uuid;
begin
  select p.author_id into v_author
  from public.community_posts p
  where p.id = new.post_id
    and p.organization_id = new.organization_id;
  if v_author is null then
    raise exception 'post/organization mismatch on community_post_likes';
  end if;
  if v_author = new.user_id then
    raise exception 'you cannot like your own post';
  end if;
  return new;
end; $$;

drop trigger if exists trg_community_post_likes_same_org on public.community_post_likes;
create trigger trg_community_post_likes_same_org before insert or update on public.community_post_likes
  for each row execute function public.guard_same_org_community_like();

create or replace function public.guard_same_org_community_reply()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and (
    new.organization_id is distinct from old.organization_id
    or new.post_id is distinct from old.post_id
    or new.author_id is distinct from old.author_id
  ) then
    raise exception 'community_post_replies identity fields are immutable';
  end if;
  if not exists (
    select 1 from public.community_posts p
    where p.id = new.post_id
      and p.organization_id = new.organization_id
  ) then
    raise exception 'post/organization mismatch on community_post_replies';
  end if;
  return new;
end; $$;

drop trigger if exists trg_community_post_replies_same_org on public.community_post_replies;
create trigger trg_community_post_replies_same_org before insert or update on public.community_post_replies
  for each row execute function public.guard_same_org_community_reply();

-- Auto-create profile when a new Supabase Auth user signs up
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, locale, timezone)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'locale', 'en'),
    coalesce(new.raw_user_meta_data->>'timezone', 'UTC')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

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

-- Timetable guard: container must belong to the row's organization;
-- identity fields immutable.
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

-- -----------------------------------------------------------------------------
-- 6. SECURITY DEFINER Authorization Helpers (prevent RLS recursion)
-- -----------------------------------------------------------------------------
create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function public.has_org_role(p_org_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = any(p_roles)
  );
$$;

create or replace function public.is_org_staff(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_org_role(p_org_id, array['owner', 'admin', 'teacher']);
$$;

create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_org_role(p_org_id, array['owner', 'admin']);
$$;

-- -----------------------------------------------------------------------------
-- 7. Guard Submission Grading Fields (even if student submits UPDATE)
-- -----------------------------------------------------------------------------
create or replace function public.guard_submission_grading()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_org_staff(new.organization_id) then
    if tg_op = 'INSERT' then
      new.score = null;
      new.feedback = '';
      new.graded_by = null;
      new.graded_at = null;
      if new.status = 'graded' then
        raise exception 'students cannot mark submissions as graded';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.score is distinct from old.score
         or new.feedback is distinct from old.feedback
         or new.graded_by is distinct from old.graded_by
         or new.graded_at is distinct from old.graded_at
         or new.status = 'graded' then
        raise exception 'only teaching staff can grade submissions';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_submissions_guard on public.submissions;
create trigger trg_submissions_guard before insert or update on public.submissions
  for each row execute function public.guard_submission_grading();

-- -----------------------------------------------------------------------------
-- 8. Application RPCs (Least-Privilege Entry Points)
-- -----------------------------------------------------------------------------

-- 8.1 Create organization + attach creator as owner atomically
create or replace function public.create_organization_with_owner(
  p_name text,
  p_mode text,
  p_country char(2) default 'US',
  p_currency char(3) default 'USD',
  p_timezone text default 'UTC',
  p_default_locale text default 'en',
  p_enabled_modules jsonb default null
)
returns public.organizations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org public.organizations;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  insert into public.organizations (
    name, mode, country, currency, timezone, default_locale,
    enabled_modules, created_by
  )
  values (
    trim(p_name),
    p_mode,
    upper(p_country),
    upper(p_currency),
    coalesce(nullif(trim(p_timezone), ''), 'UTC'),
    coalesce(nullif(trim(p_default_locale), ''), 'en'),
    coalesce(p_enabled_modules, '{}'::jsonb),
    auth.uid()
  )
  returning * into v_org;

  insert into public.memberships (organization_id, user_id, role, status)
  values (v_org.id, auth.uid(), 'owner', 'active');

  return v_org;
end;
$$;

-- 8.2 Invite or immediately attach a member by email (owner/admin only)
create or replace function public.invite_org_member(
  p_org_id uuid,
  p_email text,
  p_role text default 'student',
  p_container_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_existing_user uuid;
  v_inv_id uuid;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can invite members';
  end if;
  if p_role not in ('admin', 'teacher', 'student', 'parent') then
    raise exception 'invalid role';
  end if;
  if p_container_id is not null and not exists (
    select 1 from public.containers c where c.id = p_container_id and c.organization_id = p_org_id
  ) then
    raise exception 'container does not belong to this organization';
  end if;

  select id into v_existing_user from auth.users where lower(email) = v_email limit 1;

  if v_existing_user is not null then
    insert into public.memberships (organization_id, user_id, role, status)
    values (p_org_id, v_existing_user, p_role, 'active')
    on conflict (organization_id, user_id) do update set role = excluded.role, status = 'active';

    if p_container_id is not null then
      insert into public.enrollments (organization_id, container_id, user_id, status)
      values (p_org_id, p_container_id, v_existing_user, 'active')
      on conflict (container_id, user_id) do nothing;
    end if;

    return jsonb_build_object('status', 'added', 'email', v_email, 'role', p_role, 'user_id', v_existing_user);
  end if;

  insert into public.organization_invitations (organization_id, email, role, invited_by)
  values (p_org_id, v_email, p_role, auth.uid())
  on conflict (organization_id, lower(email)) where accepted_at is null
  do update set role = excluded.role, updated_at = timezone('utc', now())
  returning id into v_inv_id;

  return jsonb_build_object('status', 'invited', 'email', v_email, 'role', p_role, 'invitation_id', v_inv_id);
end;
$$;

-- 8.3 Accept pending invitations matching the signed-in user's email
create or replace function public.accept_my_invitations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_count integer := 0;
  v_inv record;
begin
  if auth.uid() is null then
    return 0;
  end if;
  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_email is null then
    return 0;
  end if;

  for v_inv in
    select * from public.organization_invitations
    where lower(email) = v_email and accepted_at is null
  loop
    insert into public.memberships (organization_id, user_id, role, status)
    values (v_inv.organization_id, auth.uid(), v_inv.role, 'active')
    on conflict (organization_id, user_id) do nothing;

    update public.organization_invitations
    set accepted_by = auth.uid(), accepted_at = timezone('utc', now())
    where id = v_inv.id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- 8.4 Public Read-Only Certificate Verification RPC (exposes minimal fields ONLY)
create or replace function public.verify_certificate(p_verify_id text)
returns table (
  verify_id text,
  holder_name text,
  course_title text,
  issued_at timestamptz,
  is_valid boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.verify_id,
    c.holder_name,
    c.course_title,
    c.issued_at,
    (c.revoked_at is null) as is_valid
  from public.certificates c
  where c.verify_id = trim(p_verify_id)
  limit 1;
$$;

-- 8.5 Privacy: Export My Own Data (JSONB)
create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  return jsonb_build_object(
    'exported_at_utc', timezone('utc', now()),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'memberships', coalesce((select jsonb_agg(to_jsonb(m)) from public.memberships m where m.user_id = auth.uid()), '[]'::jsonb),
    'enrollments', coalesce((select jsonb_agg(to_jsonb(e)) from public.enrollments e where e.user_id = auth.uid()), '[]'::jsonb),
    'lesson_progress', coalesce((select jsonb_agg(to_jsonb(lp)) from public.lesson_progress lp where lp.user_id = auth.uid()), '[]'::jsonb),
    'attendance_records', coalesce((select jsonb_agg(to_jsonb(ar)) from public.attendance_records ar where ar.user_id = auth.uid()), '[]'::jsonb),
    'submissions', coalesce((select jsonb_agg(to_jsonb(s)) from public.submissions s where s.user_id = auth.uid()), '[]'::jsonb),
    'fee_records', coalesce((select jsonb_agg(to_jsonb(f)) from public.fee_records f where f.user_id = auth.uid()), '[]'::jsonb),
    'certificates', coalesce((select jsonb_agg(to_jsonb(c)) from public.certificates c where c.user_id = auth.uid()), '[]'::jsonb),
    'lesson_notes', coalesce((select jsonb_agg(to_jsonb(ln)) from public.lesson_notes ln where ln.user_id = auth.uid()), '[]'::jsonb),
    'lesson_questions', coalesce((select jsonb_agg(to_jsonb(lq)) from public.lesson_questions lq where lq.author_id = auth.uid()), '[]'::jsonb),
    'lesson_answers', coalesce((select jsonb_agg(to_jsonb(la)) from public.lesson_answers la where la.author_id = auth.uid()), '[]'::jsonb),
    'community_posts', coalesce((select jsonb_agg(to_jsonb(cp)) from public.community_posts cp where cp.author_id = auth.uid()), '[]'::jsonb),
    'community_post_likes', coalesce((select jsonb_agg(to_jsonb(cl)) from public.community_post_likes cl where cl.user_id = auth.uid()), '[]'::jsonb),
    'community_post_replies', coalesce((select jsonb_agg(to_jsonb(cr)) from public.community_post_replies cr where cr.author_id = auth.uid()), '[]'::jsonb),
    'quiz_attempts', coalesce((select jsonb_agg(to_jsonb(qa)) from public.quiz_attempts qa where qa.user_id = auth.uid()), '[]'::jsonb),
    'timetable_entries', coalesce((select jsonb_agg(to_jsonb(te)) from public.timetable_entries te where te.author_id = auth.uid()), '[]'::jsonb),
    'lesson_resources', coalesce((select jsonb_agg(to_jsonb(lr)) from public.lesson_resources lr where lr.author_id = auth.uid()), '[]'::jsonb)
  );
end;
$$;

-- 8.6 Privacy: Request Delete My Data
create or replace function public.request_delete_my_data()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  update public.profiles
  set deletion_requested_at = timezone('utc', now())
  where id = auth.uid();

  insert into public.privacy_requests (user_id, request_type, status)
  values (auth.uid(), 'delete', 'pending')
  returning id into v_req_id;

  return v_req_id;
end;
$$;

-- 8.7 Manual fee receipt submission (student submits own pending fee receipt;
-- RLS write stays admin-only, status stays pending until admin verifies)
alter table public.fee_records
  add column if not exists receipt_reference text;
alter table public.fee_records
  add column if not exists receipt_submitted_at timestamptz;

create or replace function public.submit_fee_receipt(
  p_fee_id uuid,
  p_method text,
  p_receipt_url text,
  p_reference text
)
returns public.fee_records
language plpgsql
security definer
set search_path = public
as $$
declare
  v_method text := lower(trim(coalesce(p_method, '')));
  v_url text := nullif(trim(coalesce(p_receipt_url, '')), '');
  v_ref text := nullif(trim(coalesce(p_reference, '')), '');
  v_row public.fee_records;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if v_method not in ('jazzcash', 'easypaisa', 'raast', 'bank_transfer', 'cash', 'manual') then
    raise exception 'invalid payment method: %', v_method using errcode = '22023';
  end if;

  if v_url is not null and v_url !~* '^https://' then
    raise exception 'receipt_url must start with https://' using errcode = '22023';
  end if;

  if v_ref is not null and length(v_ref) > 120 then
    raise exception 'receipt reference too long (max 120 characters)' using errcode = '22023';
  end if;

  if v_ref is null and v_url is null then
    raise exception 'provide a transaction reference or a receipt link' using errcode = '22023';
  end if;

  update public.fee_records
     set method = v_method,
         provider = v_method,
         receipt_url = v_url,
         receipt_reference = v_ref,
         receipt_submitted_at = timezone('utc', now()),
         verified_by = null,
         verified_at = null
   where id = p_fee_id
     and user_id = auth.uid()
     and status = 'pending'
  returning * into v_row;

  if not found then
    raise exception 'fee record not found, not yours, or not pending' using errcode = '42501';
  end if;

  return v_row;
end;
$$;

revoke all on function public.submit_fee_receipt(uuid, text, text, text) from public;
revoke all on function public.submit_fee_receipt(uuid, text, text, text) from anon;
grant execute on function public.submit_fee_receipt(uuid, text, text, text) to authenticated;

-- 8.8 Lesson Q&A: accept / un-accept an answer (question author or staff only;
-- accepting clears any previously accepted answer on the same question)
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

-- 8.9 Community XP leaderboard (member-only; XP from real activity)
-- XP leaderboard for one organization. Caller must be an active member;
-- only active members are ranked. SECURITY DEFINER so aggregates can read
-- across members' activity rows that RLS would otherwise hide, while the
-- membership check keeps other tenants out entirely.
create or replace function public.org_leaderboard(p_org_id uuid)
returns table (
  user_id uuid,
  display_name text,
  role text,
  xp bigint,
  posts bigint,
  replies bigint,
  likes_received bigint,
  lessons_completed bigint,
  assignments_submitted bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_org_member(p_org_id) then
    raise exception 'only organization members can view the leaderboard'
      using errcode = '42501';
  end if;

  return query
  select
    m.user_id,
    coalesce(nullif(trim(pr.full_name), ''), split_part(coalesce(pr.email, ''), '@', 1), 'Member') as display_name,
    m.role,
    (coalesce(p.cnt, 0) * 10
     + coalesce(r.cnt, 0) * 5
     + coalesce(l.cnt, 0) * 2
     + coalesce(lp.cnt, 0) * 20
     + coalesce(s.cnt, 0) * 15)::bigint as xp,
    coalesce(p.cnt, 0)::bigint,
    coalesce(r.cnt, 0)::bigint,
    coalesce(l.cnt, 0)::bigint,
    coalesce(lp.cnt, 0)::bigint,
    coalesce(s.cnt, 0)::bigint
  from public.memberships m
  left join public.profiles pr on pr.id = m.user_id
  left join (
    select author_id, count(*) as cnt
    from public.community_posts
    where organization_id = p_org_id
    group by author_id
  ) p on p.author_id = m.user_id
  left join (
    select author_id, count(*) as cnt
    from public.community_post_replies
    where organization_id = p_org_id
    group by author_id
  ) r on r.author_id = m.user_id
  left join (
    select cp.author_id, count(*) as cnt
    from public.community_post_likes lk
    join public.community_posts cp on cp.id = lk.post_id
    where lk.organization_id = p_org_id
    group by cp.author_id
  ) l on l.author_id = m.user_id
  left join (
    select user_id, count(*) as cnt
    from public.lesson_progress
    where organization_id = p_org_id and completed = true
    group by user_id
  ) lp on lp.user_id = m.user_id
  left join (
    select user_id, count(*) as cnt
    from public.submissions
    where organization_id = p_org_id and status in ('submitted', 'graded')
    group by user_id
  ) s on s.user_id = m.user_id
  where m.organization_id = p_org_id
    and m.status = 'active'
  order by xp desc, display_name asc;
end;
$$;

revoke all on function public.org_leaderboard(uuid) from public;
revoke all on function public.org_leaderboard(uuid) from anon;
grant execute on function public.org_leaderboard(uuid) to authenticated;

-- 8.10 Member management (owner/admin RPCs + owner/last-admin guard trigger;
-- see supabase/member_management.sql for the idempotent live migration)
-- ---------------------------------------------------------------------------
-- Guard trigger: owner protection + last-admin protection on ANY write path
-- (direct PostgREST table update/delete, invite upsert, or the RPCs below).
-- auth.uid() is null for SQL Editor / service contexts, which stay allowed.
-- ---------------------------------------------------------------------------
create or replace function public.guard_membership_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_count integer;
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.organization_id <> old.organization_id or new.user_id <> old.user_id then
      raise exception 'membership identity is immutable' using errcode = '42501';
    end if;
    if old.role = 'owner' and new.role <> 'owner' then
      raise exception 'the organization owner cannot be demoted' using errcode = '42501';
    end if;
    if new.role = 'owner' and old.role <> 'owner' then
      raise exception 'owner role cannot be assigned here' using errcode = '42501';
    end if;
    if (new.role <> old.role or new.status <> old.status)
       and not public.is_org_admin(old.organization_id) then
      raise exception 'only organization owners or admins can change members' using errcode = '42501';
    end if;
    if old.user_id = auth.uid()
       and old.role in ('owner', 'admin')
       and new.role not in ('owner', 'admin') then
      select count(*) into v_admin_count
      from public.memberships
      where organization_id = old.organization_id
        and status = 'active'
        and role in ('owner', 'admin');
      if v_admin_count <= 1 then
        raise exception 'you cannot demote yourself as the last admin' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  -- DELETE
  if old.role = 'owner' then
    raise exception 'the organization owner cannot be removed' using errcode = '42501';
  end if;
  if not public.is_org_admin(old.organization_id) then
    raise exception 'only organization owners or admins can remove members' using errcode = '42501';
  end if;
  if old.user_id = auth.uid() then
    select count(*) into v_admin_count
    from public.memberships
    where organization_id = old.organization_id
      and status = 'active'
      and role in ('owner', 'admin');
    if v_admin_count <= 1 then
      raise exception 'you cannot remove yourself as the last admin' using errcode = '42501';
    end if;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_memberships_guard_change on public.memberships;
create trigger trg_memberships_guard_change
  before update or delete on public.memberships
  for each row execute function public.guard_membership_change();

-- Tighten direct-API updates: owner rows are not updatable at all.
drop policy if exists memberships_update_admin on public.memberships;
create policy memberships_update_admin on public.memberships
  for update using (public.is_org_admin(organization_id) and role <> 'owner')
  with check (public.is_org_admin(organization_id) and role <> 'owner');

-- ---------------------------------------------------------------------------
-- invite_org_member: never demote the owner (or error) on re-invite.
-- Same signature/behaviour as schema.sql 8.2 otherwise.
-- ---------------------------------------------------------------------------
create or replace function public.invite_org_member(
  p_org_id uuid,
  p_email text,
  p_role text default 'student',
  p_container_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(p_email));
  v_existing_user uuid;
  v_existing_role text;
  v_inv_id uuid;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can invite members';
  end if;
  if p_role not in ('admin', 'teacher', 'student', 'parent') then
    raise exception 'invalid role';
  end if;
  if p_container_id is not null and not exists (
    select 1 from public.containers c where c.id = p_container_id and c.organization_id = p_org_id
  ) then
    raise exception 'container does not belong to this organization';
  end if;

  select id into v_existing_user from auth.users where lower(email) = v_email limit 1;

  if v_existing_user is not null then
    select role into v_existing_role
    from public.memberships
    where organization_id = p_org_id and user_id = v_existing_user;

    if v_existing_role = 'owner' then
      return jsonb_build_object('status', 'already_member', 'email', v_email, 'role', 'owner', 'user_id', v_existing_user);
    end if;

    insert into public.memberships (organization_id, user_id, role, status)
    values (p_org_id, v_existing_user, p_role, 'active')
    on conflict (organization_id, user_id) do update set role = excluded.role, status = 'active';

    if p_container_id is not null then
      insert into public.enrollments (organization_id, container_id, user_id, status)
      values (p_org_id, p_container_id, v_existing_user, 'active')
      on conflict (container_id, user_id) do nothing;
    end if;

    return jsonb_build_object('status', 'added', 'email', v_email, 'role', p_role, 'user_id', v_existing_user);
  end if;

  insert into public.organization_invitations (organization_id, email, role, invited_by)
  values (p_org_id, v_email, p_role, auth.uid())
  on conflict (organization_id, lower(email)) where accepted_at is null
  do update set role = excluded.role, updated_at = timezone('utc', now())
  returning id into v_inv_id;

  return jsonb_build_object('status', 'invited', 'email', v_email, 'role', p_role, 'invitation_id', v_inv_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Member management RPCs (owner/admin only)
-- ---------------------------------------------------------------------------
create or replace function public.list_org_members(p_org_id uuid)
returns table (
  membership_id uuid,
  user_id uuid,
  full_name text,
  email text,
  role text,
  status text,
  created_at timestamptz,
  is_self boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can list members' using errcode = '42501';
  end if;
  return query
  select
    m.id,
    m.user_id,
    coalesce(nullif(trim(pr.full_name), ''), split_part(coalesce(pr.email, u.email, ''), '@', 1)),
    coalesce(pr.email, u.email, ''),
    m.role,
    m.status,
    m.created_at,
    (m.user_id = auth.uid())
  from public.memberships m
  left join public.profiles pr on pr.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.organization_id = p_org_id
  order by
    case m.role when 'owner' then 0 when 'admin' then 1 when 'teacher' then 2 when 'parent' then 3 else 4 end,
    coalesce(pr.full_name, pr.email, u.email, '') asc;
end;
$$;

create or replace function public.list_org_invitations(p_org_id uuid)
returns table (
  invitation_id uuid,
  email text,
  role text,
  created_at timestamptz,
  invited_by_name text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can list invitations' using errcode = '42501';
  end if;
  return query
  select
    i.id,
    i.email,
    i.role,
    i.created_at,
    coalesce(nullif(trim(pr.full_name), ''), pr.email, '')
  from public.organization_invitations i
  left join public.profiles pr on pr.id = i.invited_by
  where i.organization_id = p_org_id
    and i.accepted_at is null
  order by i.created_at desc;
end;
$$;

create or replace function public.change_member_role(
  p_org_id uuid,
  p_membership_id uuid,
  p_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.memberships;
  v_admin_count integer;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can change member roles' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'teacher', 'student') then
    raise exception 'invalid role: %', p_role using errcode = '22023';
  end if;

  select * into v_target
  from public.memberships
  where id = p_membership_id and organization_id = p_org_id;
  if not found then
    raise exception 'member not found in this organization' using errcode = '42501';
  end if;
  if v_target.role = 'owner' then
    raise exception 'the organization owner cannot be demoted' using errcode = '42501';
  end if;
  if v_target.user_id = auth.uid() and p_role <> 'admin' then
    select count(*) into v_admin_count
    from public.memberships
    where organization_id = p_org_id
      and status = 'active'
      and role in ('owner', 'admin');
    if v_admin_count <= 1 then
      raise exception 'you cannot demote yourself as the last admin' using errcode = '42501';
    end if;
  end if;

  update public.memberships
     set role = p_role
   where id = p_membership_id and organization_id = p_org_id
  returning * into v_target;

  return jsonb_build_object(
    'membership_id', v_target.id,
    'user_id', v_target.user_id,
    'role', v_target.role,
    'status', v_target.status
  );
end;
$$;

create or replace function public.remove_org_member(
  p_org_id uuid,
  p_membership_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.memberships;
  v_admin_count integer;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can remove members' using errcode = '42501';
  end if;

  select * into v_target
  from public.memberships
  where id = p_membership_id and organization_id = p_org_id;
  if not found then
    raise exception 'member not found in this organization' using errcode = '42501';
  end if;
  if v_target.role = 'owner' then
    raise exception 'the organization owner cannot be removed' using errcode = '42501';
  end if;
  if v_target.user_id = auth.uid() then
    select count(*) into v_admin_count
    from public.memberships
    where organization_id = p_org_id
      and status = 'active'
      and role in ('owner', 'admin');
    if v_admin_count <= 1 then
      raise exception 'you cannot remove yourself as the last admin' using errcode = '42501';
    end if;
  end if;

  delete from public.memberships
   where id = p_membership_id and organization_id = p_org_id;

  return jsonb_build_object(
    'membership_id', v_target.id,
    'user_id', v_target.user_id,
    'role', v_target.role,
    'removed', true
  );
end;
$$;

create or replace function public.revoke_org_invitation(
  p_org_id uuid,
  p_invitation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv public.organization_invitations;
begin
  if not public.is_org_admin(p_org_id) then
    raise exception 'only organization owners or admins can revoke invitations' using errcode = '42501';
  end if;

  delete from public.organization_invitations
   where id = p_invitation_id
     and organization_id = p_org_id
     and accepted_at is null
  returning * into v_inv;
  if not found then
    raise exception 'pending invitation not found in this organization' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'invitation_id', v_inv.id,
    'email', v_inv.email,
    'role', v_inv.role,
    'revoked', true
  );
end;
$$;

revoke all on function public.list_org_members(uuid) from public;
revoke all on function public.list_org_members(uuid) from anon;
grant execute on function public.list_org_members(uuid) to authenticated;

revoke all on function public.list_org_invitations(uuid) from public;
revoke all on function public.list_org_invitations(uuid) from anon;
grant execute on function public.list_org_invitations(uuid) to authenticated;

revoke all on function public.change_member_role(uuid, uuid, text) from public;
revoke all on function public.change_member_role(uuid, uuid, text) from anon;
grant execute on function public.change_member_role(uuid, uuid, text) to authenticated;

revoke all on function public.remove_org_member(uuid, uuid) from public;
revoke all on function public.remove_org_member(uuid, uuid) from anon;
grant execute on function public.remove_org_member(uuid, uuid) to authenticated;

revoke all on function public.revoke_org_invitation(uuid, uuid) from public;
revoke all on function public.revoke_org_invitation(uuid, uuid) from anon;
grant execute on function public.revoke_org_invitation(uuid, uuid) to authenticated;

-- 8.11 Checkpoint quizzes (create staff-only; attempt fetch strips correct
-- answers; submit grades server-side; see supabase/quizzes.sql)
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

-- Restrict table & RPC grants cleanly (least privilege; RLS governs every row)
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;

grant select, update on public.profiles to authenticated;
grant select, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.memberships to authenticated;
grant select, insert, delete on public.organization_invitations to authenticated;
grant select, insert, update, delete on
  public.containers,
  public.modules,
  public.lessons,
  public.enrollments,
  public.lesson_progress,
  public.attendance_records,
  public.assignments,
  public.submissions,
  public.fee_records,
  public.certificates,
  public.community_posts,
  public.announcements,
  public.lesson_notes,
  public.lesson_questions,
  public.lesson_answers
to authenticated;
grant select, insert, delete on public.community_post_likes to authenticated;
grant select, insert, delete on public.community_post_replies to authenticated;
grant select, insert, update, delete on public.quizzes to authenticated;
grant select, insert, update, delete on public.quiz_questions to authenticated;
grant select, delete on public.quiz_attempts to authenticated;
grant select, insert, update, delete on public.timetable_entries to authenticated;
grant select, insert, update, delete on public.lesson_resources to authenticated;
grant select, insert on public.privacy_requests to authenticated;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

revoke all on function public.create_organization_with_owner(text, text, char, char, text, text, jsonb) from public;
grant execute on function public.create_organization_with_owner(text, text, char, char, text, text, jsonb) to authenticated;

revoke all on function public.invite_org_member(uuid, text, text, uuid) from public;
grant execute on function public.invite_org_member(uuid, text, text, uuid) to authenticated;

revoke all on function public.accept_my_invitations() from public;
grant execute on function public.accept_my_invitations() to authenticated;

revoke all on function public.export_my_data() from public;
grant execute on function public.export_my_data() to authenticated;

revoke all on function public.request_delete_my_data() from public;
grant execute on function public.request_delete_my_data() to authenticated;

-- -----------------------------------------------------------------------------
-- 9. Row Level Security (ENABLE on EVERY table + strict tenant/role policies)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.containers enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.attendance_records enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.fee_records enable row level security;
alter table public.certificates enable row level security;
alter table public.community_posts enable row level security;
alter table public.announcements enable row level security;
alter table public.lesson_notes enable row level security;
alter table public.lesson_questions enable row level security;
alter table public.lesson_answers enable row level security;
alter table public.community_post_likes enable row level security;
alter table public.community_post_replies enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.lesson_resources enable row level security;
alter table public.privacy_requests enable row level security;

-- 9.1 profiles
drop policy if exists profiles_select_own_or_shared_org on public.profiles;
create policy profiles_select_own_or_shared_org on public.profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1 from public.memberships m_me
      join public.memberships m_them on m_them.organization_id = m_me.organization_id
      where m_me.user_id = auth.uid()
        and m_me.role in ('owner', 'admin', 'teacher')
        and m_them.user_id = profiles.id
        and m_me.status = 'active'
        and m_them.status = 'active'
    )
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- 9.2 organizations (INSERT via create_organization_with_owner RPC only)
drop policy if exists orgs_select_member on public.organizations;
create policy orgs_select_member on public.organizations
  for select using (public.is_org_member(id));

drop policy if exists orgs_update_admin on public.organizations;
create policy orgs_update_admin on public.organizations
  for update using (public.is_org_admin(id)) with check (public.is_org_admin(id));

drop policy if exists orgs_delete_owner on public.organizations;
create policy orgs_delete_owner on public.organizations
  for delete using (public.has_org_role(id, array['owner']));

-- 9.3 memberships (admins manage; members can read own or staff read org roster)
drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships
  for select using (user_id = auth.uid() or public.is_org_staff(organization_id));

drop policy if exists memberships_insert_admin on public.memberships;
create policy memberships_insert_admin on public.memberships
  for insert with check (public.is_org_admin(organization_id) and role <> 'owner');

drop policy if exists memberships_update_admin on public.memberships;
create policy memberships_update_admin on public.memberships
  for update using (public.is_org_admin(organization_id) and role <> 'owner')
  with check (public.is_org_admin(organization_id) and role <> 'owner');

drop policy if exists memberships_delete_admin on public.memberships;
create policy memberships_delete_admin on public.memberships
  for delete using (public.is_org_admin(organization_id) and role <> 'owner');

-- 9.4 organization_invitations (admin only)
drop policy if exists inv_select_admin on public.organization_invitations;
create policy inv_select_admin on public.organization_invitations
  for select using (public.is_org_admin(organization_id));

drop policy if exists inv_insert_admin on public.organization_invitations;
create policy inv_insert_admin on public.organization_invitations
  for insert with check (public.is_org_admin(organization_id));

drop policy if exists inv_delete_admin on public.organization_invitations;
create policy inv_delete_admin on public.organization_invitations
  for delete using (public.is_org_admin(organization_id));

-- 9.5 containers (members read published; staff read all & manage)
drop policy if exists containers_select on public.containers;
create policy containers_select on public.containers
  for select using (
    public.is_org_staff(organization_id)
    or (public.is_org_member(organization_id) and published = true)
  );

drop policy if exists containers_insert_staff on public.containers;
create policy containers_insert_staff on public.containers
  for insert with check (public.is_org_staff(organization_id));

drop policy if exists containers_update_staff on public.containers;
create policy containers_update_staff on public.containers
  for update using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

drop policy if exists containers_delete_admin on public.containers;
create policy containers_delete_admin on public.containers
  for delete using (public.is_org_admin(organization_id));

-- 9.6 modules (members read; staff manage)
drop policy if exists modules_select on public.modules;
create policy modules_select on public.modules
  for select using (public.is_org_member(organization_id));

drop policy if exists modules_write_staff on public.modules;
create policy modules_write_staff on public.modules
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.7 lessons (members read; staff manage)
drop policy if exists lessons_select on public.lessons;
create policy lessons_select on public.lessons
  for select using (public.is_org_member(organization_id));

drop policy if exists lessons_write_staff on public.lessons;
create policy lessons_write_staff on public.lessons
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.8 enrollments (student reads own; staff reads & manages org)
drop policy if exists enrollments_select on public.enrollments;
create policy enrollments_select on public.enrollments
  for select using (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

drop policy if exists enrollments_write_staff on public.enrollments;
create policy enrollments_write_staff on public.enrollments
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.9 lesson_progress (student manages OWN row only; staff reads ALL in org)
drop policy if exists progress_select on public.lesson_progress;
create policy progress_select on public.lesson_progress
  for select using (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

drop policy if exists progress_insert_own on public.lesson_progress;
create policy progress_insert_own on public.lesson_progress
  for insert with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists progress_update_own on public.lesson_progress;
create policy progress_update_own on public.lesson_progress
  for update using (user_id = auth.uid() and public.is_org_member(organization_id))
  with check (user_id = auth.uid() and public.is_org_member(organization_id));

-- 9.10 attendance_records (student reads own; staff reads & marks org)
drop policy if exists attendance_select on public.attendance_records;
create policy attendance_select on public.attendance_records
  for select using (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

drop policy if exists attendance_write_staff on public.attendance_records;
create policy attendance_write_staff on public.attendance_records
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.11 assignments (members read; staff manage)
drop policy if exists assignments_select on public.assignments;
create policy assignments_select on public.assignments
  for select using (public.is_org_member(organization_id));

drop policy if exists assignments_write_staff on public.assignments;
create policy assignments_write_staff on public.assignments
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.12 submissions (student writes own non-graded fields; staff reads & grades)
drop policy if exists submissions_select on public.submissions;
create policy submissions_select on public.submissions
  for select using (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

drop policy if exists submissions_insert_own on public.submissions;
create policy submissions_insert_own on public.submissions
  for insert with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists submissions_update_own_or_staff on public.submissions;
create policy submissions_update_own_or_staff on public.submissions
  for update using (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id) and status <> 'graded')
  )
  with check (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

-- 9.13 fee_records (student reads own; owner/admin ONLY write/verify!)
drop policy if exists fees_select on public.fee_records;
create policy fees_select on public.fee_records
  for select using (
    public.is_org_admin(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

drop policy if exists fees_write_admin on public.fee_records;
create policy fees_write_admin on public.fee_records
  for all using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id));

-- 9.14 certificates (NO public SELECT! Public uses verify_certificate RPC only)
drop policy if exists certs_select on public.certificates;
create policy certs_select on public.certificates
  for select using (
    public.is_org_staff(organization_id)
    or (user_id = auth.uid() and public.is_org_member(organization_id))
  );

drop policy if exists certs_write_staff on public.certificates;
create policy certs_write_staff on public.certificates
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.15 community_posts (org members read & post own; author/admin edit/delete)
drop policy if exists community_select on public.community_posts;
create policy community_select on public.community_posts
  for select using (public.is_org_member(organization_id));

drop policy if exists community_insert on public.community_posts;
create policy community_insert on public.community_posts
  for insert with check (author_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists community_update on public.community_posts;
create policy community_update on public.community_posts
  for update using (author_id = auth.uid() or public.is_org_admin(organization_id))
  with check (public.is_org_member(organization_id));

drop policy if exists community_delete on public.community_posts;
create policy community_delete on public.community_posts
  for delete using (author_id = auth.uid() or public.is_org_admin(organization_id));

-- 9.16 announcements (org members read; staff write)
drop policy if exists announcements_select on public.announcements;
create policy announcements_select on public.announcements
  for select using (public.is_org_member(organization_id));

drop policy if exists announcements_write_staff on public.announcements;
create policy announcements_write_staff on public.announcements
  for all using (public.is_org_staff(organization_id))
  with check (public.is_org_staff(organization_id));

-- 9.17 lesson_notes (PRIVATE: own rows only + active org membership; staff cannot read)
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

-- 9.18 lesson_questions (members read & post own; author/staff update/delete)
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

-- 9.19 lesson_answers (members read & post own; author/staff update/delete;
-- is_accepted changes only via accept_lesson_answer RPC, guard-enforced)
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

-- 9.20 community_post_likes (members read; like/unlike own only, no self-like)
drop policy if exists community_likes_select on public.community_post_likes;
create policy community_likes_select on public.community_post_likes
  for select using (public.is_org_member(organization_id));

drop policy if exists community_likes_insert on public.community_post_likes;
create policy community_likes_insert on public.community_post_likes
  for insert with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists community_likes_delete on public.community_post_likes;
create policy community_likes_delete on public.community_post_likes
  for delete using (user_id = auth.uid() and public.is_org_member(organization_id));

-- 9.21 community_post_replies (members read & reply own; author/staff delete)
drop policy if exists community_replies_select on public.community_post_replies;
create policy community_replies_select on public.community_post_replies
  for select using (public.is_org_member(organization_id));

drop policy if exists community_replies_insert on public.community_post_replies;
create policy community_replies_insert on public.community_post_replies
  for insert with check (author_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists community_replies_delete on public.community_post_replies;
create policy community_replies_delete on public.community_post_replies
  for delete using (author_id = auth.uid() or public.is_org_staff(organization_id));

-- 9.22 quizzes (members read meta; staff manage)
-- 9.23 quiz_questions (STAFF ONLY incl. correct_option; students use RPCs)
-- 9.24 quiz_attempts (owner/staff read; staff delete; insert via RPC only)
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

-- 9.26 timetable_entries (org members read; staff write)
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

-- 9.27 lesson_resources (org members read; staff write)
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

-- 9.25 privacy_requests (user sees & creates own only)
drop policy if exists privacy_select_own on public.privacy_requests;
create policy privacy_select_own on public.privacy_requests
  for select using (user_id = auth.uid());

drop policy if exists privacy_insert_own on public.privacy_requests;
create policy privacy_insert_own on public.privacy_requests
  for insert with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- 10. Lesson File Uploads (Supabase Storage, private bucket "lesson-files")
-- Object paths are orgId/lessonId/<file>; first folder = organization.
-- Org members read (signed URLs), staff insert/update/delete. Same content
-- as supabase/storage_resources.sql (sections 2-3).
-- Private bucket (10 MB per file; common document/media types)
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
-- Storage RLS: first path folder = organization id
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
