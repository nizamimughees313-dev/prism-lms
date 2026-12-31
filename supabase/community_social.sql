-- Prism LMS — Community likes, replies & XP leaderboard
-- Idempotent migration: safe to paste into the Supabase SQL Editor and run
-- once (running again is harmless). Org members read likes/replies, like and
-- reply as themselves, delete their own like/reply (staff may delete any
-- reply). Self-likes are blocked by trigger so XP cannot be farmed.
-- XP is computed by the org_leaderboard SECURITY DEFINER RPC from real
-- activity: posts x10 + replies x5 + likes received x2 +
-- lessons completed x20 + assignments submitted x15.
-- Requires the helpers from schema.sql (is_org_member / is_org_staff), which
-- already exist on any project where schema.sql was applied.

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

create index if not exists idx_community_likes_org_post
  on public.community_post_likes (organization_id, post_id);
create index if not exists idx_community_likes_org_user
  on public.community_post_likes (organization_id, user_id);
create index if not exists idx_community_replies_org_post
  on public.community_post_replies (organization_id, post_id, created_at);
create index if not exists idx_community_replies_post
  on public.community_post_replies (post_id);

-- updated_at trigger (same helper as every other table; defined in schema.sql,
-- re-declared here so this migration also works standalone on an existing DB)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end; $$;

drop trigger if exists trg_community_post_replies_updated_at on public.community_post_replies;
create trigger trg_community_post_replies_updated_at before update on public.community_post_replies
  for each row execute function public.set_updated_at();

-- Integrity guards: the liked/replied post must belong to the row's
-- organization; identity fields are immutable; no self-likes.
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

-- Row Level Security: members read; insert own; delete own like,
-- delete own or staff reply. No updates (unlike = delete, replies immutable).
alter table public.community_post_likes enable row level security;
alter table public.community_post_replies enable row level security;

drop policy if exists community_likes_select on public.community_post_likes;
create policy community_likes_select on public.community_post_likes
  for select using (public.is_org_member(organization_id));

drop policy if exists community_likes_insert on public.community_post_likes;
create policy community_likes_insert on public.community_post_likes
  for insert with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists community_likes_delete on public.community_post_likes;
create policy community_likes_delete on public.community_post_likes
  for delete using (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists community_replies_select on public.community_post_replies;
create policy community_replies_select on public.community_post_replies
  for select using (public.is_org_member(organization_id));

drop policy if exists community_replies_insert on public.community_post_replies;
create policy community_replies_insert on public.community_post_replies
  for insert with check (author_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists community_replies_delete on public.community_post_replies;
create policy community_replies_delete on public.community_post_replies
  for delete using (author_id = auth.uid() or public.is_org_staff(organization_id));

-- Least-privilege grants (RLS governs every row; anon gets nothing)
revoke all on public.community_post_likes from anon;
revoke all on public.community_post_replies from anon;
grant select, insert, delete on public.community_post_likes to authenticated;
grant select, insert, delete on public.community_post_replies to authenticated;
