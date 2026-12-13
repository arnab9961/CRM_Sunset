# Step 2 CRM: gap analysis and build plan

I read the brief, the R&D report, plan §4/§14, README, every backend CRM file, the seed, the migration, the tests and the CRM frontend. Where the two docs differ, the brief decides. The R&D report only fills in details (field lists, labels, template names).

**Current state:**
- **Backend tests:** all 33 pass.
- **Frontend:** `npx tsc --noEmit` fails with 4 errors, so `npm run build` fails today. `npm run lint` was not run.
- **Local database:** `backend/sunset_erp.db` is at revision `dea34aa94cb9` and has 0 leads.

---

## 0. Most serious problems (fix first)

1. **Seed data does not match the brief.**
   - The seed has 17 invented stages ("Attempted Contact", "Closed Lost", …) instead of the brief's 17 stages and probabilities.
   - It has 20 invented communication statuses, each mapped to a stage, instead of the brief's 20 statuses with only 5 default mappings.
   - Lead sources are wrong: it has Google, Reference and Other; it is missing Personal and Referral.
   - The lead code prefix is `LEAD-`; the brief says `L`.
   - The CRM module is seeded `is_enabled=False`.
2. **Frontend does not type-check.** `Checkbox` needs `label`. The errors are at `crm/leads/page.tsx` lines 225, 468 and 780, and `crm/leads/[leadId]/page.tsx` line 1080.
3. **Five nav links go to 404s.** `crmNav` links to `/crm/imports`, `/crm/sms`, `/crm/facebook`, `/crm/reports` and `/crm/settings`, and none of these pages exist.
4. **Follow-up form and backend disagree.** `FollowUpModal` offers next type `call`, but `FollowUpPayload.next_activity_type` only accepts `follow_up|task|visit|stop`, so the save returns 422. Because of this, the dashboard's Today Call count is always 0.
5. **Excel import bugs** (`imports.py`):
   - Rows are passed through `_normalise` twice. The second pass drops `secondary_phone`, `assigned_sr` and `assigned_cr`.
   - `fair_source_id = source_id or sources.get("lead fair")` runs for Excel imports too, so every Excel lead gets source "Lead Fair".
   - The fair import ignores the source column (the brief says "Lead Fair unless source column").
6. **Facebook webhook security.** `POST /crm/facebook/webhook` accepts any unauthenticated body once a verify token exists. There is no signature check. Campaign mapping by Form ID is not implemented. Converting an inbox row with no mobile stores the fake mobile `01000000000`.
7. **Attachments are blocked for sales users.** `misc.py ENTITY_GROUP` has no `crm_lead`, so lead files fall back to the `settings` group. Sales users get 403, and there is no lead-scope check.
8. **Time-zone mismatch.** Queues, dashboard and missed-activity logic compare `next_activity_at`, which is local time typed by the user, with `now_utc()`. Overdue and today counts are 6 hours off for Asia/Dhaka.
9. **Report filters are wrong.**
   - `_lead_clauses` applies the date range to `lead_date` even in activity and call reports. Calls made today on leads created earlier are left out.
   - Junk and deleted leads are not excluded.
   - The `user_id` filter is ignored in 9 reports.
   - There is no `sort`.
   - The funnel is not a real funnel: it divides each stage's current count by the previous stage in `sort_order`, includes the lost stages, and caps the result at 100% instead of being correct by design.

---

## 1. Gap analysis

Legend: **DONE** / **PARTIAL** (what is missing or wrong) / **MISSING**.

### Part A — Configuration, masters, roles

| Requirement | Status | Notes |
|---|---|---|
| Generic lookup CRUD API (`/crm/config/{entity}`) with audit | DONE | `config.py`. Bugs: the audit entry on create uses `payload` (fine); deleting an in-use row relies on a commit failure, and with SQLite foreign keys possibly off it may delete silently. Should block delete or deactivate instead, as `ResourcePage deleteMode="deactivate"` does. |
| Communication Status + mapped stage | PARTIAL | Model and API exist. The seed list and mappings are wrong (see §0.1). |
| Lead Category seed Hot/Warm/Cold | DONE | |
| Profession | DONE | Seeded. |
| Lead Source seed (7 exact) | PARTIAL | Wrong list. |
| Area | DONE | |
| Lead Stage (sort, probability, status) | PARTIAL | Wrong 17. No funnel order field. |
| Teams (leader, members, one team per user) | PARTIAL | Bug: `_set_members` never removes users dropped from the team's list. A leader's own membership is not handled. The team list is returned through `LookupOut` (works). `sort_order` is hard-coded 0. |
| Visit Places seed | DONE | |
| Task Type | DONE | |
| Campaign (source, name, FB Form ID) | DONE | The Form ID has no uniqueness check. |
| Interested Project, Price Range, Requirement Type, Visit Status, Offers | DONE | |
| Internal Task lookup (R&D only) | Out of scope | Not in the brief. |
| Roles: TL and CR seeded | DONE | Both in `ROLES` and `MATRIX`. |
| View All / View / Edit / Delete on every endpoint | PARTIAL | Every endpoint has `require_permission`. Missing: a "Mark as Sold" permission; FB inbox gated only by `crm edit`; `/crm/assignable-users` returns every active user, including those without CRM access. |
| Visibility SE / CRM User own assigned | PARTIAL | `lead_scope` "own" also includes `created_by == user`. A creator keeps seeing a lead after it is transferred away, which goes beyond the brief's "own assigned leads". |
| TL own + team members | PARTIAL | Works, but is keyed on role slug `team_leader`. A leader with another role gets no team scope. Team found only by `leader_user_id` (OK). |
| CR own + CR-assigned | DONE | Same `own` clause. |
| CRM Admin / Admin / Super Admin see all | DONE | Through `view_all`. |
| Tests: SE cannot read another SE's lead by ID | DONE | `test_lead_scope_blocks_guessed_ids`. Needs extending to visits, negotiations, attachments, SMS logs, exports, reports and the dashboard. |
| Config screens (frontend) | MISSING | No `/crm/settings*` pages. |

### Part B — Leads, detail, follow-up automation

