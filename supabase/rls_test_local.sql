-- =============================================================================
-- Local PostgreSQL RLS Verification Test (runs against a Supabase-like shim)
-- Tests: 2 orgs, Owner A, Teacher A, Student A, Owner B, and anon public verify
-- =============================================================================
\set ON_ERROR_STOP on
begin;

-- Ensure clean test users exist in auth.users
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'owner-a@example.test', '{"full_name":"Owner A","locale":"en","timezone":"UTC"}'::jsonb),
  ('22222222-2222-2222-2222-222222222222', 'teacher-a@example.test', '{"full_name":"Teacher A"}'::jsonb),
  ('33333333-3333-3333-3333-333333333333', 'student-a@example.test', '{"full_name":"Student A"}'::jsonb),
  ('44444444-4444-4444-4444-444444444444', 'owner-b@example.test', '{"full_name":"Owner B"}'::jsonb)
on conflict (id) do nothing;

-- Switch to authenticated role for all user tests (RLS active!)
set local role authenticated;

-- 1. Owner A creates Org A
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  v_org_a uuid;
  v_container_a uuid;
  v_mod_a uuid;
  v_lesson_a uuid;
  v_assign_a uuid;
begin
  select id into v_org_a from public.create_organization_with_owner(
    'Alpha Global School', 'school', 'GB', 'GBP', 'Europe/London', 'en'
  );
  perform public.invite_org_member(v_org_a, 'teacher-a@example.test', 'teacher');
  perform public.invite_org_member(v_org_a, 'student-a@example.test', 'student');

  insert into public.containers (organization_id, code, title, price_minor, currency)
  values (v_org_a, 'ALG-1', 'Algebra Foundations', 4900, 'GBP') returning id into v_container_a;

  insert into public.modules (organization_id, container_id, title, position)
  values (v_org_a, v_container_a, 'Module 1: Equations', 1) returning id into v_mod_a;

  insert into public.lessons (organization_id, container_id, module_id, title, video_embed_url, duration_seconds)
  values (v_org_a, v_container_a, v_mod_a, 'Linear Equations', 'https://www.youtube.com/embed/dQw4w9WgXcQ', 600) returning id into v_lesson_a;

  insert into public.assignments (organization_id, container_id, title, max_score)
  values (v_org_a, v_container_a, 'Quiz 1', 100) returning id into v_assign_a;

  insert into public.fee_records (organization_id, container_id, user_id, item_label, amount_minor, currency, status)
  values (v_org_a, v_container_a, '33333333-3333-3333-3333-333333333333', 'Term Fee', 4900, 'GBP', 'pending');

  insert into public.certificates (organization_id, container_id, user_id, verify_id, holder_name, course_title)
  values (v_org_a, v_container_a, '33333333-3333-3333-3333-333333333333', 'PRM-TEST-9001', 'Student A', 'Algebra Foundations');

  perform set_config('prism.org_a', v_org_a::text, true);
  perform set_config('prism.container_a', v_container_a::text, true);
  perform set_config('prism.lesson_a', v_lesson_a::text, true);
  perform set_config('prism.assign_a', v_assign_a::text, true);
  raise notice 'PASS 1: Owner A created Org A + container + module + lesson + fee + cert';
end $$;

-- 2. Owner B creates Org B
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
do $$
declare
  v_org_b uuid;
  v_leak_cnt int;
begin
  select id into v_org_b from public.create_organization_with_owner(
    'Beta Corporate Academy', 'corporate', 'US', 'USD', 'America/New_York', 'en'
  );
  select count(*) into v_leak_cnt from public.organizations where name = 'Alpha Global School';
  if v_leak_cnt <> 0 then raise exception 'FAIL: Owner B saw Org A!'; end if;

  select count(*) into v_leak_cnt from public.containers where organization_id = current_setting('prism.org_a')::uuid;
  if v_leak_cnt <> 0 then raise exception 'FAIL: Owner B saw Org A containers!'; end if;

  select count(*) into v_leak_cnt from public.lessons where organization_id = current_setting('prism.org_a')::uuid;
  if v_leak_cnt <> 0 then raise exception 'FAIL: Owner B saw Org A lessons!'; end if;

  select count(*) into v_leak_cnt from public.fee_records where organization_id = current_setting('prism.org_a')::uuid;
  if v_leak_cnt <> 0 then raise exception 'FAIL: Owner B saw Org A fee_records!'; end if;

  select count(*) into v_leak_cnt from public.certificates where organization_id = current_setting('prism.org_a')::uuid;
  if v_leak_cnt <> 0 then raise exception 'FAIL: Owner B saw Org A certificates!'; end if;

  -- Try cross-tenant INSERT into Org A
  begin
    insert into public.containers (organization_id, title) values (current_setting('prism.org_a')::uuid, 'Hacked Course');
    raise exception 'FAIL: Owner B inserted container into Org A!';
  exception when insufficient_privilege then
    raise notice 'PASS 2: Cross-tenant SELECT=0 and INSERT denied for Owner B -> Org A';
  end;
