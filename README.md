# Prism — Universal Modular LMS

> *"One Platform. Every Way of Learning."*

An adaptive, low-bandwidth, mobile-first Learning Management System (LMS) built with **zero-build vanilla HTML/CSS/JS** and a **Supabase (Postgres + Auth + RLS)** backend — supporting **Schools/Colleges, Universities, Academies/Coaching Centers, Online Course Creators, Corporate Training Teams, and Independent Learners**.

**Live site:** https://nizamimughees313-dev.github.io/prism-lms/ (`main` branch, GitHub Pages)

**Landing page:** [`landing.html`](./landing.html) — standalone public marketing page (inline CSS/JS only, zero external requests/fonts/CDN, mobile-first, light/dark via `prefers-color-scheme` + toggle, EN/Urdu-RTL toggle for nav/hero/CTA). It links into the app (`index.html`) and the public certificate verify view (`index.html?verify=…`); the app topbar links back via “About”. Pricing is honest placeholder copy (Free starter, contact for plans — no invented prices, testimonials, logos, or stats).

## Status (Honest Breakdown)

### Wired to Live Supabase (when signed in; automatic Mock Mode fallback when signed out)
Every read/write routes through `window.PrismDB` in [`db.js`](./db.js) — zero direct `localStorage` calls exist in [`app.js`](./app.js). All new labels have EN + Urdu (RTL) entries in [`data.js`](./data.js).

1. **Auth, Workspaces & Core Slice (Phase 2A):** Email/password auth, create organization (6 presets), invite members by email, create containers/modules/lessons (YouTube/Vimeo embed URL only), student lesson completion progress.
2. **Assignments + Fast Grader (`assignments`, `submissions`):** Teacher/admin creates assignment (`#assignment-modal`), student submits text work, teacher/admin grades with score & feedback, student sees grade; self-grading is blocked by Postgres trigger.
3. **Attendance Register (`attendance_records`):** Teacher/admin marks `present`/`late`/`absent`/`excused` per container and date (upserted on `(container_id, user_id, session_date)`); students see read-only own attendance.
4. **Fees Ledger (`fee_records`):** Admin/owner creates fee records (`#fee-modal`) by entering a **major-unit amount** (e.g. `4900` = PKR 4,900) in the organization's ISO-4217 currency (PKR default); it is stored as **integer minor units** (never floats), verifies paid / marks pending; students see only their own records and submit a manual payment receipt (JazzCash/EasyPaisa/Raast/bank/cash + transaction reference + optional https receipt link) via the `submit_fee_receipt` SECURITY DEFINER RPC — status stays `pending` until an admin verifies, so students cannot mark themselves paid; teachers cannot read fees. **Live DB note:** run [`supabase/fee_receipt_rpc.sql`](./supabase/fee_receipt_rpc.sql) once in the Supabase SQL Editor (idempotent) before receipt submission works on an existing project; fresh installs get it from `schema.sql`.
5. **Community Feed (`community_posts`, `community_post_likes`, `community_post_replies`):** Create, list (tag filter), and delete own posts (admin deletes any); like/unlike other members' posts (self-likes blocked by trigger), expand replies, reply, and delete own replies (staff deletes any). The **XP leaderboard** is computed server-side by the member-only `org_leaderboard` SECURITY DEFINER RPC from real activity (posts ×10 + replies ×5 + likes received ×2 + lessons completed ×20 + assignments submitted ×15); RLS: org members read, insert own, delete own like / own-or-staff reply. Mock mode simulates likes/replies and adjusts demo XP locally. **Live DB note:** run [`supabase/community_social.sql`](./supabase/community_social.sql) once in the Supabase SQL Editor (idempotent) before live likes/replies/leaderboard work on an existing project; fresh installs get it from `schema.sql`.
6. **Certificates + Public `?verify=ID` View (`certificates` + `verify_certificate` RPC):** Issue certificates (`#cert-modal`), render real ISO QR SVGs pointing to `?verify=<ID>`, and verify publicly even while signed out via `verify_certificate(p_verify_id)` returning **only 5 fields**: `verify_id`, `holder_name`, `course_title`, `issued_at`, `is_valid`.
7. **Announcements (`announcements`):** Shown on Overview, pinned first then newest. RLS: org members read; staff (owner/admin/teacher) write. UI create via `#announcement-modal` (title, message, pin toggle) for owner/admin/teacher, delete for author or admin/owner, students read-only; mock mode seeds 2 announcements per workspace mode.
8. **Private Lesson Notes (`lesson_notes`):** Focus Player Notes tab is real when signed in — list own notes for the current lesson (newest first), add a note with optional `mm:ss` timestamp, delete own notes. RLS is own-rows-only plus active org membership, so staff/admins cannot read another user's notes; included in `export_my_data()`. Mock mode simulates locally. **Live DB note:** run [`supabase/lesson_notes.sql`](./supabase/lesson_notes.sql) once in the Supabase SQL Editor (idempotent) before live notes work on an existing project; fresh installs get it from `schema.sql`.
9. **Lesson Q&A (`lesson_questions`, `lesson_answers`):** Focus Player Q&A tab is real when signed in — questions newest first with answers underneath, ask/answer forms, delete own (staff can delete any), and mark/unmark an accepted answer (question author or staff only, via the `accept_lesson_answer` SECURITY DEFINER RPC; a trigger blocks direct `is_accepted` writes so answer authors cannot accept their own answer). RLS: org members read and post their own; author/staff update/delete; included in `export_my_data()`. Mock mode simulates locally with seeded accepted answers. **Live DB note:** run [`supabase/lesson_qa.sql`](./supabase/lesson_qa.sql) once in the Supabase SQL Editor (idempotent) before live Q&A works on an existing project; fresh installs get it from `schema.sql`.

