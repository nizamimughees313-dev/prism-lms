# Prism — Universal Modular LMS (Phase 2A Foundation)

> *"One Platform. Every Way of Learning."*

An adaptive, low-bandwidth, mobile-first Learning Management System (LMS) built with **zero-build vanilla HTML/CSS/JS** and a **Supabase (Postgres + Auth + RLS)** backend foundation — supporting **Schools/Colleges, Universities, Academies/Coaching Centers, Online Course Creators, Corporate Training Teams, and Independent Learners**.

## Phase 2A Status (Honest Breakdown)

### Live Supabase Verified (`21/21 PASSED`)
Connected to live Supabase project (`rvnlvytuneosbmdhmwug`, public **anon** key only — never `service_role`) with [`supabase/schema.sql`](./supabase/schema.sql) and [`supabase/grant_fix.sql`](./supabase/grant_fix.sql) applied.

Executed [`supabase/verify_rls.mjs`](./supabase/verify_rls.mjs) (`--auto-signup` with temporary `Confirm email` OFF) against live Postgres:
- **Vertical slice:** 4 users signed up & authenticated with live JWTs → Admin A created Org A (`200`) & Admin B created Org B (`200`) → Container (`201`), Module (`201`), Lesson with YouTube embed URL (`201`) → Invited Teacher A & Student A (`added`) → Student A saw only Org A (`rows=1`), completed lesson (`201`, `completed=true`), submitted assignment (`201`) → Teacher A read Student A's completed progress (`rows=1`) & graded submission (`200`, `score=94`).
- **Cross-tenant denial (Org B → Org A):** `SELECT` returned `0` rows on `organizations`, `containers`, `lessons`, `lesson_progress`, `fee_records`, and `certificates`; `INSERT` into `containers` returned **`403`**.
- **Student RBAC:** Self-grading blocked by trigger (`400`), `enabled_modules` update (`200`, `rows=0`), fee verification (`200`, `rows=0`), container creation (`403`).
- **Teacher RBAC:** `enabled_modules` update (`200`, `rows=0`), `fee_records` read (`200`, `rows=0`).
- **Public `anon` access:** Direct `SELECT` on `organizations` and `certificates` denied (**`401`**); `verify_certificate` RPC returned `200` with **`is_valid: true`** and **only** `["verify_id","holder_name","course_title","issued_at","is_valid"]`.

> **Note:** After running the test script, turn **Confirm email** back **ON** in Supabase *Authentication → Providers → Email* and delete any temporary `prism.rls.*@gmail.com` test users if you want a clean Users table.

### Live Catch Fixed During Phase 2A
- Newer Supabase projects do not auto-grant table privileges to `authenticated` on SQL-created `public.*` tables, which caused an initial `403` (`42501 permission denied for table containers`). Fixed with explicit least-privilege grants (and full `anon` revoke) in both [`supabase/grant_fix.sql`](./supabase/grant_fix.sql) and [`supabase/schema.sql`](./supabase/schema.sql).
- Rewrote [`supabase/verify_rls.mjs`](./supabase/verify_rls.mjs) using native Node `fetch` instead of the browser UMD bundle (`vendor/supabase.js`).

### Core Architecture
- **Single Data Layer ([`db.js`](./db.js)):** All UI persistence routes through `window.PrismDB` — zero direct `localStorage` calls remain in [`app.js`](./app.js). Keeps an automatic offline Mock Mode fallback if Supabase keys are removed.
- **Zero External Requests (Offline-Ready besides Supabase):** System font stack with Urdu/Arabic fallbacks; both [`vendor/qrcode.js`](./vendor/qrcode.js) and [`vendor/supabase.js`](./vendor/supabase.js) (`@supabase/supabase-js@2.49.1`) are bundled locally.
- **Global-Ready:** `country` (ISO-2), `currency` (ISO-3), `timezone` (IANA), `default_locale`, **integer minor units + currency code** for money (explicit ISO-4217 exponents: `JPY` 0, `USD`/`PKR` 2, `KWD` 3), UTC `timestamptz` everywhere, `en` + `ur` (RTL) i18n dictionary, and regional payment/notification adapters (`regional_jazzcash`, `regional_easypaisa`, `regional_raast`, `regional_whatsapp`, `payments_mor`) behind module toggles.
- **Security:** `db.js` explicitly blocks any `service_role` JWT pasted into frontend config.

### Still Mock / Simulation in Phase 2A
- **Frontend views still using mock data in live mode (clearly badged):** Fast Grader (`assignments`/`submissions` UI), Community Feed, Attendance Register, Fees Ledger, Certificates list UI, Notes/Q&A. *(Their Postgres tables and RLS policies are already deployed and tested via `verify_rls.mjs`.)*
- **Not yet tested in two real browser windows:** Manual interactive walkthrough of signup → create org → invite student → complete lesson across two separate browser sessions with `Confirm email` ON.
- **Simulations / out of scope for Phase 2A:** Video scrubber when no YouTube/Vimeo embed URL is set (no video upload/hosting), **AI Tutor (Preview)** local canned replies, certificate QR destination URL (`prism-lms.local/verify/...` has no live public verification web route yet), real payment gateways, WhatsApp alerts, subdomains, and PWA.

## Project Structure
```text
prism-lms/
├── index.html                    # Shell, Auth/Org/Invite/Module modals (zero external CDNs)
├── styles.css                    # System font stack, Light/Dark, RTL, responsive 390px+
├── supabase-config.js            # Live project URL + public anon key (never service_role!)
├── db.js                         # Unified PrismDB layer (Supabase + mock fallback)
├── data.js                       # 6 modes, seed data, full EN/UR i18n dictionary
├── app.js                        # UI engine routed through PrismDB (no direct localStorage)
├── vendor/
│   ├── qrcode.js                 # Local MIT qrcode-generator@1.4.4
│   └── supabase.js               # Local @supabase/supabase-js@2.49.1 UMD
├── supabase/
│   ├── schema.sql                # 17 tables, triggers, RPCs, grants, strict RLS policies
│   ├── grant_fix.sql             # Idempotent least-privilege grant patch
│   ├── rls_test_local.sql        # Local Postgres 16 cross-tenant & RBAC test
│   └── verify_rls.mjs            # Live Supabase 21-assertion test runner (native fetch)
├── prism_lms_preview.html        # Single-file offline preview bundle
├── docs/
│   └── lms_blueprint.md          # Competitor analysis & roadmap
└── Prism_LMS_Progress_Report.pdf # Phase 1 verified audit report
```
