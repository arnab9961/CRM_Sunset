# Sunset ERP — Phase 0 Foundation Design

Date: 12 December 2026
Companion files: `sunset-full-erp-clone-plan-2026-12-11.md` (full plan + decisions), `sunset-erp-phase0-schema.sql` (PostgreSQL schema for this phase)

Decisions applied: single company (no `company_id`), Monthly Tracker separate with no integration, fresh ERP + Excel import, attendance later, SMS/Facebook later (integration-ready), accountant approves COA before Accounts phase.

---

## 1. Goal of Phase 0

Build the foundation every later module stands on, so CRM/Project/Inventory/Requisition/Accounts/HRM can be added without rework:

1. Auth + employee-linked users
2. Role permission matrix (View All / View / Edit / Delete per module group)
3. Approval engine (multi-layer, per document type)
4. Audit log, notifications, attachments
5. Settings + encrypted integration credentials (SMS/Facebook ready, inactive)
6. Document numbering, Excel import framework, print/report templates
7. Module toggles (add-ons), branches, financial year
8. Frontend shell: sidebar, top bar, global module search, theme, dashboard shell, grid/filter/modal patterns
9. Deployment: Docker Compose on VPS, staging + production, backup

Out of scope for Phase 0: any business module screens (CRM starts Phase 1), attendance, live SMS/Facebook sending, COA (accountant approval first).

## 2. Architecture

- **Frontend:** Next.js + TypeScript, mobile-first PWA. App shell with collapsible sidebar, top bar (module search, notifications, theme, profile), breadcrumb. Shared components: `DataGrid` (server pagination/search/sort, page sizes 10/25/50/100), `FilterDrawer`, `FormModal`, `StatusBadge`, `ConfirmDialog`, toast.
- **Backend:** FastAPI + Python 3.12, modular routers (`core` now; `crm/project/inventory/requisition/accounts/billing/hrm` later). Pydantic schemas, service layer per module, repository functions with explicit SQL/ORM queries — aggregate in Postgres, never pull raw rows to count in Python (Monthly Tracker egress lesson).
- **Database:** PostgreSQL 16 on VPS (Docker). UUID primary keys, `created_at/updated_at/created_by/updated_by` on business tables, soft delete (`deleted_at`) where records must be recoverable, hard delete only for lookups with no references.
- **Auth:** Email + password (argon2/bcrypt hash), short-lived access token + rotating refresh token stored hashed in DB (`refresh_tokens`), password reset tokens hashed with expiry. Login throttling + lockout counter. Optional employee_id login later if Sunset wants Tracker-style login.
- **Authorization:** Every API endpoint declares its permission group + action. `view` = own records only (created_by/assigned_to = user, or team scope where module defines it), `view_all` = all records. Approval authority is separate from CRUD permission.
- **Files:** Attachments table + storage volume/object storage; downloads only through signed, permission-checked URLs. Validate mime/size on upload.
- **Jobs:** Background worker (same codebase) for message sending, import processing, report generation, reminders. Until SMS/Facebook accounts exist, message jobs record `status='disabled'` instead of sending.
- **Secrets:** Integration credentials stored encrypted (Fernet/AES-GCM, key in server env only), UI shows masked hint only. Never plain text — the original ERP's flaw.
- **Deployment:** GitHub Actions → SSH → Docker Compose (frontend, backend, worker, postgres) on VPS, staging subdomain first, daily `pg_dump` backup with retention, health checks. No `down -v`, no drop/truncate in production (Monthly Tracker safety rule).

## 3. Repository layout (proposed)

```
sunset-erp/
  frontend/            Next.js app (shell, auth, settings, dashboards)
  backend/
    app/
      core/            auth, permissions, approval, audit, notifications,
                       settings, attachments, imports, numbering, templates
      modules/         crm/ project/ inventory/ requisition/ accounts/ billing/ hrm/
      main.py
    migrations/        SQL migration files, numbered, forward-only
    tests/
  docker-compose.yml
  .github/workflows/   deploy staging / production
```

## 4. Core data model (schema file implements this)

