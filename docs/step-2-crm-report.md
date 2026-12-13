# Sunset ERP — Step 2 (CRM) final report

**Date:** 13 December 2026
**Scope:** CRM module (Parts A to F) on top of the Step 1 foundation. Single company, no company_id. SMS and Facebook are built integration-ready and stay disabled ("Not connected yet").

---

## 1. What was built

### Part A — Configuration, masters, roles
- **Screens:** CRM Settings (`/crm/settings`), one generic screen per master (`/crm/settings/[entity]`), Teams (`/crm/settings/teams`), Auto-assign (`/crm/settings/auto-assign`).
- **Masters (CRUD, active/inactive, sort order, audit logged):** Communication Status (with optional mapped stage), Lead Category, Profession, Lead Source, Area, Lead Stage (sort, probability, funnel order), Visit Place, Task Type, Campaign (source, name, Facebook Form ID), Interested Project, Price Range, Requirement Type, Visit Status, Offers. Teams: name, leader, members (a user is in one team at a time).
- **API:** `GET /crm/lookups`, `GET|POST /crm/config/{entity}`, `PUT|DELETE /crm/config/{entity}/{id}`, `GET|POST /crm/teams`, `PUT|DELETE /crm/teams/{id}`, `GET /crm/settings`, `PUT /crm/settings/{key}`.
- **Roles and visibility:** Super Admin, Admin, CRM Admin, CRM User, Sales Executive, Team Leader, Customer Representative. New permission groups `crm`, `crm_config`, `crm_reports`, `crm_sold`, `crm_import`, `crm_facebook`. Scope is enforced in the backend (`lead_scope`) on every list and detail call.

### Part B — Leads and follow-ups
- **Screens:** Lead list (`/crm/leads`: search, 16 filters, sort, page sizes 10/25/50/100, bulk bar, export, URL deep links), Lead detail (`/crm/leads/[leadId]`: header with quick actions, stage journey, tabs for follow-ups, visits, attachments, requirements, SMS, email, call log, notes, negotiation, assignment history), Follow-up workspace (`/crm/leads/[leadId]/follow-up`), Follow-up queue (`/crm/follow-ups`: due today, overdue, upcoming, completed, untouched), Transfer history (`/crm/transfers`).
- **API:** leads CRUD with duplicate-mobile warning (`/leads/check-mobile`), `/leads/{id}/stage`, `/follow-ups`, `/requirements`, `/notes`, `/messages`, bulk `assign`, `transfer`, `shuffle` (preview with `dry_run`), `junk`, `delete`, `convert`; `/follow-ups/queue`, `/transfers`, `/call-logs`, `/leads/export` (Excel, scope + filters respected).
- **Automation:** saving a follow-up adds history, updates last/next activity and changes the stage when the status is mapped (journey reason "automation", message "Follow-up saved. Lead stage changed to Token automatically.").

### Part C — Visits, negotiation, junk, customers
- **Screens:** Visits (`/crm/visits`: list, calendar by day, employee summary, missed highlighted), Negotiations (`/crm/negotiations`), Junk Leads (`/crm/junk`, restore), Customers (`/crm/customers`, detail).
- **API:** `/visits` CRUD plus `/complete`, `/cancel`, `/missed`, `/visits/summary`, `/visits/calendar`; `/leads/{id}/negotiations`, `/negotiations`, `PUT /negotiations/{id}` (approval engine, workflow `deal_negotiation`); `/leads/{id}/junk|restore|undelete|sold|convert`; `/customers`.

### Part D — Import, export, SMS queue, Facebook inbox
- **Screens:** Import (`/crm/imports`: Excel with defaults, CSV fair, history, error download), SMS Queue (`/crm/sms`), Facebook Inbox (`/crm/facebook`).
- **API:** `/imports/template`, `/imports/leads(/preview)`, `/imports/fair(/preview)`, `/imports/history`, `/imports/{job}/errors(.xlsx)`; `/sms/templates|placeholders|preview|recipients|send|logs`; `/facebook/webhook` (GET verify, POST), `/facebook/inbox` list/update/convert/transfer/delete/test.
- **Auto-assign (default OFF):** score over 30 days of conversion, follow-up completion and open-lead load; weights and eligible users editable; reason stored in assignment history; nobody eligible means unassigned plus a notification to CRM Admins.

