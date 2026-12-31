# Prism — Universal Modular LMS (Frontend Prototype v2)

> *"One Platform. Every Way of Learning."*

An adaptive, mobile-first Learning Management System (LMS) frontend prototype designed to work across **Schools/Colleges, Universities, Academies/Coaching Centers, Online Course Creators, Corporate Training Teams, and Independent Learners** — all from one unified codebase.

## What's Built & Verified (Frontend Prototype)
- **6 Adaptive Workspace Modes** with distinct seed data and per-mode `localStorage` persistence:
  - **School / College** (*Crescent Public School*)
  - **University** (*Horizon Tech University*)
  - **Academy / Coaching** (*Apex Prep Academy*)
  - **Online Courses / Creator** (*Bilal Studio Courses*)
  - **Company Training** (*Meridian Labs Corp*)
  - **Independent Learner** (*My Study Space*)
- **Role-Based UI Guards** (`Admin`, `Teacher`, `Student`):
  - **Admin:** Full workspace access, fee verification, module toggles, and demo reset
  - **Teacher:** Teaching, Fast Grader, attendance marking, and certificate issuance (no Fees or Modules & Setup)
  - **Student:** Personal progress, own submissions & turn-in form, read-only attendance & invoices (no Fast Grader or Admin controls)
- **`Ctrl+K` Command Palette:** Keyboard search (`ArrowUp`/`ArrowDown` + `Enter`) across courses, lessons, people, views/settings, modes, and actions
- **Light / Dark Themes + English (LTR) / اردو (RTL) Shell:** Full UI shell localized in Urdu (sample course & people data remains English)
- **Real Scannable ISO QR Codes:** Local bundled MIT `qrcode-generator@1.4.4` ([`vendor/qrcode.js`](./vendor/qrcode.js)) generating 33×33 QR matrices encoding sample verification URLs
- **Mobile-Responsive (`390×844` verified):** Collapsible navigation drawer with mobile role switcher and internal horizontal scrolling for data tables

## Mock / Preview Features (No Backend Yet)
- Video player timeline/play button (simulation only — no MP4/HLS streaming)
- **AI Tutor (Preview)** tab (mocked local replies from lesson summaries — no live LLM API)
- Certificate QR destination URL (`https://prism-lms.local/verify/<ID>` — sample preview URL, no live verification server)
- Fee & payment statuses (manual demo toggles; JazzCash, EasyPaisa, Raast, Bank Transfer, Stripe are labels only)
- Data persistence & RBAC are client-side only (`localStorage`)

## Project Structure
```text
prism-lms/
├── index.html                    # App shell, modals, command palette
├── styles.css                    # Light/Dark tokens, RTL & responsive styles
├── data.js                       # 6 modes, per-mode seed data, EN/UR dictionary
├── app.js                        # Interactive SPA engine & RBAC guards
├── vendor/
│   └── qrcode.js                 # Local MIT qrcode-generator@1.4.4
├── prism_lms_preview.html        # Single-file offline self-contained preview
├── docs/
│   └── lms_blueprint.md          # Competitor analysis & architecture blueprint
└── Prism_LMS_Progress_Report.pdf # Verified audit report (1280px & 390px)
```

## Quick Start
Open [`index.html`](./index.html) directly in a browser, serve locally with:
```bash
python3 -m http.server 4173
```
or double-click [`prism_lms_preview.html`](./prism_lms_preview.html) for the zero-dependency single-file preview.