10. **Member Management (`memberships`, `organization_invitations`):** Modules & Setup shows a Members section for owner/admin only — name, email, role, status, role change (admin/teacher/student), remove member, and pending invitations with revoke. Server-side SECURITY DEFINER RPCs (`list_org_members`, `list_org_invitations`, `change_member_role`, `remove_org_member`, `revoke_org_invitation`) enforce owner protection (owner cannot be demoted/removed, owner role cannot be assigned) and last-admin protection (you cannot remove/demote yourself as the last admin); a guard trigger enforces the same rules on direct table writes and re-invites, and the memberships UPDATE policy no longer allows touching owner rows. **Bulk Invite** in the same section: paste comma/newline/semicolon/CSV emails (e.g. `Name, email`), pick one role (student/teacher/admin/parent), preview valid/invalid/duplicate counts with per-email reasons (invalid, duplicate in list, already a member, invitation already pending; CSV name/header cells ignored, max 200 per run), then invite sequentially through the existing `invite_org_member` RPC with live progress, a per-email result list (added/invited/already-member/failed + error), and a succeeded/failed/skipped summary — failed emails stay in the box for retry. Mock mode simulates by adding pending invitations locally. Mock mode simulates with seeded members/invitations per workspace mode. **Live DB note:** run [`supabase/member_management.sql`](./supabase/member_management.sql) once in the Supabase SQL Editor (idempotent) before live member management works on an existing project; fresh installs get it from `schema.sql`.

11. **Checkpoint Quizzes (`quizzes`, `quiz_questions`, `quiz_attempts`):** Focus Player Quiz tab — staff (owner/admin/teacher) create a quiz per lesson via `#quiz-modal` (title, pass mark %, MCQ questions with 2–4 options) through the atomic `create_quiz` RPC. **Correct answers never reach students:** `quiz_questions` (incl. `correct_option`) is staff-only under RLS; students fetch questions via `get_quiz_for_attempt` (answers stripped server-side) and submit via `submit_quiz_attempt`, which grades server-side and records score/pass — direct INSERT into `quiz_attempts` is not granted, so scores cannot be forged. Students see their own attempts; staff see all results per quiz. Own attempts are included in `export_my_data()`. Mock mode simulates locally with seeded quizzes. **Live DB note:** run [`supabase/quizzes.sql`](./supabase/quizzes.sql) once in the Supabase SQL Editor (idempotent) before live quizzes work on an existing project; fresh installs get it from `schema.sql`.

12. **Weekly Timetable (`timetable_entries`):** Staff (owner/admin/teacher) add weekly recurring entries via `#timetable-modal` (container/course, optional subject title, day of week, start/end, room/location, teacher name) and delete them; every org member sees the Mon–Sun grid with **today highlighted** (computed in the organization timezone). Times are **wall-clock in the organization timezone** (stored as Postgres `time`, no offset), so entries keep their local time across DST; `end_time > start_time` and the same-org container guard are enforced in Postgres, RLS is member-read / staff-write. Toggleable module (`timetable`, default on for school/university/academy/corporate). Mock mode seeds a schedule per workspace mode. **Live DB note:** run [`supabase/timetable.sql`](./supabase/timetable.sql) once in the Supabase SQL Editor (idempotent) before the live timetable works on an existing project; fresh installs get it from `schema.sql`.