### Part E — Dashboard and 15 reports
- **Screens:** CRM Dashboard (`/crm`: date filter, stage cards, Total/Junk/Sold/Converted, to-do tabs with Missed/Next, calendar counts, Lead Source, Lead Category, Funnel, Top Performers, scope and date range stated), Reports index and report page (`/crm/reports`, `/crm/reports/[slug]`).
- **API:** `/dashboard`, `/dashboard/calendar`, `/reports`, `/reports/{slug}`, `/reports/{slug}/export?format=xlsx|pdf`.
- **Reports:** call, call-details, user-wise, user-activity, source-wise, funnel, team, interested-property, requirements, sales-probability, property-sale, missed, deal-negotiation, call-log, call-log-details (date filter, user/team/source/stage filters, search, sort, server pagination, Excel + PDF, DB-side aggregation).

### Part F — Hardening
- Audit sweep: every CRM POST/PUT/DELETE writes an audit row after `flush()`. Bulk, SMS and Facebook audit rows now carry a real entity id (first lead or inbox row); follow-up and convert delegate to helpers that audit.
- New tests `test_crm_audit.py` and `test_crm_scope_matrix.py`.
- Dashboard cards link to filtered lead lists; the lead list reads `stage_id`, `status`, `lead_type`, other filters, `search` and `new=1` from the URL on load.
- Dead code removed (unused imports in CRM files and seeds, no `datetime.utcnow`, no PostgreSQL-only SQL).
- Test configuration: each pytest process uses its own temporary SQLite file and upload folder (`TEST_DATABASE_URL` / `TEST_UPLOAD_DIR` override), so two runs can no longer collide.
- `next.config.ts` accepts `NEXT_DIST_DIR`, so a verification build can run beside a dev server.
- README gained a CRM (Step 2) section.

## 2. New tables and migration

Migration **`dea34aa94cb9`** ("step 2 crm module"), revision after `59c7635ab852`. It was **rebuilt in place** (same revision id), so a local database that ran an earlier draft must be recreated. It is portable SQLite/PostgreSQL and `alembic check` reports no drift.

28 tables: `crm_areas`, `crm_lead_categories`, `crm_lead_sources`, `crm_lead_stages`, `crm_professions`, `crm_projects_lookup`, `crm_price_ranges`, `crm_requirement_types`, `crm_task_types`, `crm_visit_places`, `crm_visit_statuses`, `crm_offers`, `crm_campaigns`, `crm_communication_statuses`, `crm_teams`, `crm_team_members`, `crm_settings`, `crm_leads`, `crm_lead_activities`, `crm_lead_assignments`, `crm_lead_notes`, `crm_lead_requirements`, `crm_lead_stage_history`, `crm_visits`, `crm_deal_negotiations`, `crm_customers`, `crm_call_logs`, `crm_fb_leads`. SMS history reuses the Step 1 `message_logs` table; attachments reuse `attachments` (`entity_type=crm_lead`).

## 3. Seed data

`python -m app.seed` (safe to repeat): 17 lead stages with probabilities and funnel order, 20 communication statuses with the 5 default mappings, 61 CRM master rows (categories Hot/Warm/Cold, 7 sources, visit places, visit statuses, projects, campaigns, price ranges and so on), the 7 roles and the CRM permission matrix, the `crm` module enabled, `L` + 6-digit lead numbering and `CUS-` customer numbering, SMS templates, the `deal_negotiation` approval workflow.

`python -m app.seed_demo` (needs `DEMO_PASSWORD`, refuses `ENVIRONMENT=production`, safe to run twice): 6 users (`demo.se1@example.com`, `demo.se2@example.com`, `demo.se3@example.com`, `demo.tl@example.com`, `demo.cr@example.com`, `demo.crmadmin@example.com`; employee codes 20260001 to 20260006), "DEMO Team Alpha", 40 leads, activities, visits, 2 negotiations, 1 customer. All clearly labelled DEMO.