| Requirement | Status | Notes |
|---|---|---|
| Lead fields | PARTIAL | All fields exist. Code prefix `LEAD-` instead of `L`. `next_activity_type` cannot be `call`. |
| BD 11-digit validation | DONE | `clean_bd_mobile`. Accepts +880. |
| Duplicate mobile warning | PARTIAL | Warning only after create. `check-mobile` does not normalise its input and is not scoped (it leaks other users' lead names). The edit path never re-checks. |
| Create / edit / soft delete + audit | PARTIAL | Edit cannot clear email. Edit changes SR without changing CR history. Team comes from SR or else CR. |
| Assign / transfer / bulk assign / shuffle with preview | PARTIAL | Shuffle preview (dry_run) works, but the preview distribution is random and differs from the real run. Should use a seeded or balanced round-robin and return the same plan. `_assign_team` sets `updated_by` to the target user (bug). Bulk assign with role `cr` overwrites the team. Transfer only covers SR, with no CR option (the R&D "Call Assign" has an Officer/SR vs CR type). |
| Search name/mobile/address | DONE | |
| Filters | PARTIAL | Backend has all filters except `status=neutral` (the R&D value; the brief's statuses are active/junk/converted, so that is fine) and multi-area. The frontend drawer is missing CR, profession, creator, campaign, occasion and status. |
| Server pagination, sorting, page sizes 10/25/50/100 | PARTIAL | Backend OK. Check the frontend page-size selector (DataTable). |
| Bulk bar: Assign, Transfer, Shuffle, Junk, Delete | DONE | |
| Bulk bar: Send SMS, Wish SMS, Convert to Customer, Export Excel (selected) | MISSING | `BulkKind` has only 5 actions. |
| Assignment history per lead | DONE | In the detail payload. |
| Global Transfer History screen | PARTIAL | API `/crm/transfers` exists with no date filter. No screen. |
| Lead detail header and quick actions | PARTIAL | WhatsApp link (`https://wa.me/880…`) to verify. Has call, SMS, attachment, sold, junk and convert. |
| Stage Journey timeline | PARTIAL | Exists. Conversion and junk/restore do not write journey rows (reason `conversion` is never used). |
| Tabs (10) | DONE | All 10 tabs render. Attachments are blocked by §0.7. |
| Requirements with history | PARTIAL | Add and list only. Property type is a free string (should be the enum Used/Ready/Ongoing/Land Share/Land). No interested project or pricing notes field. Area id not validated. |
| Follow-up workspace (all fields) | PARTIAL | Exists as a modal (`FollowUpModal`) with all fields. Missing: required next date unless Stop (backend allows follow_up with no date). `call` next type rejected. Next type `visit` does not create a `CrmVisit`. No full-page mobile workspace. |
| Save: history, last activity, schedule next, auto stage change (journey reason `automation`), message | DONE | `create_follow_up`. The message text matches the brief. |
| Follow-up on a junk or converted lead | MISSING | Not blocked. |
| Follow-up queue: today / overdue / upcoming / completed (+ untouched) | PARTIAL | Uses UTC (§0.8). Filters missing `status`. "Completed" means `last_activity_at` today, not completed scheduled items. Frontend tabs need checking for completed and untouched. |

### Part C — Visits, negotiation, junk, customers, sold

| Requirement | Status | Notes |
|---|---|---|
| Schedule visit | PARTIAL | Audit `entity_id` is None (row not flushed). Bad `visit_time` causes a 500. Assigned user and status ids not validated. |
| Statuses Scheduled / Visited / Cancelled / Missed | PARTIAL | No cancel endpoint; "missed" is only computed on the frontend. Backend should derive missed as Scheduled with date before today, or mark it. |
| Complete visit with outcome + next activity | PARTIAL | Writes no `CrmLeadActivity` (so reports ignore visits outcome). `next_activity_at` not required when a type is given. |
| List + calendar by day + missed highlight + employee summary | PARTIAL | Frontend calendar and summary exist. The summary groups in Python, not in the database. Visits of deleted and junk leads are included. |
| Deal negotiation fields, auto round, created by | DONE | |
| Negotiation unit description | PARTIAL | Uses `property_description`. |
| Negotiation approval via `deal_negotiation` workflow | PARTIAL | Workflow is seeded and submitted. Problems: `row.status` never syncs after approve/reject (no hook), so filters and reports are wrong. Invalid project raises `ValueError` (500). `list_negotiations` loads every negotiation in Python. |
| Negotiation history screen | MISSING | |
| Junk with reason, list, restore | PARTIAL | No `junked_at`/`junked_by` (the R&D lists junk date). Restore also undeletes soft-deleted leads without delete permission. Reports and dashboard do not exclude junk. No journey entry. |
| Convert to customer | PARTIAL | Missing: journey row, customer code, blocking for junk leads. Done: duplicate mobile warning (409 + `allow_duplicate`). |
| Customer list | DONE | Scoped. |
| Customer detail | PARTIAL | API exists. No frontend detail page; the lead header links to `/crm/customers`. |
| Mark as Sold: permission, sold date, final amount | PARTIAL | Only `crm edit`. No date input (always now). Amount optional. |

### Part D — Import, export, SMS, Facebook

| Requirement | Status | Notes |
|---|---|---|
| Excel template (exact columns + example row) | DONE | `/imports/template`. `/imports/example` is redundant. |
| Upload with defaults source/category/campaign/stage/assign user | PARTIAL | Bugs from §0.5. Default ids and the assign user are not validated. |
| Rows need name + valid mobile | DONE | |
| Duplicate mobile: error / skip / allow | DONE | Skipped rows are not listed or stored on the job. |
| Unknown lookups reported | DONE | Per row. Row number is off by one versus the sheet (header row). |
| Job history total / success / error | DONE | `/imports/history`. |
| Downloadable error list | MISSING | |
| Journey + assignment marked `import` | DONE | |
| CSV fair: code from file name, assign, stop on unknown or inactive code | DONE | `_fair_executive` (employee code → active user). |
| CSV fair preview (file name, executive, rows, duplicates) | DONE | |
| CSV fair: default Lead Fair unless source column | PARTIAL | Source column ignored. |
| Import screens | MISSING | |
| Export lead list Excel with filters + scope + audit | PARTIAL | Export ignores sr / cr / campaign / profession / creator / occasion and the full search. No formula-injection escaping. |
| SMS: template picker, counter, recipient count, birthday/anniversary | PARTIAL | Missing: a preview/count endpoint, segment calculation, filter-based recipients (only ids), and date range for wishes (today only). The placeholder replacement logic is wrong. |
| SMS: queue status "disabled" + exact message | DONE | |
| SMS tab reads logs | DONE | |
| SMS screen | MISSING | |
| SMS templates from the R&D list (Eid, Project Update, Visit Invitation) | MISSING | The seed has Booking, Payment, Due, Welcome, Birthday, Anniversary. |
| FB webhook GET verify with encrypted token | DONE | |
| FB webhook POST | PARTIAL | Checks only that a token exists (§0.6). |
| FB absent credentials → not-configured response + log attempt | DONE | 503 + audit. |
| FB campaign mapping by Form ID | MISSING | |
| FB staging inbox fields | PARTIAL | Missing: project name text (only `project_id`), mobile normalisation, and the source field. |
| FB review: convert (assign choice), transfer, delete; source/campaign kept | PARTIAL | Fake mobile fallback. Assign choice is manual or auto only. |
| Performance auto-assign default OFF, weights + eligible users editable | PARTIAL | Settings exist. Problems: an empty eligible list means "all sales roles"; follow-up completion is a proxy (activities/(activities+load)), not a real completion rate; conversion ignores sold. |
| Auto-assign reason in history; no eligible → unassigned + notify CRM Admins | DONE | |
| FB inbox screen + auto-assign settings screen | MISSING | |

### Part E — Dashboard + 15 reports

| Requirement | Status | Notes |
|---|---|---|
| Dashboard date filter, stage cards, Total / Junk / Sold | DONE | Stage cards include junk leads. |
| To-Do tabs with Missed and Next per tab | PARTIAL | A single missed/next count. Call is always 0. Visits come from the lead, not `crm_visits`. UTC problem. |
| Calendar | DONE | Activities + visits. |
| Charts: source, category, top performers | DONE | |
| Sales Funnel chart | MISSING | |
| Scope + range stated | PARTIAL | Range returned. Scope label missing from the API. |
| 15 report endpoints | PARTIAL | All 15 exist in `reports.py`. Common gaps: no `sort`, aggregate reports not paginated, `user_id` ignored in 9 reports, junk/deleted not excluded, wrong date column (§0.9), dead buggy `_date_filters`, `datetime.utcnow`. |
| Report frontend screens | MISSING | |
| Excel + PDF export | DONE | `/reports/{slug}/export`. 5000-row cap; PDF 2000. |

Report-by-report notes:
- **1 Call:** user × status matrix with totals. Date filter is wrong.
- **2 Call Details:** OK apart from the date filter.
- **3 User Wise:** calls and visits filtered by lead date; no follow-ups / converted / sold columns; no grand-total row.
- **4 User Activity:** no activity date filter.
- **5 Source Wise:** OK. Conversion ignores sold.
- **6 Funnel:** wrong logic (§0.9).
- **7 Team:** stage counts only; no activity or conversion columns.
- **8 Interested Flat/Land:** property type, size and area are hard-coded "—".
- **9 Requirements:** missing area, type and project.
- **10 Sales Probability:** OK. Value basis only price-range max.
- **11 Flat/Land Sale:** ignores Booking/Token stages; inner join drops leads with no project.
- **12 Missed:** lead next activities only; no missed visits.
- **13 Deal Negotiation:** status is the stale `row.status`.
- **14 Call Log:** grouped user × lead × type; should be per user.
- **15 Call Log Details:** calls without a lead are excluded.

### Part F — Migration, seed, tests, build

| Requirement | Status | Notes |
|---|---|---|
| Alembic migration portable SQLite/PostgreSQL | PARTIAL | `dea34aa94cb9` exists and matches the current models. There is no test that the migration equals the metadata (tests use `create_all`). |
| Seed masters / stages / statuses / roles | PARTIAL | Wrong data (§0.1). |
| Separate demo seed command | MISSING | |
| `/api/v1/crm/...` prefix | DONE | |
| Every mutation audit logged | PARTIAL | Missing: `create_visit` / `add_note` audit ids; FB webhook audit has no row ids. |
| Every list/detail scoped | PARTIAL | Scoped: leads, visits, negotiations, customers, SMS logs, call logs, transfers, dashboard, reports. Gaps: `check-mobile`, attachments, FB inbox (unscoped; acceptable if gated by an admin-only group), `assignable-users`. |
| Frontend screens | PARTIAL | Exist: dashboard, lead list, lead detail, follow-up modal, queue, visits, junk, customers list. Missing: config, transfer history, FB inbox, imports, SMS, negotiations, customer detail, 15 reports, full-page follow-up workspace. |
| Required tests | PARTIAL | Exist: scope / ID guessing, TL/CR, auto stage + journey, transfer/shuffle/junk/restore, convert/sold, Excel + fair import, FB duplicate + auto-assign, SMS disabled, funnel ≤100 (trivially, because of the cap). Missing: bulk assign/transfer/shuffle exact counts, CSV rejects unknown code, Excel error rows + error download, report totals match seed, funnel monotonic by design, FB form→campaign mapping and signature, attachments scope, migration parity. |
| Build / lint | MISSING | tsc fails. |

---

## 2. Cross-cutting decisions

- **Migration: edit `dea34aa94cb9` in place.** It is safe because Step 2 is not deployed: there is no git history, the only database is local at that revision with 0 leads, and tests use `create_all`. Procedure:
  1. `cd backend && .venv/Scripts/python.exe -m alembic downgrade 59c7635ab852`, or just delete `sunset_erp.db*`.
  2. Edit the models.
  3. Regenerate: delete the old file's body and run `alembic revision --autogenerate` against a database at `59c7635ab852`, keeping revision id `dea34aa94cb9` and `down_revision='59c7635ab852'`. Or hand-edit it. Use `batch_alter_table` for SQLite.
  4. `alembic upgrade head` then `python -m app.seed`.

  If someone has deployed it by then, switch to a new revision `step2b`. Every schema change below is listed in Part A so it lands once.
- **Time:** add `app/core/clock.py` with:
  - `company_tz(db)`, reading Setting `timezone` (same logic as `numbering._resolve_now`).
  - `local_now(db)`, naive local time.
  - `local_today(db)`.
  - `utc_bounds_for_local_dates(db, date_from, date_to)`, for filtering UTC columns such as `created_at` and `call_time`.

  Convention: `next_activity_at`, `visit_date`/`visit_time` and the sold date are naive local time (what the user types). `created_at` and other audit-like timestamps stay UTC (`now_utc`). Use the helpers in leads, visits, dashboard, reports and the auto-assign service.
- **Shared lead filter:** in `app/api/v1/crm/common.py`, add a `LeadFilters` Pydantic model, an `lead_filters_dep()` FastAPI dependency (all query params), and `apply_lead_filters(stmt, filters)` (move `_apply_filters` + search from `leads.py`). Use it in list, export, SMS recipients, bulk-by-filter and dashboard.
- **Scope rewrite** (`common.lead_scope`), role-agnostic and data-driven:
  - `view_all` → all.
  - Otherwise own = `assigned_sr_id==me OR assigned_cr_id==me OR (created_by==me AND assigned_sr_id IS NULL AND assigned_cr_id IS NULL)`.
  - Plus, if the user is `leader_user_id` of any active team: leads whose `team_id` is in those teams, or whose SR/CR is a member.
  - Always exclude `is_deleted` unless asked. Add `scoped_lead_ids(db, user, include_deleted=False)` and use it everywhere `lead_scope(select(CrmLead.id))` is used today.
- **Exports:** in `exports.xlsx_response`, prefix string cells that start with `= + - @` with `'`. Add an optional `summary` sheet.
- **Permission groups** (seed + matrix):
  - `crm_sold` ("CRM Mark as Sold"): super_admin/admin/crm_admin ALL, team_leader EDIT, others none.
  - `crm_import` ("CRM Import"): crm_admin/admin ALL, team_leader EDIT.
  - `crm_facebook` ("CRM Facebook Inbox"): crm_admin/admin ALL.
  - The Roles matrix UI picks up new groups automatically (it reads `permission_groups`; verify in `RolePermissionsView.tsx`).

---

## 3. Build plan

### PART A — Schema, seed, config, roles (do first; later parts depend on it)

**A1. Model changes** (`backend/app/models/crm.py`), then rebuild migration `dea34aa94cb9`:
- `CrmLeadStage`: add `funnel_order: int | None`. Null means not in the funnel.
- `CrmLead`:
  - Add `junked_at` (DateTime), `junked_by` (String36), `sold_by` (String36), `sold_date` (Date).
  - Keep `sold_at`/`sold_amount`. `next_activity_type` now allows `call`.
  - Indexes: `stage_id`, `team_id`, `lead_date`, `assigned_cr_id`, `created_by`, `last_activity_at`.
- `CrmLeadStageHistory`: indexes `(lead_id)`, `(to_stage_id)`.
- `CrmLeadActivity`:
  - Add `fulfilled_due_at` (DateTime, nullable): the lead's previous `next_activity_at` that this activity completed.
  - Add `visit_id` (String36, nullable).
  - Indexes `(lead_id, created_at)`, `(created_by, created_at)`.
- `CrmLeadRequirement`: add `project_id` (String36), `pricing_notes` (String500). Index `lead_id`.
- `CrmVisit`:
  - Add `visit_type` (String20, default `visit`; values `visit|task`), `task_type_id` (String36), `cancel_reason` (String255).
  - Indexes `(visit_date)`, `(assigned_user_id)`, `(lead_id)`.
- `CrmDealNegotiation`: add `decided_at` (DateTime). Index `lead_id`.
- `CrmLeadAssignment`: add `assignment_role` (String5, default `sr`). Indexes `(lead_id)`, `(created_at)`.
- `CrmFbLead`:
  - Add `project_name` (String150), `external_id` (String120, unique nullable; FB leadgen id), `raw_payload` (JSON), `assignment_note` (String500), `reviewed_by` (String36).
  - Index `mobile`.
- `CrmCustomer`: add `customer_code` (String40, unique). Index `mobile`.
- `CrmCallLog`:
  - `user_id` gets an FK to users (SET NULL).
  - Add `device_call_id` (String120, unique nullable, for later mobile sync), `communication_status_id` (nullable), `synced_at` (DateTime).
  - Indexes `(user_id, call_time)`, `(lead_id)`.
- No `company_id` anywhere.
- Acceptance: a new `tests/test_crm_migration.py` runs `alembic upgrade head` on a temporary SQLite file through `alembic.command.upgrade` with `sqlalchemy.url` overridden, then compares tables and columns with `Base.metadata` (or uses `alembic.autogenerate.compare_metadata`, which must return an empty diff).

**A2. Seed** (`backend/app/seed.py`). Keep it idempotent.
- `CRM_LEAD_STAGES` in the brief's order with probabilities: New Assignment 5, New Lead 10, Not Interested 0, Not Received 5, Cancel 0, Hold 10, EMI 60, Booking 80, Token 70, High Potential 75, Potential 50, Follow Up 30, EXCHANGE 40, Sold 100, Interested 40, Token Lead 65, Registration & Handover 100.
  - `sort_order = index*10`.
  - Default `funnel_order` (an assumption; editable): New Assignment 1, New Lead 2, Follow Up 3, Interested 4, Potential 5, High Potential 6, Token Lead 7, Token 8, Booking 9, Sold 10, Registration & Handover 11.
  - Not in the funnel: Not Interested, Not Received, Cancel, Hold, EMI, EXCHANGE.
- `CRM_COMMUNICATION_STATUSES`: the brief's 20 names in order. Mappings only for Interested→Interested, Not Interested→Not Interested, Visit Scheduled→Follow Up, Token Money→Token, Booking Done→Booking. All others get `None`.
- Lead sources, exactly: Facebook, Lead Fair, Personal, Walk-in, Phone Call, Website, Referral.
- Sequence `lead`: prefix `L`, padding 6, yearly (gives `L000001`). Add sequence `customer` with prefix `CUS-`. Because the sequence already exists, the seed must update the prefix of an existing `lead` row only if `next_number == 1`.
- Module `crm`: `is_enabled=True`. Update the existing row if still False and the CRM row was never toggled; simplest is to set True when the seed runs and the row is False with `updated_at == created_at`.
- `PERMISSION_GROUPS` and `MATRIX`: add `crm_sold`, `crm_import`, `crm_facebook` as in §2.
- `SMS_TEMPLATES`: add "Eid Greeting" (`eid`), "Project Update" (`project_update`), "Visit Invitation" (`visit_invitation`). Placeholders `{customer_name}`, `{company_name}`, `{project_name}`, `{date}`.
- `CRM_SETTINGS`: keep the three keys. `facebook_eligible_user_ids` defaults to `[]`, which now means nobody is eligible.
- Local cleanup: write a one-off `seed --reset-crm-masters`, or tell the user to delete the local database. Recommendation: delete `backend/sunset_erp.db*` (0 leads) and re-run migrations and the seed.
- New file `backend/app/seed_demo.py`, run as `python -m app.seed_demo`:
  - Refuses if `settings.environment == "production"`.
  - Needs `DEMO_PASSWORD` in env; no hard-coded password.
  - Creates employees + users: 3 SE, 1 TL, 1 CR, 1 CRM Admin, with employee codes `20260001…`.
  - Creates team "DEMO Team Alpha" (TL + 2 SE).
  - Creates about 40 leads named "DEMO …" spread over stages and sources, with activities, visits, 2 negotiations, 1 customer and call logs.
  - Idempotent: skip if "DEMO Team Alpha" exists.
  - Add it to the README.

**A3. Config API fixes** (`backend/app/api/v1/crm/config.py`):
- `EXTRA_FIELDS["lead-stages"]` adds `funnel_order`. Add `funnel_order` to `LookupPayload` and `LookupOut`, and to `_serialize`.
- `_set_members(db, team_id, member_ids)`: delete all `CrmTeamMember` rows of this team that are not in `member_ids`, then move or insert the given users (keeps one team per user). Return a warning listing users moved from another team. Leader validation: leader must be active.
- `TeamPayload`: add `sort_order`; return it.
- Campaign: reject a duplicate active `facebook_form_id` (422 "This Facebook Form ID is already used by campaign X").
- Delete: check usage before deleting. Count references on `crm_leads` (and `crm_campaigns.source_id`, `crm_communication_statuses.mapped_stage_id`). If used, return 409 "In use by N leads. Set it to inactive instead."
- `update_crm_setting`: whitelist keys (`CRM_SETTINGS` keys), validate shapes (weights = 3 floats ≥ 0, sum > 0; eligible = list of existing active user ids), flush before audit.
- `/assignable-users`: only active users whose role has `crm` view (use `has_permission`). Add `role_slug`.
- Add `GET /crm/me/scope` returning `{"scope": "all"|"team"|"own", "label": "...", "team_ids": [...]}` for UI labels. Compute in a new `common.scope_info(db, user)`.

**A4. Frontend config screens:**
- `frontend/src/app/(app)/crm/settings/page.tsx`: card index of every config list (gate `crm_config` view).
- `frontend/src/app/(app)/crm/settings/[entity]/page.tsx`: generic page using `ResourcePage` with `endpoint="/crm/config/{entity}"`, `permissionGroup="crm_config"`, `deleteMode="deactivate"` where available.
  - Define the field arrays in `frontend/src/components/crm/configEntities.ts`: name, description, sort_order, is_active, plus extras.
    - Lead stage: probability (0–100), funnel_order.
    - Communication status: mapped stage select, with `optionsFrom: { endpoint: "/crm/config/lead-stages/options" }`. Check how `ResourcePage` parses `optionsFrom` (array vs Page) and adapt.
    - Campaign: source select + facebook_form_id.
    - Price range: min/max.
  - Entity slugs: `communication-statuses`, `lead-categories`, `professions`, `lead-sources`, `areas`, `lead-stages`, `visit-places`, `task-types`, `campaigns`, `projects`, `price-ranges`, `requirement-types`, `visit-statuses`, `offers`.
- `frontend/src/app/(app)/crm/settings/teams/page.tsx`: custom page. Leader select plus a member checkbox list using `useAssignableUsers`; reuse `FormModal`, `DataTable`, `Checkbox` (with `label`).
- `frontend/src/app/(app)/crm/settings/auto-assign/page.tsx`: built in Part D.
- Fix the 4 `Checkbox` tsc errors now: pass `label` and visually hide it, or make `label` optional with `aria-label` (preferred: add an optional `srOnlyLabel` prop to `components/ui/Checkbox.tsx`).
- Tests (`backend/tests/test_crm_config.py`, and update `test_crm.py`):
  - Exact 17 stage names, order and probabilities.
  - 20 statuses with exactly 5 mappings.
  - 7 sources.
  - TL and CR roles exist; `crm_sold`/`crm_import`/`crm_facebook` groups exist.
  - Team member removal works and one team per user holds.
  - Delete-in-use gives 409.
  - Duplicate form id gives 422.
  - Every config create/update/delete writes an `AuditLog`.
  - Update existing `test_crm.py` assertions: `LEAD-` → `L`; "Negotiation Started" → "Token Money" → stage "Token"; etc.
- Acceptance: `.venv/Scripts/python.exe -m pytest -q` is green; `npx tsc --noEmit` passes.

### PART B — Leads, detail, follow-up automation

**Backend** (`leads.py`, `common.py`, `schemas/crm.py`):
1. Scope rewrite as in §2. Use `scoped_lead_ids` everywhere: `leads.py`, `visits.py`, `negotiations.py`, `customers.py`, `sms.py`, `dashboard.py`, `reports.py`.
2. `LeadFilters` + `apply_lead_filters` as in §2.
   - Add `status` values `active|junk|converted` and `area_ids` (comma list).
   - Use them in `GET /crm/leads` and `GET /crm/leads/export` (so the export gets every filter and the same search).
3. `GET /crm/leads/check-mobile?mobile=&exclude_id=`:
   - Normalise with `clean_bd_mobile` (422 on invalid).
   - Return `{duplicate, count, visible_matches:[{id,lead_code,name}], hidden_count}`. Names only for leads in the user's scope.
4. `POST /crm/leads`:
   - Validate assignees are active users with crm view.
   - Record SR assignment (`assignment_role="sr"`) and CR assignment (`"cr"`).
   - `team_id = team_for_user(SR) or team_for_user(CR)`.
   - Keep the duplicate warning.
5. `PUT /crm/leads/{id}`:
   - Allow clearing email (`model_fields_set`).
   - Run the duplicate check on mobile change (warning in response).
   - Record SR and CR changes separately with type `transfer`.
   - Block when `status=='converted'` for SR changes? No: allow, and simply log.
6. `FollowUpPayload`:
   - `next_activity_type` accepts `follow_up|call|task|visit|stop`.
   - Validator: when not `stop`, `next_activity_at` is required and must be ≥ `local_now - 5 min`.
   - Add `visit_place_id` (optional, used when next type is `visit`).
7. `create_follow_up`:
   - Reject when lead status is junk or converted (409 "Restore the lead first").
   - Set `activity.fulfilled_due_at = lead.next_activity_at` (before overwriting).
   - When the next type is `visit`, create a `CrmVisit` (Scheduled, date and time from `next_activity_at`, place from payload) and link `activity.visit_id`.
   - Use `local_now(db)` for `last_activity_at`? No: keep `last_activity_at` in UTC, but compare consistently. Decision: `last_activity_at` = local time (it is a business timestamp shown to users). Document this in clock.py.
8. Queue `GET /crm/follow-ups/queue`:
   - Buckets use `local_now`/`local_today`.
   - `completed` = activities created today by scoped users (return activity rows joined to lead, not leads).
   - Add filter `status` (lead stage status / lead status) and `activity_type`.
   - Counts must apply the same non-bucket filters.
9. Bulk:
   - `_assign_team(db, lead, actor_id)`: `team_id = team_for_user(lead.assigned_sr_id) or team_for_user(lead.assigned_cr_id)`; `updated_by = actor`.
   - `AssignPayload` / `TransferPayload` gain `role: "sr"|"cr"`.
   - Shuffle: deterministic, balanced plan. Sort leads by id, shuffle with `random.Random(seed)` where `seed` is returned by the preview and accepted on confirm, and deal round-robin so counts differ by at most 1. Preview returns `{total, preview:[{user_id,name,count}], seed}`; confirm with the same seed reproduces it.
   - All bulk endpoints also accept `filters: LeadFilters | None` instead of `lead_ids` ("apply to all filtered", capped at 5000). Return `{updated, skipped}`.
   - Add `POST /crm/leads/bulk/convert`, which loops `convert_to_customer` logic, skips duplicates unless `allow_duplicate`, and returns `{converted, skipped_duplicates:[codes]}`.
   - Add `POST /crm/leads/bulk/export`, an Excel export of selected ids. Or reuse GET export with `ids=` (comma).
10. Transfer history `GET /crm/transfers`: add `date_from`/`date_to` (local→UTC bounds on `created_at`), `search` (lead code/name) and the `assignment_role` column.
11. Attachments: in `backend/app/api/v1/misc.py`, `ENTITY_GROUP["crm_lead"]="crm"`.
    - In `list_attachments`, `upload_attachment` and `download_attachment`, when `entity_type=="crm_lead"`, call `app.api.v1.crm.common.get_lead(db, user, entity_id)` (404 outside scope).
    - Skip the "uploaded_by only" restriction for crm_lead, because lead scope governs access.
12. Requirements: `RequirementPayload.property_type: Literal["Used","Ready","Ongoing","Land Share","Land"] | None`; add `project_id` and `pricing_notes`; validate lookup ids. Keep requirements append-only (that is the history). Add `GET` to the detail payload (already there).
13. `decorate_leads`: N+1 issue. `decorate_lead` calls `db.get` per lead. Refactor to build maps once (source, category, project, area names too) and add `source_name`, `category_name`, `project_name`, `area_name` (needed by the R&D list columns).

**Frontend:**
- `crm/leads/page.tsx`:
  - Columns per the R&D: checkbox; code + name + address + source + stage badge; mobile; SR; CR; last activity; next activity; actions (edit, call `tel:`, delete).
  - Page-size select 10/25/50/100.
  - Filter drawer: add CR, profession, creator, campaign, occasion (birthday/anniversary), status (active/junk/converted), lead type (add "new" = created in range with no activity).
  - Bulk bar: add Send SMS / Wish SMS (opens `SmsComposer` from Part D with `leadIds`), Convert to Customer, Export selected.
  - Shuffle preview shows per-user counts before confirm.
  - Scope label comes from `/crm/me/scope`.
- `crm/leads/[leadId]/page.tsx`:
  - Fix Checkbox.
  - WhatsApp `https://wa.me/88{mobile}`.
  - "New follow-up" button links to `/crm/leads/[leadId]/follow-up`.
  - Sold dialog with date + amount (required), shown only with `crm_sold` edit.
  - Junk dialog.
  - The Convert dialog handles the 409 duplicate with "Convert anyway".
- New `frontend/src/app/(app)/crm/leads/[leadId]/follow-up/page.tsx`: full-screen mobile workspace. Extract the form body from `FollowUpModal.tsx` into `components/crm/FollowUpForm.tsx`, used by both. After save, toast the API `message` exactly.
- `crm/follow-ups/page.tsx`: tabs Due today / Overdue / Upcoming / Completed / Untouched with counts; filters date / user / team / project / stage / status.
- New `frontend/src/app/(app)/crm/transfers/page.tsx`: `DataTable` with from, to, lead (link), date, note, type badge (assign/transfer/shuffle/import/facebook/auto_performance), role; filters type, user, date.
- `navigation.tsx` `crmNav`: add "Transfers" `/crm/transfers` and "Negotiations" `/crm/negotiations`.

**Tests** (`backend/tests/test_crm_leads.py`):
- Scope: SE A cannot GET / PUT / DELETE / follow-up / attachment-list SE B's lead (404). After transfer A→B, A loses access. A creator with an unassigned own lead keeps access.
- TL sees members' leads but not other teams'. CR sees CR-assigned leads.
- Admin sees all.
- Follow-up with "Token Money" changes the stage to Token, writes a journey row with `reason=="automation"`, and the message contains "changed to Token automatically".
- Unmapped status: no stage change.
- `next_activity_type="call"` is accepted.
- Next type `visit` creates a visit.
- Missing next date when not stop → 422.
- Bulk assign and transfer: exact `updated`/`skipped` counts (including ids outside scope).
- Shuffle preview counts equal the confirm distribution with the same seed; balanced ±1.
- Assignment history rows typed correctly.
- `check-mobile` normalises "+8801712345678" and hides out-of-scope names.

**Acceptance:** pytest green; tsc passes; manually at 390px width, lead list cards/rows and lead detail tabs scroll horizontally without page overflow.

### PART C — Visits, negotiation, junk, customers, sold

**Backend:**
- `visits.py`:
  - `create_visit`: flush before audit; validate place, user and time (`HH:MM`; 422 on bad input); `visit_type`, `task_type_id`.
  - `POST /crm/visits/{id}/cancel` `{reason}` → status Cancelled; clears the lead's next activity if it pointed at this visit.
  - `POST /crm/visits/{id}/complete`:
    - Requires `next_activity_at` when the type is not stop.
    - Writes a `CrmLeadActivity` (`activity_type="visit"`, comment=outcome, `visit_id`, optional `communication_status_id`, which runs the same auto-stage logic; extract `apply_follow_up(db, lead, user, data)` into `app/services/crm_followup.py` and reuse it in leads and visits).
    - Updates last activity.
  - Missed: computed in SQL. `is_missed = status == Scheduled AND visit_date < local_today`. Return `is_missed` in `_payload`. Add query `bucket=today|upcoming|missed|completed|cancelled`.
  - `GET /crm/visits/calendar?month=YYYY-MM` → `[{date, scheduled, visited, missed, cancelled}]` via GROUP BY.
  - `/visits/summary` → GROUP BY `assigned_user_id`, status in SQL, plus missed.
  - Exclude deleted leads; exclude junk unless `include_junk`.
- `negotiations.py`:
  - Invalid project → `AppError(422)`.
  - `list_negotiations`: paginate in SQL and decorate only page rows (change `_negotiation_rows` to accept `rows`). Filters lead / status / date / user / project.
  - Status sync: in `app/services/approval_service.py` add a registry `DECISION_HOOKS: dict[str, Callable[[Session, ApprovalRequest], None]]` and call it in `act_on_request` after approve/reject.
  - Register `deal_negotiation` in `app/services/crm_negotiation.py` (imported in `app/api/v1/crm/__init__.py`). It sets `CrmDealNegotiation.status` + `decided_at` and, on approve with `final_price`, optionally writes a lead note. Auto-approve (no layers) also sets status.
  - Add `PUT /crm/negotiations/{id}` while pending (creator or edit), audited.
- `leads.py`:
  - Junk sets `junked_at=local_now`, `junked_by`, writes a journey row (`reason="junk"`, from=to=current stage, note=reason) and clears the next activity. Same for bulk junk.
  - Restore: only `status=='junk'` (409 otherwise); clears junk fields; journey `reason="restore"`. Restoring a soft-deleted lead is a separate `POST /leads/{id}/undelete` requiring `crm delete`.
  - Sold: `require_permission("crm_sold","edit")`. `SoldPayload{sold_date: date (required, ≤ today), sold_amount: float (required, >0), note}`. Sets `sold_date`, `sold_amount`, `sold_by`, `sold_at`, moves to stage "Sold" (journey `manual`).
  - Convert:
    - Junk leads → 409.
    - `customer_code=next_document_number("customer", session=db)`.
    - Journey row `reason="conversion"` (stage unchanged, note "Converted to customer CUS-…").
    - Activity note.
    - Keep the duplicate customer mobile 409 + `allow_duplicate`.
- `customers.py`: search, page sizes, `GET /customers/{id}` includes the source lead's journey, activities count and negotiations (reuse lead helpers; scope through the source lead). `customer_payload` adds `customer_code`.

**Frontend:**
- `crm/visits/page.tsx`: use backend `is_missed`, a cancel action, the calendar endpoint, and the complete dialog with communication status + next activity.
- New `frontend/src/app/(app)/crm/negotiations/page.tsx`: list with round, listed / client / counter / final, discount %, approval status badge, link to the lead and to `/settings/approvals` for approvers.
- `crm/junk/page.tsx`: show junk date / by / reason; restore.
- New `frontend/src/app/(app)/crm/customers/[customerId]/page.tsx`: detail plus linked lead history. Make customer list rows link to it.

**Tests** (`backend/tests/test_crm_lifecycle.py`):
- Visit schedule → complete writes an activity and stage automation.
- Missed visit flagged.
- Cancel.
- Negotiation round numbers 1, 2, 3 per lead.
- Approve through `/api/v1/approvals/...` sets `CrmDealNegotiation.status=="approved"` (with a 1-layer workflow configured in the test).
- Junk excluded from `/crm/leads`, included with `status=junk`; restore brings it back; journey rows for junk/restore.
- Convert creates a customer with a code, a conversion journey and lead status converted; duplicate customer mobile 409.
- Sold without `crm_sold` → 403; with it, sets date and amount.
- SE cannot see another SE's visits, negotiations or customers.

**Acceptance:** pytest; tsc; build.

### PART D — Import / export, SMS (disabled), Facebook (disabled)

**Import** (`imports.py`):
- Normalise once. `_run_import` takes already-normalised rows; delete the inner `_normalise`.
- Source: Excel uses `source_id` default, else the row source column (lookup), else none. Fair uses the row source column if present, else Lead Fair. Remove `fair_source_id` from the Excel path.
- Validate default ids (source / category / campaign / stage / assign user) up front: 422 naming the bad field.
- Email validation with `email_validator` per row; error per row.
- `row_number = index + 1` (sheet row, after the header).
- Skipped duplicates get an `ImportJobError` "Skipped: duplicate mobile …". Store `skipped` in the job summary. If `ImportJob` has no column, put it in the message; check the `ImportJob` model and use an existing JSON column if present.
- Permission: `require_permission("crm_import","edit")` for template / preview / import. History stays `crm view` scoped.
- New `GET /crm/imports/{job_id}/errors.xlsx`: columns row, error. Visible to the job creator or users with `view_all`.
- New `POST /crm/imports/leads/preview`: rows, valid rows, duplicates (file/existing), unknown lookup values grouped by column. No writes.
- Fair: keep `_fair_executive`. Add `.csv` enforcement for `/imports/fair*` (the brief says CSV) → 422 for other extensions. Preview adds `duplicate_in_file` and `duplicate_existing`.
- Delete the redundant `/imports/example`, or keep it; template is the documented endpoint.

**Export:** `GET /crm/leads/export` uses `LeadFilters` (Part B) and the safe xlsx. Audit records the filters.

**SMS** (`sms.py`):
- `SmsPayload`: `lead_ids: list[str] = []`, `filters: LeadFilters | None`, `template_id`, `body`, `wish_type: none|birthday|anniversary`, `wish_date_from`/`wish_date_to` (default today, local).
- Add `POST /crm/sms/preview` → `{recipients, without_mobile, characters, encoding: "GSM"|"Unicode", segments, sample_body}`.
  - Segments: GSM-7 160 / 153 per part; if any non-GSM character (Bangla), 70 / 67.
  - Put the helper in `app/services/sms_utils.py`.
- `/sms/send`:
  - Same recipient resolution: ids ∩ scope, or filters ∩ scope; wish uses the month-day range (reuse `_month_day_clause`).
  - Placeholders: `render_template(body, {customer_name, name, lead_code, project_name, company_name, date})`, always replaced.
  - Status `disabled`. Exact message from the brief. Cap 5000 recipients.
- `GET /crm/sms/logs`: add filters status / date / search.

**Facebook** (`facebook.py`):
- `_facebook_credentials(db)` → `{verify_token, app_secret}` from `IntegrationCredential` provider `facebook` (decrypt).
  - GET verify as now, but also audit a mismatch.
  - POST: if `verify_token` or `app_secret` is missing → 503 `facebook_not_configured` + audit `webhook_attempt` (no rows created).
  - Otherwise require header `X-Hub-Signature-256 = "sha256=" + HMAC_SHA256(app_secret, raw_body)`, using `hmac.compare_digest`; mismatch → 403 + audit. Read the raw body with `await request.body()` and parse JSON manually; keep `FbWebhookPayload` for validation.
- Payload handling:
  - Native Meta `{"object":"page","entry":[{"changes":[{"field":"leadgen","value":{leadgen_id, form_id,...}}]}]}`: fetching the lead needs the Graph API, which is disabled. Audit "Graph API not connected", return 202 `{accepted:0, pending_fetch:n}`, and create no inbox rows.
  - Normalised `{"leads":[{name, mobile, email, form_id, project, remarks, external_id}]}` (tests and future connector): create inbox rows.
- Inbox row creation:
  - `mobile = clean_bd_mobile` (invalid → keep raw in remarks, mobile None).
  - Campaign = active `CrmCampaign` with `facebook_form_id == form_id`.
  - Project = `CrmProjectLookup` by case-insensitive name, else `project_name` text.
  - Duplicate flag against existing leads and unconverted inbox rows.
  - `external_id` dedupe (skip if seen).
  - `raw_payload` stored.
  - Notify CRM Admins "New Facebook lead".
- Inbox endpoints: `require_permission("crm_facebook", view|edit|delete)`. Filters `converted`, `duplicate`, date, campaign, search. Add `PUT /crm/facebook/inbox/{id}` to fix name, mobile or email before conversion.
- Convert (`FbConvertPayload{mode: "user"|"auto"|"unassigned", assigned_user_id, allow_duplicate}`):
  - Invalid or missing mobile → 422 "Add a valid mobile number first". Remove the `01000000000` fallback.
  - Source Facebook; campaign and project kept.
  - Mode `auto`, or mode omitted with `facebook_auto_assign_enabled` true: `pick_performance_user`. No pick → unassigned + notify every active user with role `crm_admin`.
  - Assignment history type `facebook` or `auto_performance`, with the score reason in the note.
- `app/services/crm_assignment.py`, rewritten `performance_scores`. All queries are grouped SQL over the last 30 days (`local_now - 30d`).
  - `conversion_rate` = leads assigned in window with status converted or `sold_at` not null, divided by leads assigned in window.
  - `follow_up_completion` = activities with `fulfilled_due_at` in window and `created_at <= fulfilled_due_at + 1 day`, divided by (that count + currently overdue leads whose `next_activity_at` is in window, assigned to the user).
  - `load_score = 1 - open/max_open`.
  - `score = Σ weight_i × metric_i / Σ weights`.
  - Eligible = active users in the `facebook_eligible_user_ids` list who also have crm edit. An empty list means nobody.
  - Deterministic tie-break by lowest open load, then name.

**Frontend:**
- New `frontend/src/app/(app)/crm/imports/page.tsx`, `Tabs` with three tabs:
  1. "Excel import": template download (`apiDownload` + `saveBlob`), defaults selects, duplicate mode, file input, Preview button, then Import.
  2. "Lead fair CSV": file, preview card (file name, executive code + name, rows, duplicates), confirm; error states show the API message naming the code.
  3. "History": jobs table with total / success / errors and a "Download errors" link.
- New `frontend/src/components/crm/SmsComposer.tsx`: template picker (`/crm/sms/templates`), textarea with live character / segment counter (same rules as the backend), recipient count from `/crm/sms/preview`, wish type + date range, and a "Not connected yet" banner (warning tone) stating the exact disabled message. Confirm uses `ConfirmDialog`.
- New `frontend/src/app/(app)/crm/sms/page.tsx`: composer (for filtered or birthday/anniversary audiences) plus a queue log `DataTable` (status badge "Disabled").
- New `frontend/src/app/(app)/crm/facebook/page.tsx`:
  - Connection banner from `/settings/integrations` (masked; "Not connected yet").
  - Inbox table: name, mobile, email, project, campaign/form, remarks, received, duplicate badge, converted.
  - Row actions: Convert (dialog: user / auto / unassigned), Transfer (reviewer), Edit, Delete.
- New `frontend/src/app/(app)/crm/settings/auto-assign/page.tsx`: OFF/ON `Switch`, three weight inputs, eligible users checkbox list, current scores table (`/crm/facebook/performance`), saved through `PUT /crm/settings/{key}`.

**Tests:**
- `backend/tests/test_crm_imports.py`:
  - Excel success rows keep secondary phone, SR/CR and row source.
  - Error rows: bad mobile, unknown area, duplicate in error mode.
  - Skip mode counts.
  - Error-list download returns xlsx with N rows.
  - Journey and assignment `import`.
  - CSV fair `20260001_lead-fair.csv` assigns to the executive with source Lead Fair, or uses the row source when the column is present.
  - Unknown code `99999999_x.csv` → 422 whose message contains `99999999`.
  - Inactive executive → 422.
  - Preview counts.
  - Export respects scope: an SE export contains only their leads.
- `backend/tests/test_crm_facebook.py`:
  - No credentials → 503, audit row exists, zero inbox rows.
  - With credentials (insert `IntegrationCredential` via `encrypt_secret`): bad signature → 403.
  - Good signature with a test payload → inbox row with campaign mapped from form id and normalised mobile.
  - Second post with the same mobile → `duplicate_flag`.
  - Convert without mobile → 422.
  - Convert manual → lead source Facebook, assignment type `facebook`.
  - Auto mode with 2 eligible users, where one has the better metrics → picks that user, history note contains "score".
  - Empty eligible list → unassigned + CRM Admin notification.
  - Native leadgen payload → 202, no rows.
- `backend/tests/test_crm_sms.py`:
  - Preview segments: 160 GSM = 1, 161 = 2, 70 Bangla = 1, 71 = 2.
  - Send by filters counts only scoped leads.
  - Birthday range.
  - Logs status `disabled`.
  - Lead SMS tab shows logs.

**Acceptance:** pytest; tsc; build; manual check that `/crm/facebook` and `/crm/sms` show "Not connected yet".

### PART E — Dashboard + 15 reports

**Backend refactor:** split `reports.py` into the package `backend/app/api/v1/crm/reports/`:
- `__init__.py`: router, index, run, export.
- `params.py`: `ReportParams` dependency with date_from, date_to, user_id, team_id, source_id, stage_id, project_id, search, sort, order, page, page_size (10/25/50/100), include_junk.
- `base.py`:
  - `report_lead_clauses(db, user, p, *, use_lead_date: bool)`: scope via `scoped_lead_ids`, `is_deleted False`, `status != junk` unless `include_junk`, team / source / stage / project / search; the date applies to `lead_date` only when `use_lead_date`.
  - `activity_date_clauses` using `utc_bounds_for_local_dates`.
  - `paginate_sorted(rows, sort, order, page, size, allowed_keys)` for aggregate results (aggregation in SQL; sorting and paging the small aggregated set in Python is allowed).
  - Detail reports use SQL `ORDER BY` (whitelisted map key → column) + `OFFSET`/`LIMIT`.
- `definitions.py`: the 15 handlers.

Every response has the shape `{slug, title, description, columns:[{key,label,type:"text"|"number"|"percent"|"money"|"date"}], rows, totals (row dict or null), total, page, page_size, summary, limits_note, scope_label, date_from, date_to}`.

`GET /crm/reports/{slug}/export?format=xlsx|pdf&...` uses the same params with `page_size=10000`, includes the totals row and a summary sheet, and is audited. Unknown slug → 404.

Report definitions:

| # | Slug | Data source | Columns |
|---|---|---|---|
| 1 | call | `CrmLeadActivity` (date = `created_at`); user = `created_by`; team = actor's team (`CrmTeamMember`) | user, one column per active status (configured order), total; totals row = column sums; "no status" bucket |
| 2 | call-details | per activity | date, user, lead code/name, mobile, type, status, comment, stage now, next activity; SQL paging |
| 3 | user-wise | per SR user | leads assigned (`lead_date` in range), follow-ups / calls (activities in range by user), visits (visits in range, assigned user), untouched (active, assigned, `last_activity_at` null), converted, sold; grand total row |
| 4 | user-activity | per user | follow_up, call, task, visit counts, distinct leads touched, first/last activity time in range |
| 5 | source-wise | source × stage (`lead_date` range) | junk (only if `include_junk`, else separate count query), converted, sold, total, conversion % = (converted ∪ sold distinct)/total; "No source" row via outer join |
| 6 | funnel | see design below | stage, funnel order, leads reached, recorded directly, inferred (skipped), current count, step conversion %, overall conversion % |
| 7 | team | per team | members, leads, active, follow-ups in range, visits, converted, sold, conversion %, plus stage columns |
| 8 | interested-property | per lead | project (lead.project_id), property type / size / area / price range (latest requirement via max(created_at) subquery), latest follow-up listed / offered price, stage; summary grouped by project × property type |
| 9 | requirements | per requirement | lead, project, requirement type, property type, size, area, price range, pricing notes, description, added; filter `property_type` |
| 10 | sales-probability | open (active) leads grouped by stage | probability, leads, value basis total, expected value; summary totals |
| 11 | property-sale | leads with stage in {Booking, Token, Token Lead, Sold, Registration & Handover} or `sold_at` not null; group project ("No project" via outer join) × property type (latest requirement) | booking, token, sold, registered, sold amount sum |
| 12 | missed | UNION of overdue lead activities and missed visits | lead, assigned, activity type, due, days overdue, phone; SQL paging over the union subquery; summary per user |
| 13 | deal-negotiation | negotiations joined to `ApprovalRequest` status | lead, round, project, listed, client, counter, final, discount % ((listed − final)/listed), approval status, created by, date |
| 14 | call-log | per user | total, outgoing, incoming, missed, total duration, avg duration, distinct leads; `call_time` range |
| 15 | call-log-details | per call | time, user, lead (nullable), phone, type, duration, notes, source (manual/mobile_sync), device_call_id |

Report notes:
- 8: label `limits_note`: "Property inventory arrives in a later phase; data comes from lead requirements and follow-up pricing."
- 10: value basis per lead = coalesce(latest negotiation `final_price`, latest negotiation `counter_offer`, latest follow-up `offered_price`, latest follow-up `listed_price`, latest requirement price-range midpoint; when max is 0, use min). Expected = value × probability/100. Computed with SQL subqueries and `coalesce`. Note the basis in `limits_note`.
- 11: same limits note.
- 12 overdue leads: active leads, `next_activity_at < local_now`, type ≠ visit.
- 12 missed visits: Scheduled with `visit_date < local_today`, or status Missed.
- 15: outer-join lead. Scope = (`lead_id` in scope) OR (`lead_id` null AND (`user_id == me` OR view_all)).

**Funnel design** (fixes the >100% bug by construction):
- Funnel stages = active stages with `funnel_order` not null, ordered by `funnel_order`. Explicit order, shown in the summary.
- Per lead in scope (`lead_date` range, non-deleted; junk included only if asked): `max_reached = MAX(funnel_order)` over the union of `{current stage}` and `{to_stage_id of every stage_history row}`. Build it as a subquery with `UNION ALL` + `GROUP BY lead_id`.
- `reached(i) = COUNT(leads WHERE max_reached >= i)`. This is non-increasing in i, so step % = reached(i)/reached(i−1) ≤ 100% always. Overall % = reached(i)/reached(1).
- `recorded_directly(i)` = leads whose current stage or any history `to_stage` equals stage i. `inferred(i) = reached(i) − recorded_directly(i)`: these leads skipped the stage. Show it.
- Leads that never entered a funnel stage are reported as "Outside funnel" in the summary.
- Return `chart` data for the frontend.

**Dashboard** (`dashboard.py`):
- Use `scoped_lead_ids`, exclude junk from stage cards (the Junk card is separate), and `local_today`.
- `todos` = `{follow_up:{today, missed, next}, call:{...}, visit:{...}}`:
  - follow_up and call from `crm_leads.next_activity_type` (`follow_up`/`task` → follow_up; `call` → call).
  - visit from `crm_visits` Scheduled: today = `visit_date == today`; missed = past Scheduled; next = future.
- `totals` adds `untouched`.
- `funnel` from the shared funnel builder (move it to `app/services/crm_funnel.py` and use it in both places).
- `top_performers`: sold + converted count in range, then activity count.
- `scope: {code, label}` from `scope_info`.
- `calendar`: per-day follow-up / call / visit counts.

**Frontend:**
- `crm/page.tsx`:
  - Date range presets (Today / 7d / 30d / This month / custom).
  - Header line "Showing {scope label} · {from}–{to}".
  - Stage cards; Total / Junk / Sold.
  - To-Do `Tabs` (Follow-up / Call / Visit), each with Today / Missed / Next counts linking to the queue with filters.
  - Calendar; Source donut; Category donut; Funnel bar chart (`BarChart`, horizontal); Top performers.
- New `frontend/src/app/(app)/crm/reports/page.tsx`: cards for the 15 reports (from `GET /crm/reports`), gated by `crm_reports`.
- New `frontend/src/app/(app)/crm/reports/[slug]/page.tsx`: one generic viewer.
  - `FilterDrawer` (date, user, team, source, stage, project, include junk) and search.
  - `DataTable` rendering `columns` with type formatting (`lib/format.ts`), sortable headers, server pagination, totals row, `limits_note` banner, summary chips.
  - Excel and PDF buttons (`apiDownload` + `saveBlob`).
  - Funnel slug also renders the bar chart.
  - Mobile: horizontal-scroll table.
- Add a `CrmReport` type to `lib/types.ts`.

**Tests** (`backend/tests/test_crm_reports.py`): build a fixture dataset in the test (2 SE + TL team, 10 leads with known stages, sources, activities, visits, calls, 1 negotiation).
- Call report totals equal the count of activities, and each cell matches.
- User-wise untouched count.
- Source-wise totals = 10 and conversion %.
- Funnel: reached values non-increasing, every step ≤ 100. A lead jumping New Lead → Booking counts as reached for intermediate stages with `inferred > 0`. Lost-stage leads are excluded.
- Missed report includes an overdue lead and a past scheduled visit, with days computed.
- Sales probability expected value equals the hand-computed value.
- Each of the 15 slugs returns 200 with `columns`, and Excel/PDF export returns the correct content types.
- An SE running reports sees only their leads' numbers.
- `user_id` filter honoured.
- Junk excluded by default.
- Dashboard per-tab counts.
- Activities on old leads count in the call report for today's range (regression for §0.9).

**Acceptance:** pytest; tsc; build.

### PART F — Hardening, tests, build, verification, report

1. Audit sweep: every POST/PUT/DELETE in `backend/app/api/v1/crm/*.py` calls `record_audit` after `db.flush()`, so the ids exist. Add a test that walks a list of mutations and asserts an `AuditLog` row was added per call.
2. Scope sweep test (`backend/tests/test_crm_scope_matrix.py`): with SE A, SE B, TL (team: A), CR, and CRM Admin, check every list and detail endpoint:
   - `/crm/leads`, `/leads/{id}`, `/visits`, `/visits/summary`, `/visits/calendar`, `/negotiations`, `/customers`, `/customers/{id}`, `/transfers`, `/call-logs`, `/sms/logs`, `/leads/export`, `/dashboard`, `/reports/user-wise`, `/attachments?entity_type=crm_lead`.
   - Expected: A sees A only; B sees B only; TL sees A + own; CR sees CR-assigned; Admin sees all. A guessing B's ids gets 404.
3. Remove dead code: `reports._date_filters`, `datetime.utcnow`, the unused imports.
4. README: add a CRM section covering migrate, seed, `seed_demo` (`DEMO_PASSWORD`), endpoints overview, disabled integrations and how to enable them later (Settings → Integrations: `facebook` `verify_token` + `app_secret`; webhook URL `/api/v1/crm/facebook/webhook`; Graph API fetch + SMS gateway adapter are the next step).
5. Commands:
   - `cd backend && .venv/Scripts/python.exe -m pytest -q`
   - `rm -f sunset_erp.db* && .venv/Scripts/python.exe -m alembic upgrade head && .venv/Scripts/python.exe -m app.seed && DEMO_PASSWORD=... .venv/Scripts/python.exe -m app.seed_demo`
   - `cd frontend && npx tsc --noEmit && npm run lint && npm run build`
6. Manual verification with the preview browser:
   - Log in as a demo SE: own leads only.
   - As TL: team leads.
   - Follow-up "Token Money": toast "Lead stage changed to Token automatically", journey row shown.
   - CSV fair import `20260001_lead-fair.csv`: preview names the executive, leads assigned.
   - 390px viewport: lead list and lead detail usable.
7. Write `docs/step-2-crm-report.md` with the brief's 8 sections (what was built, tables + migration, seed, how to test, results, disabled items + how to enable, assumptions, next step).

---

## 4. Dependencies and order

- **Part A must land first:** the whole schema (A1), the seed (A2), scope helpers, `clock.py` and the Checkbox fix, because every later part uses them.
- **Part B adds shared pieces** that C, D and E reuse: `LeadFilters`, `scoped_lead_ids` and `services/crm_followup.apply_follow_up` (or create the latter in C and refactor B).
- **Part C** needs the approval hook in `approval_service.py`.
- **Part D's SMS** needs B's `LeadFilters`.
- **Part E's funnel** needs `funnel_order` from A, and its missed report needs visit fields from C.
- **After each part,** update `tests/test_crm.py` for the changed seed names.

## 5. Assumptions and open points

1. **Lead code format:** "prefix L" read as `L` + 6 digits, yearly reset (`L000001`). Confirm whether `L-2026-000001` is wanted instead.
2. **Funnel stages and order:** the default `funnel_order` list is my assumption. Not Interested, Not Received, Cancel, Hold, EMI and EXCHANGE are left out of the funnel. Editable in config.
3. **Who can Mark as Sold:** `crm_sold` granted to Admin, CRM Admin and Team Leader by default, not to SE, CRM User or CR.
4. **Visibility:** "own" no longer includes leads you created once they are assigned to someone else. Unassigned leads you created stay visible to you.
5. **Team Leader scope is data-driven:** any user set as a team's leader gets team scope, whatever their role. The role still exists for its default permissions.
6. **Auto-assign:** an empty eligible list means nobody is eligible (opt-in). Scoring is applied when a Facebook inbox row is converted, not when the webhook arrives (no automatic lead creation while Facebook is disabled).
7. **Webhook signature:** POST needs both `verify_token` and `app_secret` and verifies `X-Hub-Signature-256`. Native Meta leadgen payloads are logged as "Graph API not connected" and create no inbox rows. Only the normalised test/connector payload creates inbox rows.
8. **Times:** business datetimes (`next_activity_at`, `last_activity_at`, visit date/time, sold date) are stored as naive Asia/Dhaka local time. Audit/created timestamps stay UTC.
9. **Lead statuses:** active / junk / converted per the brief. The R&D's "Neutral" is not added.
10. **Out of scope / later** (from the R&D, not in the brief): Internal Task lookup and screens, property inventory (flat/land/share), booking/sale offer, KPI targets, visit geo check-in, mobile call-log sync (the table is ready), AI assistant panel, WhatsApp API, email sending (the Email tab reads `MessageLog` channel `email` only), bulk push.
11. **SMS templates:** "Eid Greeting", "Project Update" and "Visit Invitation" are added to the Step 1 SMS templates. Their wording is mine.
12. **Local database reset:** I assume deleting the local `sunset_erp.db` (0 leads) is acceptable. Otherwise use `alembic downgrade 59c7635ab852` before editing the migration in place.
13. **FB inbox access:** gated by the new `crm_facebook` group (CRM Admin/Admin) rather than lead scope, because rows have no owner before conversion.
14. **Not checked here:** `ResourcePage` `optionsFrom` response shape (array vs Page), and whether the `ImportJob` model has a spare column for the skipped count. The coding agent should confirm both.

### Critical files for implementation
- C:\projects\Sunset_CRM\backend\app\api\v1\crm\common.py
- C:\projects\Sunset_CRM\backend\app\api\v1\crm\leads.py
- C:\projects\Sunset_CRM\backend\app\api\v1\crm\reports.py
- C:\projects\Sunset_CRM\backend\app\models\crm.py
- C:\projects\Sunset_CRM\backend\app\seed.py
- C:\projects\Sunset_CRM\backend\alembic\versions\dea34aa94cb9_step_2_crm_module.py
- C:\projects\Sunset_CRM\backend\app\api\v1\crm\imports.py
- C:\projects\Sunset_CRM\backend\app\api\v1\crm\facebook.py
- C:\projects\Sunset_CRM\frontend\src\components\layout\navigation.tsx