13. **Reports:** Per-student progress table (lessons completed %, assignments submitted/graded + average score, quiz attempts best/avg, attendance %, fees paid/pending counts) computed from the already-loaded live workspace slice plus org quiz attempts (`listOrgQuizAttempts`; RLS means students only receive their own). Admin/teacher see all students; students see only their own row. Printable (print CSS hides sidebar/topbar/buttons) and CSV export download. Mock mode computes from seed data (lessons % only for the demo student, others show —). No new SQL.

14. **Lesson Resource Links (`lesson_resources`):** Focus Player Resources tab — staff (owner/admin/teacher) add a resource link (title + https URL) per lesson, every org member lists/opens them (new tab, `rel=noopener`), staff delete. Type (PDF/Video/Document/Link) is auto-detected from the URL in `db.js` and re-derived by a Postgres trigger so it cannot be mislabeled; URL must be https (checked in UI, `db.js`, and a table CHECK), same-org lesson guard trigger, RLS member-read / staff-write, own authored rows in `export_my_data()`. **Links only for now — file upload/storage comes later.** Mock mode normalizes seeded file names and simulates add/delete locally. **Live DB note:** run [`supabase/lesson_resources.sql`](./supabase/lesson_resources.sql) once in the Supabase SQL Editor (idempotent) before live resources work on an existing project; fresh installs get it from `schema.sql`.

### Verification Evidence (Separated Honestly by Environment)
- **Live Supabase — `anon` security & RPC (re-verified in Phase 2B, Confirm email ON):**
  - Direct `anon` `SELECT` returned **`401`** on all 8 checked tables: `organizations`, `containers`, `assignments`, `submissions`, `attendance_records`, `fee_records`, `community_posts`, `certificates`.
  - Public `POST /rest/v1/rpc/verify_certificate` with `{"p_verify_id":"DOES-NOT-EXIST"}` returned **`200 []`**.
- **Live Supabase — authenticated multi-user RLS (verified in Phase 2A while Confirm email was temporarily OFF):**
  - `21/21 PASSED` via [`supabase/verify_rls.mjs`](./supabase/verify_rls.mjs) (`--auto-signup`): 4 users, 2 orgs, full vertical slice, cross-tenant Org B → Org A `SELECT=0` & `INSERT=403`, student/teacher RBAC denials, and `anon` `verify_certificate` returning exact 5 fields.
  - The full **29/29** suite (Phase 2A + 2B assertions: attendance, fee verify, community post/delete rules) was subsequently run live and passed while Confirm email was temporarily OFF for the test window; Confirm email was turned back **ON** immediately after (2027-01-01).
- **Local Docker Postgres 16 (Phase 2B schema + grants + RLS):**
  - [`supabase/rls_test_local.sql`](./supabase/rls_test_local.sql): **`5/5 PASSED`**.
  - Phase 2B SQL test (`attendance_records` mark/read/student-denied, `fee_records` admin verify paid, `community_posts` create/read/teacher-blocked-delete-student-post/student-delete-own, `anon` `verify_certificate` exact 5 fields): **`9/9 PASSED`**.
- **Playwright Desktop (`1280×760`) & Mobile (`390×844`) E2E:**
  - **`10/10 PASSED`**, zero console/page errors, `0` non-Supabase external requests.
  - Verified live unauthenticated `?verify=DOES-NOT-EXIST` → Not Found card + `Back to Prism` clearing `?verify=`, stubbed valid 5-field cert card in EN (`1280px`) and Urdu RTL (`390px`), `PrismDB.buildVerifyUrl`, all 8 views at `390px` and `1280px` with zero overflow, mock community post persistence across reload, QR SVG rendering, and all 3 new modals translated in Urdu RTL.

### Still Mock / Preview / Pending Manual Check
- **Manual live UI walkthrough:** Admin flows were click-tested live on GitHub Pages (org/course/module/lesson/assignment/fee/community/certificate + public verify + reload persistence); the student submit/grade/attendance cycle was verified live via the API/RLS suite (29/29), not via sequential UI logins. A two-real-user UI walkthrough with Confirm email ON is still worth doing before onboarding a real academy.
- **Still mock/preview:** AI Tutor (canned local replies), fallback video scrubber (when no YouTube/Vimeo embed URL is set — no video upload/hosting), real payment gateways (global MoR or regional JazzCash/EasyPaisa/Raast), WhatsApp alerts, and subdomains.