## 4. How to test (key flows)

Set up: `alembic upgrade head`, `python -m app.seed`, `DEMO_PASSWORD=... python -m app.seed_demo`, start backend and frontend, sign in with the demo accounts.

1. **Own leads only:** sign in as `demo.se1@example.com`. Leads shows only SE 1's leads (14 in the verification DB). Open another executive's lead URL by id: "not found".
2. **Team scope:** sign in as `demo.tl@example.com`. Leads shows the team members' leads plus the leader's own (27 in the verification DB).
3. **Mapped status changes stage:** open a lead, New Follow-up, status "Token Money", comment, Stop or next date, save. Message: "Follow-up saved. Lead stage changed to Token automatically." The Stage Journey shows a new row (reason: automation).
4. **CSV fair import:** CRM, Import, CSV fair, choose `20260001_lead-fair.csv` (columns `name,mobile`). Preview names "DEMO Sales Executive 1" and the row count. Import. All leads are assigned to that executive and the history type is import. `99999999_fair.csv` stops with "Executive code 99999999 from the file name was not found."
5. **SMS queue:** select leads, Send SMS, confirm. Logs show status `disabled` and "SMS gateway is not connected yet. Messages are saved in the queue and will not be sent."
6. **Facebook:** webhook returns "not connected" until credentials exist. Use the inbox TEST button to add a labelled row, then convert, transfer or delete it. Duplicate mobiles are flagged.
7. **Visit, negotiation, convert, sold:** schedule a visit, complete it with an outcome, add a negotiation round (approval), Convert to Customer (duplicate mobile warns), Mark as Sold (Admin, CRM Admin, Team Leader).
8. **Reports:** CRM, Reports, open each report, change the date range, export Excel and PDF.
9. **Mobile:** set the browser to 390px wide. The lead list becomes cards and the lead detail tabs scroll.
10. **Dashboard links:** click Converted (`/crm/leads?status=converted`), Sold (`?lead_type=sold`), a stage card (`?stage_id=...`) and New Lead (`?new=1`).

## 5. Results

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `npm run lint` | "No ESLint warnings or errors" |
| `npm run build` | success, all CRM routes compile (built with `NEXT_DIST_DIR=.next-verify` to avoid the running server) |
| Backend `pytest -q` (full suite, solo run) | **166 passed, 0 failed** (solo run, exit code 0; includes the 26 new scope-matrix cases and 2 audit tests) |
| `alembic upgrade head` on a fresh DB, `app.seed` twice, `app.seed_demo` | all succeed, second seed creates nothing new |
| `alembic check` | "No new upgrade operations detected." |
| API smoke (port 8013, scratch DB) | SE 1 sees 14 leads, all SE 1 only; TL sees 27 (SE 1 + SE 2); CRM Admin 40; "Token Money" follow-up message "Lead stage changed to Token automatically"; fair CSV `20260001_lead-fair.csv` assigned 2/2 to DEMO Sales Executive 1; `99999999_fair.csv` rejected naming code 99999999 |

New Part F tests: `tests/test_crm_audit.py` (about 45 mutations each asserting an audit row with an entity id, plus a denied call writing none) and `tests/test_crm_scope_matrix.py` (SE A, SE B, TL, CR and CRM Admin against leads, detail, export, visits, summary, calendar, negotiations, customers, transfers, call logs, SMS logs, follow-up queue, attachments, dashboard and user-wise report; guessed ids give 403/404).

## 6. Disabled items and how to enable them later

- **SMS gateway:** sends are saved as `message_logs` rows with status `disabled`. To enable, write an adapter that reads `channel='sms'`, `status='disabled'` rows, calls the provider, then sets `sent` or `failed`; store credentials in Settings, Integrations; run it from a background job.
- **Facebook:** in Settings, Integrations, save `facebook` `verify_token` and `app_secret` (set `INTEGRATION_ENCRYPTION_KEY` in production); point Meta's webhook at `/api/v1/crm/facebook/webhook`; put each form's Form ID on its campaign. Next step is a Graph API fetch that turns a Meta lead id into an inbox row via `ingest_leads`. Until then native Meta notifications are logged as "Graph API not connected" and no lead is created.
- **Auto-assign:** off by default; turn on and choose eligible users in CRM Settings.
- **Property inventory:** later phase. Interested Flat/Land and Flat/Land Sale reports show a limits note.

