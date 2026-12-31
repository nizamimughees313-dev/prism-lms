// Live Supabase Cross-Tenant RLS & Vertical Slice Test Runner (Node 18+/22 native fetch)
// Zero hardcoded keys. Uses ONLY the public ANON key + test user credentials from env vars.
//
// Option A (existing confirmed users):
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_ANON_KEY=eyJ... \
//   ORG_A_ADMIN_EMAIL=... ORG_A_ADMIN_PASS=... \
//   ORG_A_STUDENT_EMAIL=... ORG_A_STUDENT_PASS=... \
//   ORG_B_ADMIN_EMAIL=... ORG_B_ADMIN_PASS=... \
//   node supabase/verify_rls.mjs
//
// Option B (if Auth -> Email -> "Confirm email" is temporarily disabled for testing):
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_ANON_KEY=eyJ... node supabase/verify_rls.mjs --auto-signup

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
        `Signup created ${email} without an immediate session (email confirmation is ON). ` +
        `Either disable "Confirm email" temporarily in Supabase Auth -> Providers -> Email, or pass confirmed test users via env vars.`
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
  const sEmail = AUTO_SIGNUP ? `prism.rls.${ts}.studentA@gmail.com` : process.env.ORG_A_STUDENT_EMAIL;
  const sPass = AUTO_SIGNUP ? 'PrismTest!2345' : process.env.ORG_A_STUDENT_PASS;
  const bEmail = AUTO_SIGNUP ? `prism.rls.${ts}.adminB@gmail.com` : process.env.ORG_B_ADMIN_EMAIL;
  const bPass = AUTO_SIGNUP ? 'PrismTest!2345' : process.env.ORG_B_ADMIN_PASS;

  if (!aEmail || !aPass || !sEmail || !sPass || !bEmail || !bPass) {
    console.error('Provide ORG_A_ADMIN_*, ORG_A_STUDENT_*, ORG_B_ADMIN_* env vars or pass --auto-signup.');
    process.exit(1);
  }

  const adminA = await signUpOrSignIn(aEmail, aPass, 'RLS Admin A');
  const studentA = await signUpOrSignIn(sEmail, sPass, 'RLS Student A');
  const adminB = await signUpOrSignIn(bEmail, bPass, 'RLS Admin B');

  // 1. Admin A creates Org A
  const orgARes = await req('/rest/v1/rpc/create_organization_with_owner', {
    method: 'POST', token: adminA.token,
    body: { p_name: `Alpha Test ${ts}`, p_mode: 'school', p_country: 'GB', p_currency: 'GBP', p_timezone: 'Europe/London', p_default_locale: 'en' },
  });
  if (!orgARes.ok) throw new Error(`Create Org A failed: ${orgARes.status} ${JSON.stringify(orgARes.data)}`);
  const orgAId = orgARes.data.id;

  // 2. Admin B creates Org B
  const orgBRes = await req('/rest/v1/rpc/create_organization_with_owner', {
    method: 'POST', token: adminB.token,
    body: { p_name: `Beta Test ${ts}`, p_mode: 'corporate', p_country: 'US', p_currency: 'USD', p_timezone: 'America/New_York', p_default_locale: 'en' },
  });
  if (!orgBRes.ok) throw new Error(`Create Org B failed: ${orgBRes.status} ${JSON.stringify(orgBRes.data)}`);

  // 3. Admin A creates Container + Module + Lesson + Certificate
  const contRes = await req('/rest/v1/containers', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, code: 'RLS-101', title: 'RLS Isolation Test Course', price_minor: 4900, currency: 'GBP' },
  });
  if (!contRes.ok) throw new Error(`Create container failed: ${contRes.status} ${JSON.stringify(contRes.data)}`);
  const containerAId = contRes.data[0].id;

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

  const verifyId = `RLS-${ts}`;
  const certRes = await req('/rest/v1/certificates', {
    method: 'POST', token: adminA.token, headers: { Prefer: 'return=representation' },
    body: { organization_id: orgAId, container_id: containerAId, user_id: studentA.user.id, verify_id: verifyId, holder_name: 'RLS Student A', course_title: 'RLS Isolation Test Course' },
  });
  if (!certRes.ok) throw new Error(`Create certificate failed: ${certRes.status} ${JSON.stringify(certRes.data)}`);

  // 4. Admin A invites Student A by email
  const invRes = await req('/rest/v1/rpc/invite_org_member', {
    method: 'POST', token: adminA.token,
    body: { p_org_id: orgAId, p_email: sEmail, p_role: 'student', p_container_id: containerAId },
  });
  if (!invRes.ok) throw new Error(`Invite failed: ${invRes.status} ${JSON.stringify(invRes.data)}`);

  // 5. Student A marks lesson complete
  const progRes = await req('/rest/v1/lesson_progress?on_conflict=lesson_id,user_id', {
    method: 'POST', token: studentA.token, headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
    body: { organization_id: orgAId, container_id: containerAId, lesson_id: lessonAId, user_id: studentA.user.id, completed: true, progress_pct: 100, completed_at: new Date().toISOString() },
  });
  if (!progRes.ok) throw new Error(`Student progress failed: ${progRes.status} ${JSON.stringify(progRes.data)}`);

  // 6. Admin A reads Student A's completed progress
  const adminSeesProg = await req(`/rest/v1/lesson_progress?organization_id=eq.${orgAId}&lesson_id=eq.${lessonAId}&completed=eq.true`, { token: adminA.token });

  // 7. Cross-tenant checks: Admin B attempts to read/write Org A
  const crossOrg = await req(`/rest/v1/organizations?id=eq.${orgAId}`, { token: adminB.token });
  const crossCont = await req(`/rest/v1/containers?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossLessons = await req(`/rest/v1/lessons?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossProg = await req(`/rest/v1/lesson_progress?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossCerts = await req(`/rest/v1/certificates?organization_id=eq.${orgAId}`, { token: adminB.token });
  const crossInsert = await req('/rest/v1/containers', {
    method: 'POST', token: adminB.token,
    body: { organization_id: orgAId, title: 'Unauthorized Cross-Tenant Insert' },
  });

  // 8. Student RBAC checks: tries toggling enabled_modules & inserting container
  const stMod = await req(`/rest/v1/organizations?id=eq.${orgAId}`, {
    method: 'PATCH', token: studentA.token, headers: { Prefer: 'return=representation' },
    body: { enabled_modules: { fees: false } },
  });
  const stCont = await req('/rest/v1/containers', {
    method: 'POST', token: studentA.token,
    body: { organization_id: orgAId, title: 'Unauthorized Student Course' },
  });

  // 9. Public anon checks: direct table denied, RPC returns minimal fields ONLY
  const anonCertDirect = await req('/rest/v1/certificates?select=id');
  const anonVerifyRpc = await req('/rest/v1/rpc/verify_certificate', {
    method: 'POST', body: { p_verify_id: verifyId },
  });

  const report = {
    adminA_sees_student_completed_progress: adminSeesProg.data?.length ?? 0,
    cross_tenant_org_rows_for_B: crossOrg.data?.length ?? 0,
    cross_tenant_containers_for_B: crossCont.data?.length ?? 0,
    cross_tenant_lessons_for_B: crossLessons.data?.length ?? 0,
    cross_tenant_progress_for_B: crossProg.data?.length ?? 0,
    cross_tenant_certs_for_B: crossCerts.data?.length ?? 0,
    cross_tenant_insert_status_for_B: crossInsert.status,
    student_patch_enabled_modules_rows: Array.isArray(stMod.data) ? stMod.data.length : -1,
    student_insert_container_status: stCont.status,
    anon_direct_certificates_status: anonCertDirect.status,
    anon_verify_rpc_fields: anonVerifyRpc.data?.[0] ? Object.keys(anonVerifyRpc.data[0]) : [],
    anon_verify_rpc_valid: anonVerifyRpc.data?.[0]?.is_valid ?? false,
  };

  console.log(JSON.stringify(report, null, 2));

  const passed =
    report.adminA_sees_student_completed_progress === 1 &&
    report.cross_tenant_org_rows_for_B === 0 &&
    report.cross_tenant_containers_for_B === 0 &&
    report.cross_tenant_lessons_for_B === 0 &&
    report.cross_tenant_progress_for_B === 0 &&
    report.cross_tenant_certs_for_B === 0 &&
    !crossInsert.ok &&
    report.student_patch_enabled_modules_rows === 0 &&
    !stCont.ok &&
    anonCertDirect.status === 401 &&
    report.anon_verify_rpc_valid === true &&
    report.anon_verify_rpc_fields.length === 5;

  console.log(passed ? 'ALL LIVE RLS CHECKS PASSED' : 'SOME CHECKS FAILED');
  process.exit(passed ? 0 : 1);
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
