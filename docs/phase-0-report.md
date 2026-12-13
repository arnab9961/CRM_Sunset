# Sunset ERP — Phase 0 final report

**Date:** 12 December 2026
**Scope:** Step 1 foundation — Next.js UI/UX + FastAPI backend, SQLite locally and PostgreSQL in production, with end-to-end verification.

---

## 1. What was built

### Frontend screens

| Area | Screens |
| --- | --- |
| Authentication | Sign in, forgot password, reset password; password visibility toggle, inline validation, friendly errors |
| App shell | Dark navy collapsible sidebar (icon rail), mobile drawer, top bar with module search, notification bell, profile menu, light/dark placeholder |
| Dashboard | DEMO-labelled overview: six key numbers, new-leads bar chart, lead-source donut, follow-up tabs, top performers, recent activity (pure SVG charts, no chart library) |
| Settings home | Permission-filtered grouped cards for every settings area |
| Organisation | Branches, departments, designations (list/create/edit/deactivate with search, filters, pagination) |
| People and access | Employees, users, roles list, role permission matrix, approval layers |
| System setup | Modules toggles, financial years, SMS templates, print templates, integrations |
| Monitoring | Audit log, notifications, import-job history |
| Placeholders | CRM, Project, Inventory, Requisition, Accounts, Billing, HRM, Reports — each explains what is coming and links back |
| Brand | Sunset Group emblem and full lockup redrawn as SVG; login, auth cards, sidebar, top bar and favicon |

Users, roles, employees and settings use the live API. The dashboard is sample
data and is labelled **DEMO** everywhere it appears.

### Backend APIs

All under `/api/v1`; interactive docs at `/docs`.

- **Auth:** `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`,
  `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`.
- **Organisation:** branches, departments and designations — list, create,
  update, delete/deactivate.
- **Employees:** list (own/all scoping), create, update, deactivate.
- **Users:** list (own/all scoping), options, create, update, deactivate.
- **Roles and permissions:** roles CRUD, `GET /permission-groups`,
  `GET|PUT /roles/{id}/permissions`.
- **Approvals:** workflow CRUD, request list/detail, submit, approve/reject with
  layered history and notifications.
- **Settings:** key/value settings, modules list and toggle, financial years,
  SMS and print templates, encrypted integrations, document sequences.
- **Monitoring:** notifications (list, unread count, mark one/all read), audit
  logs, attachments (upload/download/list), import-job history.

Foundation tables: 27 (users, roles, permissions, refresh/reset tokens, audit,
notifications, branches/departments/designations/employees, settings, modules,
financial years, document sequences, approval workflows/steps/requests/actions,
SMS/print templates, integrations, attachments/import jobs). One Alembic
migration creates them; the seed is idempotent and creates the admin only from
`ADMIN_EMAIL` / `ADMIN_PASSWORD`.

---

## 2. File and folder tree (abridged)

```
Sunset_CRM/
├── README.md
├── docker-compose.yml
├── .env.compose.example
├── docs/
│   ├── sunset-erp-phase0-foundation-design.md
│   ├── sunset-full-erp-clone-plan-2026-12-11.md
│   ├── sunset-erp-opencode-deepseek-prompt.md
│   ├── sunset-erp-phase0-schema.generated.sql
│   └── phase-0-report.md
├── backend/
│   ├── Dockerfile                 docker-entrypoint.sh
│   ├── requirements.txt           alembic.ini          pytest.ini
│   ├── alembic/versions/59c7635ab852_phase_0_initial_schema.py
│   ├── app/
│   │   ├── main.py  seed.py
│   │   ├── api/v1/{auth,organization,employees,users,roles,approvals,settings,misc}.py
│   │   ├── core/{config,database,security,permissions,audit,numbering,errors}.py
│   │   ├── models/{core,organization,approvals,settings}.py
│   │   ├── schemas/{auth,core,common}.py
│   │   └── services/approval_service.py
│   └── tests/                     23 tests
└── frontend/
    ├── Dockerfile  package.json  tailwind.config.ts  next.config.ts
    ├── public/
    └── src/
        ├── app/
        │   ├── login/  forgot-password/  reset-password/
        │   ├── api/auth/{login,refresh,logout,forgot-password,reset-password}/
        │   ├── (app)/{dashboard,crm,project,inventory,requisition,
        │   │          accounts,billing,hrm,reports}/
        │   └── (app)/settings/{branches,departments,designations,employees,
        │       users,roles,roles/[roleId],approvals,modules,financial-years,
        │       sms-templates,print-templates,integrations,audit-logs,
        │       notifications,import-jobs}/
        ├── components/
        │   ├── auth/  brand/  layout/
        │   ├── settings/{ResourcePage,RolePermissionsView}.tsx
        │   └── ui/{Button,Input,Select,Textarea,DateInput,Checkbox,Switch,Card,
        │           StatCard,StatusBadge,Avatar,PageHeader,Tabs,EmptyState,Toast,
        │           FormModal,ConfirmDialog,FilterDrawer,DataTable,Charts}.tsx
        └── lib/{api,types,format,mock-data,use-lookup,use-debounced-value,cn}.ts
```

