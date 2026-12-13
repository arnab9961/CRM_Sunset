# Full ERP Clone Plan — Sunset (based on sunset.somikoronitltd.com R&D)

Date: 11 December 2026
Scope chosen by Arnab: **C. Full ERP clone**
Source: Read-only R&D of the Somikoron IT LTD ERP on 11 Dec 2026 (CRM deep pass + Project/Inventory/Requisition/Accounts/HRM/Settings pass). No data was changed on the source site. Companion file: `sunset-somikoron-crm-rnd-report-2026-12-11.md`.

> Clone the **functionality and workflows**, not the code, branding, or data. Fix the original's flaws instead of copying them (see §11).

---

## 1. What we are building

A multi-company real-estate ERP with 7 module groups:

| # | Module | Purpose |
|---|--------|---------|
| 1 | Core / Settings | Company, branch, users, roles, permissions, approval layers, audit, notifications, integrations |
| 2 | CRM | Lead → follow-up → visit → negotiation → booking pipeline |
| 3 | Project | Projects, sites, BOQ, budget, progress, documents, tasks |
| 4 | Inventory | Items, purchase, stock, material usage/transfer, flat/land/share units |
| 5 | Requisition | Material / service-work / fund requisitions with approval |
| 6 | Accounts + Billing | COA, vouchers, ledger, trial balance, booking billing, collection, contractor bills |
| 7 | HRM | Employee, attendance, leave, salary, KPI |

Plus dashboards per module + one All Dashboard, and PDF/Excel/Print on reports.

## 2. Recommended architecture (fits Sunset's existing stack)

- **Frontend:** Next.js (same as SunsetMonthlyTracker), mobile-first PWA, light/dark theme, collapsible sidebar, global module search, modal CRUD, filter drawer, DataTables-style grids with server-side pagination/search/sort.
- **Backend:** FastAPI (Python) with module routers: `core, crm, project, inventory, requisition, accounts, billing, hrm`.
- **Database:** PostgreSQL (VPS Docker, like Monthly Tracker). One database, module-prefixed tables. Row-level scoping in the API layer for View (own) vs View All.
- **Auth:** Employee-linked user accounts, role permission matrix (View All / View / Edit / Delete per module group), separate approval authority.
- **Files:** Attachments/documents in object storage or VPS volume with signed URLs; never public.
- **Jobs:** Background worker for SMS/email/push, Facebook lead sync, report generation, birthday/anniversary wishes, due reminders.
- **Integrations:** Facebook Lead Ads webhook, SMS gateway, SMTP email, WhatsApp deep links (phase 1) / WhatsApp API (later), mobile call-log sync API, attendance device import/API.
- **Deployment:** Docker Compose on VPS via GitHub Actions (same pattern as Monthly Tracker), daily DB backup, staging subdomain before production.
- **Secrets:** All API keys/tokens masked in UI, stored encrypted server-side. The original shows SMS and Facebook secrets in plain text — do not copy that; rotate those secrets on the source site.

## 3. Core / Settings (build first — everything depends on it)

- Company (multi-company): name, address, phone, email, logo, status; company switcher; branch, currency, financial year, language settings.
- User Management: name, email, role, linked employee, status, last login.
- User Role + permission matrix: ~17 permission groups (CRM, CRM Config, CRM Report, Project, Inventory, Requisition, Accounts, Billing, HRM, Settings, Reports...), each View All / View / Edit / Delete. Seed roles: Super Admin, Admin, CRM Admin, CRM User, Sales Executive, Accounts, HRM, Inventory, Project, Viewer.
- Approval Layer: per document type (requisition, purchase, voucher, deal negotiation...), Layer 1..n approvers (user/role); documents show pending-at-layer state.
- Invoice Setting: print templates per document type (Invoice, Receipt, Payment, Purchase, PO, GRN, RFQ, Quotation, Work Order, Salary Slip) — header/footer/logo/terms/signature.
- Report Setting: report header/footer/logo/signature.
- SMS Setting (provider, sender ID, templates with placeholders, triggers: collection/payment/welcome/due/birthday/anniversary), Email Setting (SMTP), Facebook API Setting (App/Page/webhook), Bulk Push Notification, Cheque Setting, Backup.
- Add-ons: module enable/disable toggles (so modules can be rolled out one by one).
- User Activity audit log; notifications center (new FB lead, approvals, reminders).
- Global module search, theme toggle, profile menu.