## 7. Assumptions and unclear points

From the plan (section 5):
1. Lead code format is `L` + 6 digits, yearly reset (`L000001`). Confirm whether `L-2026-000001` is wanted.
2. Default funnel order is an assumption; Not Interested, Not Received, Cancel, Hold, EMI and EXCHANGE are outside the funnel. Editable in config.
3. `crm_sold` is granted to Admin, CRM Admin and Team Leader, not to Sales Executive, CRM User or Customer Representative.
4. "Own" no longer includes leads you created once they are assigned to someone else. Unassigned leads you created stay visible.
5. Team Leader scope is data-driven: any user set as a team leader gets team scope, whatever the role.
6. Auto-assign: an empty eligible list means nobody is eligible (opt-in). Scoring happens when an inbox row is converted, not when the webhook arrives.
7. Webhook POST needs both `verify_token` and `app_secret` and verifies `X-Hub-Signature-256`. Native Meta payloads create no inbox rows.
8. Business datetimes (next/last activity, visit date and time, sold date) are stored as naive Asia/Dhaka local time; audit and created timestamps stay UTC.

Builder choices and deviations to confirm:
- Lead code format `L000001` (see 1).
- Funnel order and exclusions as in 2.
- Mark as Sold limited as in 3; creator loses visibility after reassignment (4).
- Excel import: a value in the row beats the screen default.
- A local development database created from the earlier draft migration must be recreated (migration was rebuilt in place under the same id).
- Negotiations with no approval steps configured are approved automatically; with steps they stay pending and can still be edited.
- The converter keeps access to a customer they created even if the source lead later leaves their scope.
- Facebook webhook and test-lead responses now also return `ids` of new inbox rows (used for the audit entity id).
- Unused imports in older Step 1 files (`auth.py`, `misc.py`, `organization.py`, `settings.py`, `users.py`, `approval_service.py`) were left untouched.

## 8. Suggested next step

Run the manual browser pass below, then either (a) connect the SMS gateway adapter and the Facebook Graph API fetch once credentials arrive, or (b) start the property inventory phase so the flat/land reports can use real stock.

---

## Manual browser verification

Done on 13 Dec 2026 in the built app (backend :8013, frontend :3013, scratch DB with demo seed), viewport 390 x 844.

| Check | Result |
|---|---|
| Sign in as `demo.se1@example.com`, open Leads | Pass: "Showing 1–10 of 16" (SE1's 14 demo leads + 2 fair-imported). Cards layout, no page-level horizontal scroll (only the CRM tab bar scrolls inside itself). |
| Team Leader sees team leads | Pass (API smoke): TL 27 leads = SE1 + SE2; CRM Admin 40. |
| Lead detail at 390px | Pass: header, stage badge, Call / WhatsApp / Send SMS / Attachment / Junk / Convert usable; Mark as Sold hidden for Sales Executive. |
| Follow-up with "Token Money" | Pass: toast "Follow-up saved. Lead stage changed to Token automatically."; Stage journey shows New Lead → Token with "Automatic" badge and next activity scheduled. |
| CSV named `20260001_lead-fair.csv` | Pass: both leads assigned to DEMO Sales Executive 1; journey shows "Import · Imported from 20260001_lead-fair.csv". `99999999_fair.csv` rejected naming the code. |
| Dashboard + Funnel report at 390px | Pass: scope line "Showing your assigned leads" and the date range stated. |
| SMS Queue | Pass: "Not connected yet" banner and the exact queue message. |
| Facebook Inbox as Sales Executive | Pass: "You do not have access to this page" (backend-gated by `crm_facebook`). |

Small follow-up noticed: the CRM tab bar still lists Import, Facebook Inbox and CRM Settings to a Sales Executive (opening them shows the access-denied page). Hiding tabs by permission is a UI nicety only; the backend already blocks access.