end $$;

-- 3. Student A: can mark OWN lesson_progress, CANNOT change enabled_modules, verify fees, or grade submission
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
do $$
declare
  v_org_a uuid := current_setting('prism.org_a')::uuid;
  v_container_a uuid := current_setting('prism.container_a')::uuid;
  v_lesson_a uuid := current_setting('prism.lesson_a')::uuid;
  v_assign_a uuid := current_setting('prism.assign_a')::uuid;
  v_upd int;
  v_sub_id uuid;
begin
  -- Student completes lesson
  insert into public.lesson_progress (organization_id, container_id, lesson_id, user_id, completed, progress_pct, completed_at)
  values (v_org_a, v_container_a, v_lesson_a, auth.uid(), true, 100, timezone('utc', now()));

  -- Student submits own assignment
  insert into public.submissions (organization_id, assignment_id, user_id, body, status)
  values (v_org_a, v_assign_a, auth.uid(), 'My solution', 'submitted') returning id into v_sub_id;

  -- Student tries to grade own submission (must raise exception via trigger)
  begin
    update public.submissions set score = 100, status = 'graded' where id = v_sub_id;
    raise exception 'FAIL: Student self-graded submission!';
  exception when raise_exception then
    if sqlerrm not like '%teaching staff%' then raise; end if;
  end;

  -- Student tries to toggle enabled_modules (RLS filters to 0 rows)
  update public.organizations set enabled_modules = '{"fees":false}'::jsonb where id = v_org_a;
  get diagnostics v_upd = row_count;
  if v_upd <> 0 then raise exception 'FAIL: Student modified organization enabled_modules!'; end if;

  -- Student tries to verify fee paid (RLS filters to 0 rows)
  update public.fee_records set status = 'paid' where organization_id = v_org_a;
  get diagnostics v_upd = row_count;
  if v_upd <> 0 then raise exception 'FAIL: Student verified fee payment!'; end if;

  -- Student tries to create container (RLS denies insert)
  begin
    insert into public.containers (organization_id, title) values (v_org_a, 'Unauthorized');
    raise exception 'FAIL: Student created container!';
  exception when insufficient_privilege then
    raise notice 'PASS 3: Student A completed own lesson; blocked from self-grading, modules, fees, containers';
  end;
end $$;

-- 4. Teacher A: can see Student A progress, grade submission; CANNOT verify fees or modify enabled_modules
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
do $$
declare
  v_org_a uuid := current_setting('prism.org_a')::uuid;
  v_cnt int;
  v_upd int;
begin
  select count(*) into v_cnt from public.lesson_progress where organization_id = v_org_a and completed = true;
  if v_cnt <> 1 then raise exception 'FAIL: Teacher A could not see Student A completed progress!'; end if;

  update public.submissions set score = 95, status = 'graded', feedback = 'Great!' where organization_id = v_org_a;
  get diagnostics v_upd = row_count;
  if v_upd <> 1 then raise exception 'FAIL: Teacher A could not grade submission!'; end if;

  update public.organizations set enabled_modules = '{"fees":false}'::jsonb where id = v_org_a;
  get diagnostics v_upd = row_count;
  if v_upd <> 0 then raise exception 'FAIL: Teacher modified enabled_modules!'; end if;

  select count(*) into v_cnt from public.fee_records where organization_id = v_org_a;
  if v_cnt <> 0 then raise exception 'FAIL: Teacher read org fee_records!'; end if;

  raise notice 'PASS 4: Teacher A read Student A progress & graded; blocked from modules & fees';
end $$;

-- 5. Anonymous public certificate verification
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$
declare
  v_direct int;
  v_row record;
begin
  -- Direct table SELECT denied / 0 rows
  begin
    select count(*) into v_direct from public.certificates;
    if v_direct <> 0 then raise exception 'FAIL: anon directly read certificates table!'; end if;
  exception when insufficient_privilege then
    null;
  end;

  select * into v_row from public.verify_certificate('PRM-TEST-9001');
  if v_row.holder_name <> 'Student A' or v_row.is_valid is not true then
    raise exception 'FAIL: verify_certificate RPC returned wrong result!';
  end if;
  raise notice 'PASS 5: anon verify_certificate returned only (%, %, %, valid=%)',
    v_row.verify_id, v_row.holder_name, v_row.course_title, v_row.is_valid;
end $$;

rollback;
