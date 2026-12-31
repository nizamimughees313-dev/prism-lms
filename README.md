# Prism — Universal Modular LMS (Phase 2A Foundation)

> *"One Platform. Every Way of Learning."*

An adaptive, low-bandwidth, mobile-first Learning Management System (LMS) built with **zero-build vanilla HTML/CSS/JS** and a **Supabase (Postgres + Auth + RLS)** backend foundation — supporting **Schools/Colleges, Universities, Academies/Coaching Centers, Online Course Creators, Corporate Training Teams, and Independent Learners**.

## Phase 2A Status (Honest Breakdown)
### Built & Verified Locally
- **Single Data Layer ([`db.js`](./db.js)):** All UI persistence routes through `window.PrismDB` — zero direct `localStorage` calls remain in [`app.js`](./app.js). Includes automatic **Offline Mock Mode** fallback when Supabase keys are empty.
- **Zero External Requests (Offline-Ready):** Removed external Google Fonts CDN links (clean system font stack with Urdu/Arabic fallbacks). Both [`vendor/qrcode.js`](./vendor/qrcode.js) and [`vendor/supabase.js`](./vendor/supabase.js) (`@supabase/supabase-js@2.49.1`) are bundled locally.
- **Global-Ready Core:**
  - `organizations` store `country` (ISO-2), `currency` (ISO-3), `timezone` (IANA), `default_locale`, `branding`, and `enabled_modules` JSONB.
  - All money stored as **integer minor units + currency code** (`price_minor`, `amount_minor`), formatted via explicit ISO-4217 exponents (`JPY` 0, `USD`/`PKR` 2, `KWD` 3).
  - All timestamps stored UTC (`timestamptz`) and displayed in the organization's/user's IANA timezone.
  - Every new UI label routes through `PRISM_I18N` (`en` + `ur` RTL).
  - Regional adapters (`regional_jazzcash`, `regional_easypaisa`, `regional_raast`, `regional_whatsapp`, `payments_mor`) sit behind module toggles — zero Pakistan-only hardcoding in core logic.
- **Database Schema & RLS ([`supabase/schema.sql`](./supabase/schema.sql)):** 17 multi-tenant tables, composite `organization_id` indexes, cross-org FK mismatch triggers, student self-grading guard trigger, strict RLS on every table, public read-only `verify_certificate(p_verify_id)` RPC, `export_my_data()`, `request_delete_my_data()`.
- **Local PostgreSQL 16 RLS Test ([`supabase/rls_test_local.sql`](./supabase/rls_test_local.sql)):** Passed 5/5 assertions in Docker Postgres 16 (cross-tenant SELECT=0 & INSERT denied for Owner B → Org A, Student self-grading/modules/fees/containers denied, Teacher progress read & grading allowed while blocked from modules/fees, `anon` denied direct `certificates` read and allowed only via `verify_certificate`).
- **Security Guard:** `db.js` explicitly refuses any `service_role` JWT pasted into frontend config.

### Pending Live Supabase Project Keys
- Applying `supabase/schema.sql` to a real Supabase free-tier project and running [`supabase/verify_rls.mjs`](./supabase/verify_rls.mjs) against two live browsers/users awaits your Supabase Project URL + public **anon** key (never paste `service_role`).

### Still Mock / Simulation in Phase 2A
- Fast Grader, Community Feed, Attendance Register, Fees Ledger, Certificates list, and Notes/Q&A remain **mock/local preview** (clearly badged in Supabase live mode).
- Video lessons support safe HTTPS YouTube/Vimeo **embed URLs only** (no upload/hosting).
- AI Tutor (Preview) returns local mocked replies from lesson summaries.
- Payments, WhatsApp, subdomains, and PWA are out of scope for Phase 2A.

## Project Structure
```text
prism-lms/
├── index.html                    # Shell, Auth/Org/Invite/Module modals (zero external CDNs)
├── styles.css                    # System font stack, Light/Dark, RTL, responsive 390px+
├── supabase-config.js            # Public anon key placeholder (never service_role!)
├── db.js                         # Unified PrismDB layer (Supabase + mock fallback)
├── data.js                       # 6 modes, seed data, full EN/UR i18n dictionary
├── app.js                        # UI engine routed through PrismDB (no direct localStorage)
├── vendor/
│   ├── qrcode.js                 # Local MIT qrcode-generator@1.4.4
│   └── supabase.js               # Local @supabase/supabase-js@2.49.1 UMD
├── supabase/
│   ├── schema.sql                # 17 tables, triggers, RPCs, strict RLS policies
│   ├── rls_test_local.sql        # Local Postgres 16 cross-tenant & RBAC test
│   └── verify_rls.mjs            # Live Supabase cross-tenant test runner (env vars)
├── prism_lms_preview.html        # Single-file offline preview bundle
├── docs/
│   └── lms_blueprint.md          # Competitor analysis & roadmap
└── Prism_LMS_Progress_Report.pdf # Phase 1 verified audit report
```
