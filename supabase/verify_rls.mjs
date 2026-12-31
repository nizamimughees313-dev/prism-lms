// Live Supabase Cross-Tenant RLS & Vertical Slice Test Runner (Node 18+/22 native fetch)
// Zero hardcoded keys. Uses ONLY the public ANON key + test user credentials from env vars.
//
// Option A (existing confirmed users):
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... \
//   ORG_A_ADMIN_EMAIL=... ORG_A_ADMIN_PASS=... \
//   ORG_A_TEACHER_EMAIL=... ORG_A_TEACHER_PASS=... \
//   ORG_A_STUDENT_EMAIL=... ORG_A_STUDENT_PASS=... \
//   ORG_B_ADMIN_EMAIL=... ORG_B_ADMIN_PASS=... \
//   node supabase/verify_rls.mjs
//
// Option B (if Auth -> Email -> "Confirm email" is temporarily OFF):
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... node supabase/verify_rls.mjs --auto-signup

const URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const AUTO_SIGNUP = process.argv.includes('--auto-signup');

if (!URL_BASE || !ANON_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables.');
  process.exit(1);
}

async function req(path, { method = 'GET', token = ANON_KEY, body = null, headers = {} } = {}) {
  const res = await fetch(`${URL_BASE}${path}`, {
    method,
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (_) { json = text; }
  return { status: res.status, ok: res.ok, data: json };
}

async function signUpOrSignIn(email, password, fullName) {
  if (AUTO_SIGNUP) {
    const r = await req('/auth/v1/signup', {
      method: 'POST',
      body: { email, password, data: { full_name: fullName, locale: 'en', timezone: 'UTC' } },
    });
    if (!r.ok) throw new Error(`Signup failed (${email}): ${r.status} ${JSON.stringify(r.data)}`);
    if (!r.data?.access_token) {
      throw new Error(
        `Signup created ${email} without an immediate session (email confirmation is ON).`
      );
    }
    return { token: r.data.access_token, user: r.data.user };
  }
  const r = await req('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });
  if (!r.ok) throw new Error(`Sign-in failed (${email}): ${r.status} ${JSON.stringify(r.data)}`);
  return { token: r.data.access_token, user: r.data.user };
}

async function main() {
  const ts = Date.now();
  const aEmail = AUTO_SIGNUP ? `prism.rls.${ts}.adminA@gmail.com` : process.env.ORG_A_ADMIN_EMAIL;
  const aPass = AUTO_SIGNUP ? 'PrismTest!2345' : process.env.ORG_A_ADMIN_PASS;
  const tEmail = AUTO_SIGNUP ? `prism.rls.${ts}.teacherA@gmail.com` : process.env.ORG_A_TEACHER_EMAIL;
  const tPass = AUTO_SIGNUP ? 'PrismTest!2345' : process.env.ORG_A_TEACHER_PASS;
  const sEmail = AUTO_SIGNUP ? `prism.rls.${ts}.studentA@gmail.com` : process.env.ORG_A_STUDENT_EMAIL;
  const sPass = AUTO_SIGNUP ? 'PrismTest!2345' : process.env.ORG_A_STUDENT_PASS;
  const bEmail = AUTO_SIGNUP ? `prism.rls.${ts}.adminB@gmail.com` : process.env.ORG_B_ADMIN_EMAIL;
  const bPass = AUTO_SIGNUP ? 'PrismTest!2345' : process.env.ORG_B_ADMIN_PASS;

  if (!aEmail || !aPass || !tEmail || !tPass || !sEmail || !sPass || !bEmail || !bPass) {
    console.error('Provide ORG_A_ADMIN_*, ORG_A_TEACHER_*, ORG_A_STUDENT_*, ORG_B_ADMIN_* env vars or pass --auto-signup.');
    process.exit(1);
  }

  const checks = [];
  const check = (name, ok, detail) => {
    checks.push({ name, pass: Boolean(ok), detail });
  };

  // Sign up / sign in 4 test users
  const adminA = await signUpOrSignIn(aEmail, aPass, 'RLS Admin A');
  const teacherA = await signUpOrSignIn(tEmail, tPass, 'RLS Teacher A');
  const studentA = await signUpOrSignIn(sEmail, sPass, 'RLS Student A');
  const adminB = await signUpOrSignIn(bEmail, bPass, 'RLS Admin B');
  check('auth_users_ready', true, '4 users authenticated with live JWTs');

  // 1. Admin A creates Org A
  const orgARes = await req('/rest/v1/rpc/create_organization_with_owner', {
    method: 'POST', token: adminA.token,
    body: { p_name: `Alpha Test ${ts}`, p_mode: 'school', p_country: 'GB', p_currency: 'GBP', p_timezone: 'Europe/London', p_default_locale: 'en' },
  });
  if (!orgARes.ok) throw new Error(`Create Org A failed: ${orgARes.status} ${JSON.stringify(orgARes.data)}`);
  const orgAId = orgARes.data.id;
  check('adminA_create_org_a', orgARes.ok, `status=${orgARes.status} orgId=${orgAId}`);

  // 2. Admin B creates Org B
  const orgBRes = await req('/rest/v1/rpc/create_organization_with_owner', {
    method: 'POST', token: adminB.token,
    body: { p_name: `Beta Test ${ts}`, p_mode: 'corporate', p_country: 'US', p_currency: 'USD', p_timezone: 'America/New_York', p_default_locale: 'en' },
  });
  if (!orgBRes.ok) throw new Error(`Create Org B failed: ${orgBRes.status} ${JSON.stringify(orgBRes.data)}`);
  check('adminB_create_org_b', orgBRes.ok, `status=${orgBRes.status} orgId=${orgBRes.data.id}`);

  // 3. Admin A creates Container + Module + Lesson + Assignment + Fee + Certificate
  const contRes = await req('/rest/v1/containers', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, code: 'RLS-101', title: 'RLS Isolation Test Course', price_minor: 4900, currency: 'GBP' },
  });
  if (!contRes.ok) throw new Error(`Create container failed: ${contRes.status} ${JSON.stringify(contRes.data)}`);
  const containerAId = contRes.data[0].id;
  check('adminA_create_container', contRes.ok, `status=${contRes.status} rows=${contRes.data.length}`);

  const modRes = await req('/rest/v1/modules', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, container_id: containerAId, title: 'Module 1', position: 0 },
  });
  if (!modRes.ok) throw new Error(`Create module failed: ${modRes.status} ${JSON.stringify(modRes.data)}`);
  const modAId = modRes.data[0].id;

  const lesRes = await req('/rest/v1/lessons', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, container_id: containerAId, module_id: modAId, title: 'Lesson 1', video_embed_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ', duration_seconds: 300 },
  });
  if (!lesRes.ok) throw new Error(`Create lesson failed: ${lesRes.status} ${JSON.stringify(lesRes.data)}`);
  const lessonAId = lesRes.data[0].id;
  check('adminA_create_module_lesson', modRes.ok && lesRes.ok, `mod=${modRes.status} lesson=${lesRes.status}`);

  const assignRes = await req('/rest/v1/assignments', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, container_id: containerAId, title: 'Quiz 1', max_score: 100 },
  });
  if (!assignRes.ok) throw new Error(`Create assignment failed: ${assignRes.status} ${JSON.stringify(assignRes.data)}`);
  const assignAId = assignRes.data[0].id;

  const feeRes = await req('/rest/v1/fee_records', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, container_id: containerAId, user_id: studentA.user.id, item_label: 'Term Tuition', amount_minor: 4900, currency: 'GBP', status: 'pending' },
  });
  if (!feeRes.ok) throw new Error(`Create fee failed: ${feeRes.status} ${JSON.stringify(feeRes.data)}`);
  const feeAId = feeRes.data[0].id;

  const verifyId = `RLS-${ts}`;
  const certRes = await req('/rest/v1/certificates', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, container_id: containerAId, user_id: studentA.user.id, verify_id: verifyId, holder_name: 'RLS Student A', course_title: 'RLS Isolation Test Course' },
  });
  if (!certRes.ok) throw new Error(`Create certificate failed: ${certRes.status} ${JSON.stringify(certRes.data)}`);

  // 4. Admin A invites Teacher A & Student A by email
  const invT = await req('/rest/v1/rpc/invite_org_member', {
    method: 'POST', token: adminA.token,
    body: { p_org_id: orgAId, p_email: tEmail, p_role: 'teacher', p_container_id: null },
  });
  const invS = await req('/rest/v1/rpc/invite_org_member', {
    method: 'POST', token: adminA.token,
    body: { p_org_id: orgAId, p_email: sEmail, p_role: 'student', p_container_id: containerAId },
  });
  check('adminA_invite_teacher_student', invT.ok && invS.ok, `teacher=${invT.data?.status} student=${invS.data?.status}`);

  // 5. Student A sees ONLY Org A, completes lesson, submits assignment
  const stOrgs = await req('/rest/v1/organizations?select=id,name', { token: studentA.token });
  check('studentA_sees_only_org_a', stOrgs.ok && stOrgs.data?.length === 1 && stOrgs.data[0].id === orgAId, `status=${stOrgs.status} rows=${stOrgs.data?.length}`);

  const progRes = await req('/rest/v1/lesson_progress?on_conflict=lesson_id,user_id', {
    method: 'POST', token: studentA.token, headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
    body: { organization_id: orgAId, container_id: containerAId, lesson_id: lessonAId, user_id: studentA.user.id, completed: true, progress_pct: 100, completed_at: new Date().toISOString() },
  });
  check('studentA_marks_lesson_complete', progRes.ok && progRes.data?.[0]?.completed === true, `status=${progRes.status} completed=${progRes.data?.[0]?.completed}`);

  const subRes = await req('/rest/v1/submissions', {
    method: 'POST', token: studentA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, assignment_id: assignAId, user_id: studentA.user.id, body: 'Student solution', status: 'submitted' },
  });
  const subAId = subRes.data?.[0]?.id;
  check('studentA_submits_assignment', subRes.ok && Boolean(subAId), `status=${subRes.status}`);

  // 6. Student A RBAC denial checks
  const stSelfGrade = await req(`/rest/v1/submissions?id=eq.${subAId}`, {
    method: 'PATCH', token: studentA.token, headers: { Prefer: 'return=representation' },
    body: { score: 100, status: 'graded' },
  });
  check('studentA_blocked_self_grade', !stSelfGrade.ok || (Array.isArray(stSelfGrade.data) && stSelfGrade.data.length === 0), `status=${stSelfGrade.status}`);

  const stMod = await req(`/rest/v1/organizations?id=eq.${orgAId}`, {
    method: 'PATCH', token: studentA.token, headers: { Prefer: 'return=representation' },
    body: { enabled_modules: { fees: false } },
  });
  check('studentA_blocked_enabled_modules', Array.isArray(stMod.data) && stMod.data.length === 0, `status=${stMod.status} rows=${Array.isArray(stMod.data) ? stMod.data.length : -1}`);

  const stFee = await req(`/rest/v1/fee_records?id=eq.${feeAId}`, {
    method: 'PATCH', token: studentA.token, headers: { Prefer: 'return=representation' },
    body: { status: 'paid' },
  });
  check('studentA_blocked_verify_fee', Array.isArray(stFee.data) && stFee.data.length === 0, `status=${stFee.status} rows=${Array.isArray(stFee.data) ? stFee.data.length : -1}`);

  const stCont = await req('/rest/v1/containers', {
    method: 'POST', token: studentA.token,
    body: { organization_id: orgAId, title: 'Unauthorized Student Course' },
  });
  check('studentA_blocked_create_container', !stCont.ok, `status=${stCont.status}`);

  // 7. Teacher A checks: sees progress & grades; blocked from modules & fees
  const tSeesProg = await req(`/rest/v1/lesson_progress?organization_id=eq.${orgAId}&lesson_id=eq.${lessonAId}&completed=eq.true`, { token: teacherA.token });
  check('teacherA_sees_student_progress', tSeesProg.ok && tSeesProg.data?.length === 1, `status=${tSeesProg.status} rows=${tSeesProg.data?.length}`);

  const tGrade = await req(`/rest/v1/submissions?id=eq.${subAId}`, {
    method: 'PATCH', token: teacherA.token, headers: { Prefer: 'return=representation' },
    body: { score: 94, status: 'graded', feedback: 'Strong work!' },
  });
  check('teacherA_grades_submission', tGrade.ok && tGrade.data?.[0]?.score === 94, `status=${tGrade.status} score=${tGrade.data?.[0]?.score}`);

  const tMod = await req(`/rest/v1/organizations?id=eq.${orgAId}`, {
    method: 'PATCH', token: teacherA.token, headers: { Prefer: 'return=representation' },
    body: { enabled_modules: { fees: false } },
  });
  check('teacherA_blocked_enabled_modules', Array.isArray(tMod.data) && tMod.data.length === 0, `status=${tMod.status} rows=${Array.isArray(tMod.data) ? tMod.data.length : -1}`);

  const tFees = await req(`/rest/v1/fee_records?organization_id=eq.${orgAId}`, { token: teacherA.token });
  check('teacherA_blocked_read_fees', Array.isArray(tFees.data) && tFees.data.length === 0, `status=${tFees.status} rows=${Array.isArray(tFees.data) ? tFees.data.length : -1}`);

  // 7b. Phase 2B: Attendance mark + Student read-only + Admin fee verify paid + Community create/delete-own
  const today = new Date().toISOString().slice(0, 10);
  const attMark = await req('/rest/v1/attendance_records?on_conflict=container_id,user_id,session_date', {
    method: 'POST', token: teacherA.token, headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
    body: { organization_id: orgAId, container_id: containerAId, user_id: studentA.user.id, session_date: today, status: 'present', marked_by: teacherA.user.id },
  });
  check('teacherA_marks_attendance', attMark.ok && attMark.data?.[0]?.status === 'present', `status=${attMark.status} val=${attMark.data?.[0]?.status}`);

  const stAttRead = await req(`/rest/v1/attendance_records?organization_id=eq.${orgAId}&user_id=eq.${studentA.user.id}`, { token: studentA.token });
  check('studentA_reads_own_attendance', stAttRead.ok && stAttRead.data?.length === 1, `status=${stAttRead.status} rows=${stAttRead.data?.length}`);

  const stAttWrite = await req('/rest/v1/attendance_records', {
    method: 'POST', token: studentA.token,
    body: { organization_id: orgAId, container_id: containerAId, user_id: studentA.user.id, session_date: today, status: 'excused' },
  });
  check('studentA_blocked_mark_attendance', !stAttWrite.ok, `status=${stAttWrite.status}`);

  const adminFeePay = await req(`/rest/v1/fee_records?id=eq.${feeAId}`, {
    method: 'PATCH', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { status: 'paid', verified_by: adminA.user.id, verified_at: new Date().toISOString() },
  });
  check('adminA_verifies_fee_paid', adminFeePay.ok && adminFeePay.data?.[0]?.status === 'paid' && adminFeePay.data?.[0]?.amount_minor === 4900, `status=${adminFeePay.status} fee=${adminFeePay.data?.[0]?.status} minor=${adminFeePay.data?.[0]?.amount_minor}`);

  const postCreate = await req('/rest/v1/community_posts', {
    method: 'POST', token: studentA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, author_id: studentA.user.id, tag: 'Discussion', title: 'Hello Cohort', body: 'Testing persistence' },
  });
  const postId = postCreate.data?.[0]?.id;
  check('studentA_creates_community_post', postCreate.ok && Boolean(postId), `status=${postCreate.status}`);

  const postReadT = await req(`/rest/v1/community_posts?id=eq.${postId}`, { token: teacherA.token });
  check('teacherA_reads_community_post', postReadT.ok && postReadT.data?.length === 1, `status=${postReadT.status} rows=${postReadT.data?.length}`);

  const teacherDelOther = await req(`/rest/v1/community_posts?id=eq.${postId}`, {
    method: 'DELETE', token: teacherA.token, headers: { Prefer: 'return=representation' },
  });
  check('teacherA_blocked_delete_student_post', Array.isArray(teacherDelOther.data) && teacherDelOther.data.length === 0, `status=${teacherDelOther.status} rows=${Array.isArray(teacherDelOther.data) ? teacherDelOther.data.length : -1}`);

  const studentDelOwn = await req(`/rest/v1/community_posts?id=eq.${postId}`, {
    method: 'DELETE', token: studentA.token, headers: { Prefer: 'return=representation' },
  });
  check('studentA_deletes_own_post', studentDelOwn.ok && studentDelOwn.data?.length === 1, `status=${studentDelOwn.status} rows=${studentDelOwn.data?.length}`);

  // 8. Cross-tenant denial checks: Admin B -> Org A
  const crossOrg = await req(`/rest/v1/organizations?id=eq.${orgAId}`, { token: adminB.token });
  const crossCont = await req(`/rest/v1/containers?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossLes = await req(`/rest/v1/lessons?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossProg = await req(`/rest/v1/lesson_progress?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossFees = await req(`/rest/v1/fee_records?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossCerts = await req(`/rest/v1/certificates?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossIns = await req('/rest/v1/containers', {
    method: 'POST', token: adminB.token,
    body: { organization_id: orgAId, title: 'Hacked Cross-Tenant Insert' },
  });
  check('cross_tenant_org_b_reads_zero_org_a',
    [crossOrg, crossCont, crossLes, crossProg, crossFees, crossCerts].every((r) => Array.isArray(r.data) && r.data.length === 0),
    `orgs=${crossOrg.data?.length} cont=${crossCont.data?.length} lessons=${crossLes.data?.length} prog=${crossProg.data?.length} fees=${crossFees.data?.length} certs=${crossCerts.data?.length}`
  );
  check('cross_tenant_org_b_insert_denied', !crossIns.ok, `status=${crossIns.status}`);

  // 9. Public anon checks
  const anonOrg = await req('/rest/v1/organizations?select=id');
  const anonCertDirect = await req('/rest/v1/certificates?select=id');
  const anonVerifyRpc = await req('/rest/v1/rpc/verify_certificate', { method: 'POST', body: { p_verify_id: verifyId } });
  const fields = anonVerifyRpc.data?.[0] ? Object.keys(anonVerifyRpc.data[0]) : [];
  check('anon_direct_tables_denied', anonOrg.status === 401 && anonCertDirect.status === 401, `orgs=${anonOrg.status} certs=${anonCertDirect.status}`);
  check('anon_verify_certificate_rpc_minimal',
    anonVerifyRpc.status === 200 && anonVerifyRpc.data?.[0]?.is_valid === true && fields.length === 5,
    `status=${anonVerifyRpc.status} valid=${anonVerifyRpc.data?.[0]?.is_valid} fields=${JSON.stringify(fields)}`
  );

  // Print full table
  for (const c of checks) {
    console.log(`${c.pass ? 'PASS' : 'FAIL'} | ${c.name} | ${c.detail}`);
  }
  const passed = checks.every((c) => c.pass);
  console.log(`\nSUMMARY: ${checks.filter((c) => c.pass).length}/${checks.length} PASSED`);
  process.exit(passed ? 0 : 1);
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