---

## 3. Design tokens used

Static colours only; no gradients outside the subtle login panel and no
glassmorphism. Exposed as CSS variables and Tailwind aliases.

| Token | Value | Use |
| --- | --- | --- |
| Navy / primary | `#12355B` | Sidebar, primary buttons, headings |
| Navy hover | `#0E2A47` | Primary hover/active |
| Orange / accent | `#F97316` | Active nav, highlights, key numbers |
| Background | `#F6F7F9` | App canvas |
| Surface | `#FFFFFF` | Cards, forms, tables |
| Text / ink | `#17202A` | Body copy and labels |
| Muted | `#667085` | Helper text and secondary metadata |
| Border | `#E4E7EC` | Dividers, inputs, cards |
| Success | `#15803D` | Positive status and badges |
| Warning | `#D97706` | Pending/attention states |
| Danger | `#DC2626` | Destructive actions and errors |
| Info | `#2563EB` | Informational banners |
| Soft tints | *-soft variants | Badge and banner backgrounds |

Typography: Inter-style system stack; page title 28/24 px, card title 18 px,
body 14 px, helper 12 px. Radii: 8 px controls, 12 px cards, 16–24 px shells.
Touch targets are at least 44 px; every interactive control has a visible focus
ring, labels sit above fields, and Esc closes modals.

Money uses the taka symbol and lakh grouping (`৳ 42,50,000`), dates render as
`12 Dec 2026`, and phone examples use `01XXXXXXXXX`.

---

## 4. How to run locally with SQLite (exact commands)

### Backend

```powershell
cd C:\projects\Sunset_CRM\backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit .env: DATABASE_URL=sqlite:///./sunset_erp.db,
# a long JWT_SECRET, and your own ADMIN_EMAIL / ADMIN_PASSWORD.
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

### Frontend

```powershell
cd C:\projects\Sunset_CRM\frontend
npm install
copy .env.local.example .env.local
npm run dev
```

Open <http://localhost:3000> and sign in with the admin credentials set in
`backend/.env`. API docs: <http://localhost:8000/docs>. Health:
<http://localhost:8000/health>.

Run the checks:

```powershell
cd C:\projects\Sunset_CRM\backend
.\.venv\Scripts\python.exe -m pytest

cd C:\projects\Sunset_CRM\frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## 5. How to run in production with PostgreSQL (Docker Compose)

```powershell
cd C:\projects\Sunset_CRM
copy .env.compose.example .env
# Edit .env: set POSTGRES_PASSWORD, JWT_SECRET, ADMIN_PASSWORD,
# NEXT_PUBLIC_API_URL and CORS_ORIGINS for the real domain.
docker compose up --build -d
docker compose logs -f backend
```

- Frontend: <http://localhost:3000>
- API: <http://localhost:8000/api/v1>
- The backend entrypoint runs `alembic upgrade head` and the idempotent seed
  before Uvicorn starts.
- PostgreSQL data and uploaded files live in the named volumes `db_data` and
  `uploads`.
- For a public deployment, terminate TLS in front of both services, set
  `CORS_ORIGINS` to the frontend origin, and rebuild the frontend when
  `NEXT_PUBLIC_API_URL` changes (it is inlined at build time).

---

## 6. Build, lint and test results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed, no type errors |
| `npm run lint` | Passed, no warnings or errors |
| `npm run build` | Passed; 38 routes generated, middleware bundled |
| `pytest` | **23 passed** |
| Manual end-to-end | Passed (see below) |

Manual checks in the in-app browser against the running production build:

- Signed in as the seeded admin; dashboard rendered with DEMO labels and no
  console errors.
- Created, edited and deleted a branch; empty state returned afterwards.
- Created a user with a role, signed in as that user, confirmed the sidebar was
  permission-filtered and `/settings/roles` showed the access-denied screen.
- Edited the Accounts role matrix, saved, verified persistence, then reverted.
- Added an approval layer to Material Requisition, saved, verified the card, then
  removed it back to auto-approve.