| Table | Purpose |
|-------|---------|
| `branches` | Branch master (single company, multi-branch ready) |
| `departments`, `designations` | Employee masters (HRM expands later) |
| `employees` | Employee master; login user optionally linked 1:1 |
| `users` | Login accounts (email, password hash, role, branch, status) |
| `roles` | 10 seeded roles (Super Admin … Viewer) |
| `permission_groups` | ~17 module groups (CRM, CRM Config, Accounts, HRM, Settings…) |
| `role_permissions` | Matrix: view_all / view / edit / delete per role × group |
| `refresh_tokens`, `password_reset_tokens` | Session + reset security |
| `approval_workflows`, `approval_workflow_steps` | Per document type, Layer 1..n approvers (user or role) |
| `approval_requests`, `approval_actions` | Runtime approval state + history for any document |
| `settings` | Non-secret key/value (jsonb) |
| `integration_credentials` | Encrypted secrets with masked hint (SMS/Facebook/SMTP) |
| `audit_logs` | Who changed what (old/new jsonb), IP, user agent |
| `notifications` | In-app notifications per user |
| `attachments` | Files linked to any entity |
| `document_sequences` | Lead code, voucher no, requisition no… with prefix/padding/reset |
| `import_jobs`, `import_job_errors` | Excel import tracking + row errors |
| `print_templates` | Invoice/report print header/footer/terms/signature |
| `modules` | Add-on toggles per module |
| `financial_years` | Financial year master for Accounts phase |
| `sms_templates`, `message_logs` | SMS/email/push templates + send log (disabled until gateway) |

Design rules:
- Generic entity link pattern (`entity_type` + `entity_id`) for attachments, audit, approvals, notifications — no FK to business tables, validated in service layer.
- Approval: document submits → `approval_requests` row with `current_layer`; approver of that layer (user or any user with role) approves/rejects; final layer approval completes; rejection ends request. No steps configured = auto-approved (recorded as such).
- Numbering: `next_document_number(key)` function locks the sequence row, supports yearly/monthly reset.
- Permission check helper in backend: `require(group, action)` + queryset scoping for `view` vs `view_all`.

## 5. API conventions

- REST, `/api/v1/<module>/...`, JSON, pagination `?page=&page_size=&search=&sort=` with `{items,total,page,page_size}` response.
- Filters as query params; report endpoints accept date range + entity filters and return aggregated rows; PDF/Excel export as background job or streamed file.
- Errors: `{detail, code}` with proper HTTP status; validation errors field-wise for form display.
- Every mutating endpoint writes audit log; every approval-relevant document goes through approval engine.

## 6. Frontend shell (Phase 0 screens)

Login, forgot/reset password, All Dashboard shell (cards wired per module as phases land), Settings screens: Company profile (single company info in settings), Branches, Departments, Designations, Employees (basic), Users, Roles + permission matrix, Approval Layers, Modules toggle, Financial Years, SMS templates, Integration credentials (masked), Print templates, Audit log viewer, Notifications page, Import jobs page.
Navigation shows only enabled modules the user's role can view.

## 7. Seed data

Roles, permission groups, default matrix (Super Admin all; Admin all except system; module roles scoped), module toggles (core on, others off until phase), default settings (company name, currency BDT, timezone Asia/Dhaka, date format), document sequences (lead, requisition, purchase, voucher…), SMS template placeholders, approval workflows for requisition/purchase/voucher/deal_negotiation (inactive until steps set).

## 8. Testing & QA (Phase 0 exit criteria)

- Auth: login/logout/refresh/reset, throttling, disabled user blocked.
- Permission matrix: each seeded role tested against view/view_all/edit/delete on a dummy entity; own-vs-all scoping verified.
- Approval: 2-layer workflow approve/reject/auto-approve paths.
- Numbering under concurrency; import job with error rows; attachment upload/download permission; audit rows written; notification delivery in-app.
- Mobile-first check (390px) + desktop, light/dark, as admin and as employee-role user.
- Staging deploy + backup restore drill before Phase 1 starts.

## 9. Phase 0 task order

1. Repo + Docker + CI skeleton, staging deploy of hello-world frontend/backend
2. Schema migration 001 (this schema) + seed
3. Auth + users/roles/permissions API + admin screens
4. Approval engine + audit + notifications + attachments
5. Settings/credentials/templates/sequences/import framework
6. Frontend shell + dashboard shell + settings screens
7. QA exit criteria above, then Phase 1 CRM
