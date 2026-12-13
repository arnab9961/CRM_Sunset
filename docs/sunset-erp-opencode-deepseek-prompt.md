# OpenCode + DeepSeek — Sunset ERP Build Prompt

## Kon file upload kore start korba (order onujayi)

OpenCode project folder e `docs/` folder baniye ei file gulo rakho:

1. **`sunset-full-erp-clone-plan-2026-12-11.md`** — full ERP plan + tomar 6 ta decision (must)
2. **`sunset-erp-phase0-foundation-design.md`** — Phase 0 design (must)
3. **`sunset-erp-phase0-schema.sql`** — DB schema, backend er jonno reference (must)
4. **`sunset-somikoron-crm-rnd-report-2026-12-11.md`** — CRM detail, Phase 1 er somoy lagbe (ekhon optional)

Tarpor niche **PROMPT** section er pura text copy kore OpenCode e paste koro. Ekbare pura ERP banate bolba na — prompt ta Step 1 (Next.js UI/UX + FastAPI backend foundation) diye shuru kore, jate DeepSeek focus dhore rakhte pare. Database: **SQLite local development e, PostgreSQL production e** — eki code dutotei cholbe.

---

## PROMPT (ekhan theke copy koro)

```text
You are a senior full-stack engineer and UI/UX designer. Build the foundation of "Sunset ERP", a real-estate ERP for a Bangladeshi company: Next.js frontend + FastAPI backend. This is an original product: do not copy any other company's code, branding, logo, or data.

FIRST, READ THESE FILES in the docs/ folder before writing any code:
1. docs/sunset-full-erp-clone-plan-2026-12-11.md
2. docs/sunset-erp-phase0-foundation-design.md
3. docs/sunset-erp-phase0-schema.sql

KEY DECISIONS (do not change these):
- Single company only. No company switcher, no company_id anywhere.
- Monthly Tracker is a separate system. Do not build or integrate it.
- Attendance module comes later. Do not build it now.
- SMS and Facebook integration come later. Build settings screens only, clearly marked "Not connected yet".
- Fresh start with Excel import later. Use clearly-marked DEMO mock data only. Never invent real customer names, phone numbers, or money figures presented as real.

TECH STACK:
- Frontend: Next.js (App Router) + TypeScript + Tailwind CSS, in a frontend/ folder.
- Backend: FastAPI + Python 3.12 + SQLAlchemy 2 + Alembic + Pydantic, in a backend/ folder.
- Database: SQLite for local development, PostgreSQL for production. The SAME code and migrations must run on both. Read the database URL from the DATABASE_URL environment variable only. Never hardcode a database path or password.
- Because SQLite and PostgreSQL differ, write portable models: use SQLAlchemy generic types (String UUIDs generated in Python, JSON instead of JSONB-only features, Boolean, DateTime with timezone handled in Python). Do not use PostgreSQL-only SQL in application code. The docs/sunset-erp-phase0-schema.sql file is the PostgreSQL reference design — implement the same tables/columns/relationships through SQLAlchemy models + Alembic migrations so they work on both databases. If a PostgreSQL feature in that file cannot work on SQLite (for example partial unique indexes or the numbering function), implement the same rule in the FastAPI service layer and note it in your report.
- Mobile-first responsive design. Most users are on mobile phones.
- Dashboard numbers may use typed DEMO mock data in frontend/src/lib/mock-data.ts until the CRM module exists. Login, users, roles, employees, and settings must use the real FastAPI API, not mock data.

DESIGN SYSTEM — STATIC COLORS (use ONLY these colors, defined once as CSS variables / Tailwind theme tokens; never use random colors in components):
- Primary (sidebar, headers, primary buttons): Deep Navy #12355B
- Primary hover: #0E2A47
- Accent (active menu, highlights, key numbers): Sunset Orange #F97316
- Background: #F6F7F9
- Surface / card: #FFFFFF
- Main text: #17202A
- Muted text: #667085
- Border: #E4E7EC
- Success: #15803D, Warning: #D97706, Danger: #DC2626, Info: #2563EB
- Status badge backgrounds must be light tints of the same colors with dark text.
- No gradients except a subtle one on the login screen. No glassmorphism. Clean, flat, professional.

TYPOGRAPHY AND TEXT (very important — every staff member must understand the UI):
- Font: Inter, with "Hind Siliguri" as fallback for Bangla text.
- Base font size 15-16px. Page titles 22-24px bold. Card titles 16px semibold. Table text 14px minimum. Never use tiny grey text for important information.
- Use simple, plain English labels: "Add Lead", "Follow-up Date", "Assigned To", "Save", "Cancel", "Search by name or mobile". Avoid technical jargon in the UI.
- Every form field has a clear label above it and, where needed, one line of helper text below it in muted color.
- Every empty screen shows a friendly empty state: short title, one-line explanation, and a clear action button. Example: "No leads yet — Add your first lead or import from Excel." [Add Lead] [Import Excel]
- Error messages in plain words: "Mobile number must be 11 digits", not "Invalid input".
- Money format: ৳ 12,50,000 (Bangladesh lakh style). Date format: 12 Dec 2026. Phone format: 01XXXXXXXXX.

BUILD IN THIS STEP (Step 1 only — Next.js UI/UX + FastAPI foundation). Work in three parts in order: Part A frontend design system and screens, Part B FastAPI backend core, Part C connect frontend to backend and verify end to end.
1. Design tokens + Tailwind theme from the static colors above.
2. Reusable components: Button (primary/secondary/danger/ghost), Input, Select, Textarea, DatePicker style input, Card, StatCard, StatusBadge, DataTable (search, page size 10/25/50/100, pagination, sortable header look), FilterDrawer, FormModal, ConfirmDialog, Toast, EmptyState, PageHeader with breadcrumb, Tabs, Avatar with initials.
3. App shell: dark navy collapsible sidebar (icon rail when collapsed, bottom-safe drawer on mobile), top bar with global "Search modules..." input, notification bell with badge, light/dark toggle placeholder, profile menu. Sidebar menu: Dashboard, CRM, Project, Inventory, Requisition, Accounts, Billing, HRM, Reports, Settings. Modules not built yet show a "Coming soon" badge and open a clean placeholder page — do not build their business screens now.
4. Login screen: split layout on desktop (brand panel + form), single column on mobile. Email, password with show/hide, "Forgot password?", clear error area. Brand name "Sunset ERP" with a simple original logo mark (sunset arc) drawn in SVG.
5. Dashboard screen (mock data): greeting with date, date-range filter look, stat cards (Total Leads, New Leads, Today's Follow-up, Visits, Collection, Due), To-Do tabs (Today / Missed / Next), a simple bar chart and donut chart drawn with SVG or a lightweight chart library, recent activity list, top performers list. Every number must come from mock-data.ts and be labelled DEMO in a small badge.
6. Settings screens (connected to the FastAPI API, forms must open/close and validate, save shows a success toast): Branches, Departments, Designations, Employees (list + add/edit modal), Users (list + add/edit modal), Roles & Permissions (permission matrix grid: rows = module groups, columns = View All / View / Edit / Delete checkboxes), Approval Layers, Modules on/off toggles, Financial Years, SMS Templates, Integrations page (SMS / Facebook / Email cards marked "Not connected yet" with masked credential fields), Print Templates, Audit Log list, Notifications page, Import Jobs page.
7. Accessibility: visible focus rings, labels linked to inputs, sufficient contrast, touch targets at least 44px on mobile, keyboard-friendly modals (Esc closes).

PART B — FASTAPI BACKEND CORE:
8. Project structure: backend/app/main.py, backend/app/core/ (config, database, security, permissions, audit, numbering), backend/app/models/, backend/app/schemas/, backend/app/api/v1/ routers, backend/alembic/ migrations, backend/tests/. Provide requirements.txt or pyproject.toml, .env.example (no real secrets), and a README with exact run commands for SQLite locally and PostgreSQL in production (docker-compose.yml with postgres + backend + frontend services).
9. Implement all Phase 0 tables from docs/sunset-erp-phase0-schema.sql as SQLAlchemy models + one Alembic migration + seed script (roles, permission groups, default permission matrix, modules, settings, document sequences, approval workflows, SMS templates, and one admin user created from environment variables ADMIN_EMAIL / ADMIN_PASSWORD — never hardcode a password).
10. Auth API: POST /api/v1/auth/login, /auth/refresh, /auth/logout, /auth/forgot-password, /auth/reset-password, GET /auth/me. Passwords hashed with bcrypt or argon2. Short-lived JWT access token + rotating refresh token stored hashed in the database. Login throttling after repeated failures.
11. Permission system: every protected endpoint declares its permission group and action (view_all / view / edit / delete). "view" means own records only; "view_all" means all records. Return clear 403 errors.
12. Core APIs with pagination (?page=&page_size=&search=), sorting, and plain validation errors: branches, departments, designations, employees, users, roles + permission matrix, approval workflows/steps/requests/actions, settings, integration credentials (stored encrypted, API returns masked hint only — never the secret), modules toggle, financial years, sms templates, print templates, notifications, audit logs (read-only), attachments upload/download with permission check, import jobs list.
13. Approval engine service: submit document, approve/reject by layer (approver user or role), auto-approve when no steps are configured, full action history. Document numbering service equivalent to the SQL function, safe under concurrent requests.
14. Every create/update/delete writes an audit log row. Health endpoint GET /health. OpenAPI docs enabled in development.
15. Backend tests with pytest on SQLite: auth flow, permission denied/allowed, own-vs-all scoping, approval 2-layer approve/reject/auto-approve, numbering, seed data present.

PART C — CONNECT AND VERIFY:
16. Frontend API client in frontend/src/lib/api.ts reading NEXT_PUBLIC_API_URL from environment. Login page calls the real API, stores tokens safely, protects app routes, and loads the current user + permissions to show/hide menu items and buttons. Settings screens do real create/edit/list against the API. Dashboard stays DEMO mock data with a DEMO badge.

RULES:
- Work step by step: Part A, then Part B, then Part C. After each part, run the checks for that part and fix errors before continuing.
- Frontend: keep components small and reusable. No page longer than necessary; extract shared UI into components.
- Backend: aggregate counts/sums in the database query, never load all rows into Python to count them. Use transactions for multi-table writes.
- SQLite locally, PostgreSQL in production, same code. Test migrations and tests on SQLite; make docker-compose.yml run PostgreSQL for production.
- Do not build CRM/Project/Inventory/Requisition/Accounts/HRM business screens or APIs in this step. Sidebar placeholders only.
- Do not use any real credentials, tokens, or personal data. Secrets only from environment variables.
- If something in the docs is unclear, choose the simpler option and note it in your final report instead of stopping.

FINAL REPORT FORMAT:
1. What you built (frontend screens + backend APIs)
2. File/folder tree
3. Design tokens used
4. How to run it locally with SQLite (exact commands, frontend and backend)
5. How to run it in production with PostgreSQL (docker compose commands)
6. Frontend build/lint result and backend test result
7. SQLite vs PostgreSQL differences you handled in the service layer
8. Assumptions or unclear points
9. Suggested next step
```