### PWA / Offline (honest scope)
Prism is installable as a PWA ([`manifest.webmanifest`](./manifest.webmanifest), `display: standalone`, scalable SVG icon [`icons/icon.svg`](./icons/icon.svg) (any + maskable)) and registers [`sw.js`](./sw.js) from both `index.html` and `landing.html`. The service worker caches **only the same-origin app shell** (HTML, CSS, JS, vendor bundles, config, manifest, icons): cache-first for static assets, network-first for page navigations with the cached shell as the offline fallback, versioned cache (`prism-shell-v2`) with old-cache cleanup on activate. **Supabase API/Auth requests are never cached** (nor any cross-origin or authorized request) — so the app *opens* offline and signed-out mock/demo mode works, but **live data, sign-in, and every signed-in read/write still need an internet connection**. There is no offline data sync or background queue yet.

## Core Architecture
- **Single Data Layer ([`db.js`](./db.js)):** Unified Supabase + offline Mock Mode wrapper; blocks any `service_role` JWT in frontend config.
- **Zero External Requests (besides Supabase):** System font stack with Urdu/Arabic fallbacks; [`vendor/qrcode.js`](./vendor/qrcode.js) and [`vendor/supabase.js`](./vendor/supabase.js) (`@supabase/supabase-js@2.49.1`) bundled locally.
- **Global-Ready:** ISO-2 country, ISO-3 currency, IANA timezone, major-unit money inputs converted to integer minor units with explicit ISO-4217 exponents (`JPY` 0, `USD`/`PKR` 2, `KWD` 3), UTC `timestamptz` displayed/dated in the organization timezone, `en` + `ur` (RTL) i18n dictionary, regional providers behind module toggles.

## Project Structure
```text
prism-lms/
├── landing.html                  # Standalone public landing page (inline CSS/JS, zero external requests, EN/UR-RTL hero)
├── index.html                    # Shell + Auth/Org/Invite/Course/Module/Lesson/Assignment/Fee/Receipt/Announcement/Quiz/Timetable/Cert modals
├── styles.css                    # System font stack, Light/Dark, RTL, responsive 390px+
├── supabase-config.js            # Live project URL + public anon key (never service_role!)
├── db.js                         # Unified PrismDB layer (Phase 2A + 2B CRUD + mock fallback)
├── data.js                       # 6 modes, seed data, EN/UR i18n dictionary
├── app.js                        # UI engine routed through PrismDB (no direct localStorage)
├── vendor/
│   ├── qrcode.js                 # Local MIT qrcode-generator@1.4.4
│   └── supabase.js               # Local @supabase/supabase-js@2.49.1 UMD
├── supabase/
│   ├── schema.sql                # 27 tables, triggers, RPCs, grants, strict RLS policies
│   ├── fee_receipt_rpc.sql       # Idempotent manual fee receipt RPC migration (run once live)
│   ├── lesson_notes.sql          # Idempotent private lesson notes migration (run once live)
│   ├── lesson_qa.sql             # Idempotent lesson Q&A migration (run once live)
│   ├── community_social.sql      # Idempotent community likes/replies/XP migration (run once live)
│   ├── quizzes.sql               # Idempotent checkpoint quizzes migration (run once live)
│   ├── timetable.sql             # Idempotent weekly timetable migration (run once live)
│   ├── lesson_resources.sql      # Idempotent lesson resource links migration (run once live)
│   ├── member_management.sql     # Idempotent member management RPCs + guard trigger (run once live)
│   ├── grant_fix.sql             # Idempotent least-privilege grant patch
│   ├── rls_test_local.sql        # Local Postgres 16 cross-tenant & RBAC test
│   └── verify_rls.mjs            # 29-assertion Supabase RLS test runner (native fetch)
├── manifest.webmanifest          # PWA manifest (standalone, theme #0f766e)
├── sw.js                         # Service worker: app-shell cache only, never Supabase API/Auth
├── icons/                        # PWA icon icon.svg (any + maskable)
├── prism_lms_preview.html        # Single-file offline preview bundle
├── docs/
│   └── lms_blueprint.md          # Competitor analysis & roadmap
└── Prism_LMS_Progress_Report.pdf # Phase 1 verified audit report
```