- Toggled the CRM module off and back on.
- Saved an integration credential, confirmed only `••••••1234` was returned,
  then removed it.
- Marked a notification read and confirmed the unread badge cleared.
- Audit log, import-job history and all settings pages loaded without errors.

---

## 7. SQLite vs PostgreSQL differences handled in the service layer

| Concern | PostgreSQL reference design | Portable implementation |
| --- | --- | --- |
| Primary keys | `uuid` defaults/functions | 36-character string UUIDs generated with `uuid4()` in Python |
| JSON | `jsonb` | SQLAlchemy generic `JSON` (TEXT on SQLite, JSON on PostgreSQL) |
| Timestamps | `timestamptz` / `now()` | Naive UTC `DateTime` values produced by `now_utc()`; identical on both engines |
| Document numbering | `next_document_number()` SQL function | `app/core/numbering.py`: short transaction, `SELECT … FOR UPDATE` on PostgreSQL, a process lock plus optimistic `next_number` compare-and-set on SQLite, retried up to 20 times |
| Boolean | Native `boolean` | SQLAlchemy `Boolean` (INTEGER on SQLite), treated as `bool` in Python |
| Foreign keys | Enforced by default | SQLite `PRAGMA foreign_keys=ON` on every connection |
| Partial/advanced indexes | Possible in PostgreSQL | Avoided; equivalent rules are enforced in the service layer |
| Case-insensitive search | `ILIKE` | `lower(column) LIKE lower(:term)` through SQLAlchemy |

The Alembic migration uses named constraints from a shared naming convention, so
the same migration applies cleanly to SQLite and PostgreSQL. No
PostgreSQL-only SQL is issued by application code.

`app/core/numbering.py` also reads the company timezone setting (default UTC),
so the yearly/monthly reset boundary follows the business timezone rather than
the database server clock.

---

## 8. Assumptions and unclear points

1. **Missing reference schema.** `docs/sunset-erp-phase0-schema.sql` was referenced
   in the brief but was not present in the workspace. The schema was reconstructed
   from `docs/sunset-erp-phase0-foundation-design.md` and the full ERP plan. A
   PostgreSQL reference DDL generated from the models is now available at
   `docs/sunset-erp-phase0-schema.generated.sql`; the runtime source of truth is
   SQLAlchemy + the single Alembic migration.
2. **Single company.** No tenant/company column was added; the design and prompt
   describe one company. Branch scoping is used where ownership matters.
3. **Own-vs-all scope.** “Own” is applied to employees, users, import jobs and
   attachments. Master data and settings screens rely on the permission group
   plus `view_all`/`view` semantics rather than per-record ownership, because the
   foundation has no business documents yet.
4. **Super Admin bypass.** The `super_admin` role always has full access and its
   matrix is read-only in the UI. Other built-in roles use the seeded matrix.
5. **Users cannot be hard-deleted.** The users API deactivates an account
   (preserving audit history), so the UI labels the action “Deactivate” and
   allows reactivation by editing status. Branches, departments, designations,
   employees, roles (unassigned), templates and workflows can be deleted.
6. **Integrations.** Values are encrypted at rest and only a masked hint is
   returned. No live SMS, Facebook or SMTP delivery is attempted in this phase.
7. **Import jobs.** Only history/list APIs and UI exist; Excel parsing is deferred
   to the CRM phase. The seed may leave this list empty.
8. **Brand asset.** The provided Sunset Group logo image was not persisted in the
   workspace, so the mark was redrawn faithfully as vector SVG (sun, tower, palm,
   wave, curved tagline and wordmark) rather than using a raster file.
9. **Dashboard data.** All dashboard numbers, names and amounts are sample
   content, explicitly labelled DEMO, and are not stored in the database.
10. **Password reset delivery.** The forgot-password endpoint returns a generic
    response and stores a hashed token; no email is sent until an SMTP provider
    is configured, so the reset link must be delivered out of band in this phase.
11. **Seed admin.** The admin is created only when `ADMIN_EMAIL` and
    `ADMIN_PASSWORD` are set; rerunning the seed does not overwrite an existing
    password.

---

## 9. Suggested next step

Build **Step 2: the CRM module** on this foundation — leads, follow-ups, visits,
deal negotiation and reports — reusing the permission groups (`crm`,
`crm_config`, `crm_reports`), approval workflows, numbering sequences, audit
logging and design system already in place. Start with the CRM data model and
API, then the lead list/detail and follow-up screens, and add the Excel importer
against the existing import-job history. Keep the same verification loop:
pytest, typecheck, lint, build, then an end-to-end browser pass.