## 4. CRM module

Full detail is in the companion R&D report. Summary of what to build:

- Configuration (16 lookups): Communication Status, Lead Category, Campaign (Facebook Form ID mapping), Profession, Lead Source, Offers, Area, Lead Stage, Teams, Project, Price Range, Requirement Type, Visit Places, Visit Status, Task Type, Internal Task.
- Lead stages (17, configurable, with sort order + sales probability %): New Assignment, New Lead, Not Interested, Not Received, Cancel, Hold, EMI, Booking, Token, High Potential, Potential, Follow Up, EXCHANGE, Sold, Interested, Token Lead, Registration & Handover.
- Communication statuses (~55, configurable) with **auto-stage-change mapping** — the key automation.
- Lead list: search, rich filters (date/category/team/project/area/source/SR/CR/profession/creator/campaign/occasion/type/stage/status), bulk assign/transfer/shuffle/delete, Excel import with template, export, Send SMS, Wish SMS, Convert to Customer.
- Lead detail: stage-journey timeline; tabs Followup / Visits / Attachments / Requirements / SMS / Emails / Call Log / Notes; New Followup workspace with next-activity scheduling (follow-up/task-visit/stop), Move to Junk, Mark as Sold, property & pricing.
- Junk leads with restore; FB Lead staging inbox with duplicate flag and conversion; transfer/assign history audit.
- Call Center follow-up queue (due/overdue), Task/Visit list, Deal Negotiation rounds (client/counter/listed/final price, approval), Internal Tasks.
- CRM Dashboard: stage cards, today/missed/next to-dos, calendar, source/category/funnel/top-performer charts. (AI Assistant panel: phase later, capability unverified in original.)
- 15 CRM reports: Call, Call Details, User Wise (incl. untouched), User Activity, Source Wise, Funnel, Team, Interested Flat/Land, Requirements, Sales Probability, Flat/Land Sale, Missed FollowUp/Visit, Deal Negotiation, Call Log, Call Log Details.

## 5. Project module

- Masters: Project Type, Site, BOQ Title (account-linked heads).
- Projects: name, type, site, location, start/end date, status, progress %, image; filter by type/status.
- Project detail tabs: Dashboard (budget/cost/collection/progress cards), BOQ (unit/qty/rate/amount, executed qty/amount), Task (assignee, dates, status, progress), Users, Details, Flat/Land units, BOQ Comparison (budget vs actual variance), Cost Report, Quotation (vendor quotations).
- Project Budget, Documentation (project documents with type/file/uploader), Share Configuration (land-share size/price feeding Share/Package inventory).
- Reports: Project Summary, Project Report, BOQ Report, Project Progress, Project Financial, Project Income, Project At a Glance, Project Details.

## 6. Inventory module

- Masters: Category, Brand, Unit, Item (code/SKU, purchase/sale price, opening stock, alert qty, image).
- Purchase flow: Purchase Order → Purchase/Receive (GRN) → Purchase Bill/Invoice; purchase form with supplier, project, item lines, discount, VAT/tax, transport cost, paid amount, payment account, approval status.
- Material Usage: stock issue to project/site (item, qty, rate, amount, issued to/by, purpose) — this is project cost.
- Stock Transfer between projects/sites; Stock Report (opening, receive, usage, transfer in/out, closing, value).
- Property inventory: Flat (project/building/floor/flat no/size sft/bed/bath/facing/price/sale status), Share/Package, Land (Road/Block/Land).
- Note: original has no separate warehouse master; stock is project/site-centric. Keep that simplicity unless Sunset needs a central store.

## 7. Requisition module

- Material Requisition: project/site, department, required date, priority, item lines (unit/qty/estimated rate/amount/remarks), purpose, attachment → approval layers → feeds Purchase Order.
- Service/Work Requisition: project, work description, vendor/contractor, estimated amount → Work Order chain.
- Fund Requisition: project, purpose/head, requested vs approved amount → payment voucher.
- Lists show status (Pending/Approved/Rejected) and pending-at-layer indicator; print support.

