// Live Supabase Cross-Tenant RLS Test Runner (requires env vars — zero hardcoded keys)
// Usage:
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... \
//   ORG_A_ADMIN_EMAIL=... ORG_A_ADMIN_PASS=... \
//   ORG_A_STUDENT_EMAIL=... ORG_A_STUDENT_PASS=... \
//   ORG_B_ADMIN_EMAIL=... ORG_B_ADMIN_PASS=... \
//   node supabase/verify_rls.mjs

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createClient } = require('../vendor/supabase.js');

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
if (!url || !anon) {
  console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars.');
  process.exit(1);
}

const makeClient = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });

async function main() {
  const adminA = makeClient();
  const studentA = makeClient();
  const adminB = makeClient();
  const anonClient = makeClient();

  const sA = await adminA.auth.signInWithPassword({ email: process.env.ORG_A_ADMIN_EMAIL, password: process.env.ORG_A_ADMIN_PASS });
  if (sA.error) throw sA.error;
  const stA = await studentA.auth.signInWithPassword({ email: process.env.ORG_A_STUDENT_EMAIL, password: process.env.ORG_A_STUDENT_PASS });
  if (stA.error) throw stA.error;
  const sB = await adminB.auth.signInWithPassword({ email: process.env.ORG_B_ADMIN_EMAIL, password: process.env.ORG_B_ADMIN_PASS });
  if (sB.error) throw sB.error;

  const { data: orgsA } = await adminA.from('organizations').select('id,name');
  const orgAId = orgsA[0].id;
  const { data: containersA } = await adminA.from('containers').select('id,title').eq('organization_id', orgAId);

  // Cross-tenant check: Admin B tries to read Org A rows
  const crossOrgs = await adminB.from('organizations').select('id,name').eq('id', orgAId);
  const crossContainers = await adminB.from('containers').select('id').eq('organization_id', orgAId);
  const crossFees = await adminB.from('fee_records').select('id').eq('organization_id', orgAId);

  // Student check: tries to update enabled_modules
  const stMod = await studentA.from('organizations').update({ enabled_modules: { fees: false } }).eq('id', orgAId).select();

  // Public anon check: direct certs table vs verify_certificate RPC
  const anonDirect = await anonClient.from('certificates').select('id');

  console.log(JSON.stringify({
    orgA_admin_sees_containers: containersA?.length ?? 0,
    cross_tenant_org_rows_for_B: crossOrgs.data?.length ?? 0,
    cross_tenant_containers_for_B: crossContainers.data?.length ?? 0,
    cross_tenant_fees_for_B: crossFees.data?.length ?? 0,
    student_updated_modules_rows: stMod.data?.length ?? 0,
    anon_direct_certificates_rows: anonDirect.data?.length ?? 0,
  }, null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); });