## Step 1 shesh hole next prompt (tokhon use korba)

```text
Step 1 foundation is done (Next.js frontend + FastAPI backend + SQLite/PostgreSQL).
Now build Step 2: the CRM module, frontend and backend, using the same design system,
components, auth, and permission system. Read docs/sunset-somikoron-crm-rnd-report-2026-12-11.md
and section 4 of docs/sunset-full-erp-clone-plan-2026-12-11.md first.
Backend: CRM tables as SQLAlchemy models + Alembic migration (portable SQLite/PostgreSQL),
lead stages and communication statuses with auto-stage-change, leads CRUD with rich filters,
bulk assign/transfer/shuffle, Excel import with template and error rows, lead detail data,
follow-up/next-activity, junk leads with restore, FB lead inbox (marked "Not connected yet"),
deal negotiation, reports APIs with database-side aggregation, pytest tests.
Frontend: CRM dashboard, Lead list with filters and bulk actions, Add/Edit Lead modal,
Lead detail with stage journey and tabs, Follow-up queue, Task/Visit list,
Junk Leads, FB Lead inbox, CRM configuration screens, and the 15 CRM report screens.
Connect everything to the real API; seed clearly-marked DEMO data only.
Same static colors, same plain-English text rules.
Run frontend build/lint and backend tests, fix errors, then report in the same format as Step 1.
```