## 8. Accounts + Billing module

- Chart of Group + Chart of Accounts: code, name, group (Asset/Liability/Income/Expense/Equity), parent, opening balance, type (cash/bank/party).
- Vouchers: Receipt, Payment, Journal, Contra, Expense — voucher no, date, party/customer, project, account head, cash/bank account, amount, method (cash/bank/cheque/mobile banking), cheque no/date, narration, attachment, approval status, print.
- Bank Reconciliation.
- Reports: General/Party/Project Ledger, Trial Balance, Balance Sheet, Cash Flow, Income (P&L role), Day Book, Receive & Payment, Cash & Bank, Payable, Receivable, Expense.
- Billing: Sale Offer → Booking (unit + cost breakdown: unit price, utility, parking, registration charges; paid/due/status) → Period/Percentage Billing (installment invoices by construction percentage) → collection via Receipt Voucher → Sale Report + Sale Collection Report.
- Contractor chain: Work Order → Running Bill → Final Bill → Payment Certificate → Payment Voucher.
- Customer module: proper customer record after lead conversion (original's conversion target was not visible — build it properly), linked to bookings, billing, receipts, SMS due reminders.

## 9. HRM module

- Masters: Employee Type, Department, Designation, Leave Type, holiday/shift (labels in original).
- Employee: photo, name, employee ID, department, designation, type, branch/project, joining date, phone, email, address, DOB, gender, blood group, NID, basic salary, **Create User toggle** (login account), accounts party link ("Under" group) for salary/advance ledger.
- Attendance: log (in/out, late/early, working hours, status, source/device), manual entry, attendance report, device sync.
- Leave: application (type, from–to, days, reason), approval, leave report.
- Salary: structure (basic/allowances/deductions), monthly generation with attendance/leave deduction, salary sheet/report, payment status, salary slip print.
- KPI: monthly call/visit/sales targets per employee; Employee + Team Call KPI reports (target vs achieved %). Correction from R&D pass 2: original has no separate visit/sales KPI report pages — build all three properly and connect with SunsetMonthlyTracker scorecards.
- No recruitment module in original; add only if Sunset asks.

## 10. Cross-module flows (the heart of the ERP)

1. **Lead → Cash:** Lead (Token/Booking/Sold stage) → Sale Offer → Booking (unit reserved) → Percentage/Period Billing → Receipt Voucher → Receivable/Due + Sale Collection Report → Ledger/Trial Balance. SMS on booking/collection/due.
2. **Project → Sale:** Project + Share Configuration → Flat/Land/Share units → CRM interested-unit linking → Booking marks unit booked/sold.
3. **Requisition → Cost:** Material Requisition (approval) → Purchase Order → Receive/GRN → stock in → Material Usage to project → project cost + BOQ actual → Payable → Payment Voucher → Ledger.
4. **Service → Contractor payment:** Service Requisition → Work Order → Running Bill → Final Bill → Payment Certificate → Payment.
5. **HRM → CRM:** Employee → user account + role → CRM assignee/team → KPI targets vs CRM activity → KPI reports + Monthly Tracker.
6. **Approvals everywhere:** requisition, purchase, voucher, deal negotiation use Approval Layer; audit via User Activity + history tables (stage journey, transfer/assign history, created-by).

## 11. Improvements over the original (do not clone the flaws)

- Mask/encrypt all secrets; rotate the source site's SMS/Facebook secrets (visible in plain text there).
- Sequential funnel logic (original funnel conversion can exceed 100%).
- Duplicate-lead detection on manual entry, import, and FB inbox.
- Dashboard counts must state filter scope (original CRM dashboard totals are date-scoped without saying so).
- Proper Customer module; visit/sales KPI reports; consistent naming/spelling; mobile-first UI.
- Server-side pagination/aggregation for reports (free-tier/VPS friendly, same lesson as Monthly Tracker egress issue).

## 12. Data model (starting table list)

- Core: companies, branches, users, roles, permissions, role_permissions, approval_layers, approval_steps, notifications, audit_logs, settings, sms_templates, sms_logs, email_logs, push_logs
- CRM: teams, team_members, lead_stages, communication_statuses, lead_categories, lead_sources, campaigns, professions, areas, price_ranges, requirement_types, visit_places, visit_statuses, task_types, offers, leads, lead_stage_history, lead_activities, lead_requirements, lead_attachments, lead_notes, fb_leads, lead_transfers, call_assignments, call_logs, deal_negotiations, internal_tasks
- Project: project_types, sites, projects, project_users, project_tasks, boq_titles, boq_items, project_documents, quotations, share_configurations
- Inventory: item_categories, brands, units, items, suppliers, purchase_orders, purchases, purchase_items, goods_receives, material_usages, stock_transfers, stock_ledger, flats, land_roads, land_blocks, lands, share_packages
- Requisition: material_requisitions (+items), service_requisitions, fund_requisitions, requisition_approvals
- Accounts/Billing: account_groups, chart_of_accounts, vouchers, voucher_lines, bank_reconciliations, customers, sale_offers, bookings, booking_cost_lines, bills (period/percentage), bill_lines, work_orders, running_bills, final_bills, payment_certificates
- HRM: departments, designations, employee_types, employees, attendance_logs, leave_types, leave_applications, salary_structures, salary_sheets, salary_lines, kpi_targets

## 13. Build phases (full ERP, delivered in usable slices)

Estimates assume 1 developer (Arnab) + AI assistance, reusing Monthly Tracker patterns. Ranges are planning estimates, not commitments.

| Phase | Scope | Indicative duration |
|-------|-------|---------------------|
| 0 | Foundation: repo, auth, company/users/roles/permissions, approval engine, audit, notifications, settings shell, design system, dashboards shell | 2–3 weeks |
| 1 | CRM core: config lookups, leads, follow-up, call center, task/visit, junk, transfer/assign, dashboard, core reports | 4–6 weeks |
| 2 | CRM advanced: FB lead ingestion, SMS/email/WhatsApp, deal negotiation, requirements/property linking, remaining reports, KPI link | 3–4 weeks |
| 3 | Project + Property inventory: projects, BOQ, documents, flat/land/share units | 3–4 weeks |
| 4 | Inventory + Requisition + Purchase: items, requisitions with approval, PO/purchase/GRN, material usage, stock transfer/report | 4–5 weeks |
| 5 | Accounts + Billing + Customer: COA, vouchers, ledger/trial balance/reports, booking, percentage billing, collection, contractor bill chain | 5–7 weeks |
| 6 | HRM: employee, attendance, leave, salary, KPI reports | 3–4 weeks |
| 7 | Hardening: data migration/import tools, print templates, backup, QA (mobile-first, admin + employee), training, go-live | 2–3 weeks |

Total indicative: **~6–8 months** part-time-to-full-time solo; faster with a second developer. Each phase is independently usable — CRM (Phase 1–2) can go live while Accounts/HRM are still building, which matches Sunset CX sequencing (CR testing → Sales running → Customer → Accounts).

## 14. Decisions (Arnab, 12 December 2026)

1. **Single company only** — no `company_id` in schema (chosen over multi-company-ready; adding a second company later would need a migration).
2. **Monthly Tracker stays separate, no ERP integration** (chosen over integrate-via-employee_id; employee/target data maintained in both systems).
3. **Fresh ERP + Excel import** — masters, open leads/customers, and opening balances (accounts/stock/customer due) at a cut-off date; legacy history stays in legacy systems.
4. **Attendance later** — HRM starts with employee/leave/salary; salary attendance/leave deduction manual until attendance is added.
5. **SMS + Facebook later** — no gateway/Facebook access yet; build integration-ready settings/templates/FB inbox, activate when accounts exist; do not reuse source-site secrets.
6. **Accountant approves COA + voucher approval rules** before the Accounts phase starts.

## 15. Not verified in R&D (plan treats as inferred)

Per-module dashboard layouts (except All/CRM), Land Road/Block/Land pages, Payment/Journal/Contra/Expense/Bank-Reconciliation forms (Receipt pattern assumed), installment schedule internals, payroll generation internals, Convert-To-Customer form, AI Assistant capability, mobile responsiveness of original.
