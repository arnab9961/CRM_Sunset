# CRM R&D Report — sunset.somikoronitltd.com

Date: 11 December 2026
Prepared for: Arnab / Sunset
Method: Read-only research inside the signed-in application. No data was created, edited, deleted, sent, imported, or exported. Forms were opened only to record fields and closed without saving. No customer data or credentials are included in this report.

## 1. Executive summary

This is **not a standalone CRM**. It is a **real-estate ERP** branded "Sunset", developed by Somikoron IT LTD, with modules for Dashboards, Project, Inventory, Requisition, Accounts, HRM, and CRM.

The CRM is tightly coupled to:
- Projects, flats, land, and land shares/packages
- Booking, sale offers, and billing/collection
- HRM employee KPI (call / visit / sales targets)
- Users, roles, and teams
- Facebook Lead Ads ingestion, SMS gateway, email, WhatsApp links, and mobile call-log sync

**Recommendation:** Do not copy the whole ERP. Build a clean CRM core first (leads, follow-up, call center, visits, reports, roles), then connect property/booking and KPI in phase 2. Sunset already has lead pipeline logic in the legacy `sunset_crm` and target/activity logic in SunsetMonthlyTracker, so the new CRM should reuse those concepts instead of starting from zero.

## 2. Navigation map

### ERP level
- Dashboards: Project, Inventory, Accounts, HRM, CRM, All Dashboard
- Project
- Inventory
- Requisition
- Accounts
- HRM
- CRM: Configuration, Lead, Call Center, Visits, User Wise Report

### CRM level (inside /crm-module)
- CRM Dashboard
- Configuration
- Lead
- Call Center
- Task/Visit
- Property
- Reports
- KPI

### Top bar (every page)
Global module search, settings gear, light/dark toggle, module grid, notifications bell (mainly "New Facebook lead" alerts), profile menu.

### Settings
Company Profile, User Management, User Role, Software Setting, Approval Layer, SMS Setting, Email Setting, Facebook API Setting, General Setting, Invoice Setting, Add-ons, Bulk Push Notification, Language, Currency, Branch, Product Type/Unit/Category.

## 3. Dashboards

### All Dashboard
Date-range filter; KPI cards for Project, Purchase, Sales, Collection, Expense, Due, Payables, Receivables; CRM cards (Total Leads, New Leads, Follow-up, Visit); HRM present/absent/leave; inventory; project progress table; expense donut; calendar; activity feed; leaderboard; task list; charts.

### CRM Dashboard (/crm-module)
- Date filter
- Stage cards: Total Lead, Junk Lead, Sold, plus a card per lead stage with counts
- To-Do List tabs: Today's Followup / Call / Visit, with Missed and Next counts
- Calendar with per-day call/visit counts
- Charts: Lead Source, Lead Category, Sales Funnel, Top Performers
- "AI Assistant" panel with user selector and Today/Weekly/Monthly/Yearly/All tabs (capability not verified)

Note: dashboard stage totals appear date-scoped and did not match the full lead-list total. In our build, dashboard counts must clearly state their filter scope.

## 4. Lead module (core)

### Lead list
Columns: SL, checkbox, lead code + name + address + source + stage badge, mobile (+880), SR/Officer, CR, Last Activity, Next Activity, actions (edit, call, delete). Search by name/mobile/address; page sizes 10/25/50/100.

Bulk/top actions: New Lead, Call Assign, Bulk Import, Send SMS, Convert To Customer, Transfer, Wish SMS, Delete, Filter.

Filters: date range, category, team, interested project, area (multi), source, SR/Officer, CR, profession, creator, campaign, occasion (birthday/anniversary), lead type (Converted / Non-Converted / New / Sold / Without Stage), stage, status (Active/Junk/Neutral), plus summary download and Excel export.

### New Lead form
- Basic: date, auto lead code, name*, phone (+880), secondary phone, assign user/SR, CR, lead stage
- Lead details: source, interested project, category, campaign
- Personal: organization, designation, birth date, anniversary date, profession, address, email

### Lead stages (17, configurable)
New Assignment, New Lead, Not Interested, Not Received, Cancel, Hold, EMI, Booking, Token, High Potential, Potential, Follow Up, EXCHANGE, Sold, Interested, Token Lead, Registration & Handover.

Each stage has description, sort order, **sales probability %**, and status.

### Other lead areas
- **Junk Lead:** same grid plus Restore, junk date/reason.
- **FB Lead inbox:** raw Facebook leads (name, mobile, email, project, campaign/form, remarks, duplicate flag, converted yes/no) held in a staging inbox before conversion to Lead.
- **Transfer History:** from user, to user, lead, date, note, type.
- **Call Assign:** date, assign user, type (Officer/SR or CR), note.
- **Bulk Import:** project, source, category, campaign, stage, assign user, Excel upload with sample template.
- **Send SMS:** template list (Eid, Project Update, Booking Confirmation, Payment Reminder, Birthday/Anniversary Wish, Visit Invitation), character/segment counter, recipient count.
- **Transfer:** transfer to user, "Shuffle (Lottery)" random redistribution, note.

### Configuration lookups (16)
Communication Status, Lead Category (Cold/Warm/Hot type), Campaign (with Form ID, implying Facebook Lead Ads form mapping), Profession, Lead Source, Offers, Area, Lead Stage, Teams, Project, Price Range, Requirement Type, Visit Places, Visit Status, Task Type, Internal Task.

## 5. Lead detail and follow-up workflow

Lead detail page: profile card with stage badge, New Followup / Attachment / Call / Send SMS actions, contact and about info, and a **Lead Stage Journey** timeline.

Tabs: Followup, Visits, Attachments, Requirements, SMS, Emails, Call Log.

### New Followup (main activity workspace)
Editable profile, WhatsApp/Call/Message/Attachment shortcuts, tabs for Upcoming/Pending, Requirements, Deal Negotiation, Property, Follow-up, Visits, Note. Stage selector, Move to Junk, Mark as Sold. Current activity (Followup vs Task/Visit), follow-up status, comment, property & pricing section, and **next activity scheduling** (Followup / Task-Visit / Stop, date, assignee, note).

### Communication statuses (~55, configurable)
Examples: Call Received, Call Not Received, Busy, Switched Off, Wrong Number, Interested, Not Interested, Visit Scheduled/Done, Booking Done, Token Money, Price Negotiation, Call Back Later, WhatsApp Sent, SMS Sent, Email Sent, Meeting Fixed.

**Key automation:** each communication status can be mapped to auto-change the lead stage. This is the single most valuable workflow idea to copy.

### Requirements, negotiation, property
- Requirements: price range, size, area, type (Used/Ready/Ongoing/Land Share/Land), description, history.
- Deal Negotiation: project, unit, activity type, client offer, counter offer, listed price, final price, status, round.
- Property: linked flats/land with size, bed, bath, facing, sale status.

## 6. Call Center, Task/Visit, internal tasks

- **Follow Up queue:** due/overdue follow-ups with lead, mobile, stage, last/next activity, assigned user; filters by date/project/user/status.
- **Call Assign History:** assignment/transfer audit trail.
- **Task/Visit list:** scheduled visits/tasks with type, place, date/time, assigned user, status.
- **Deal Negotiation Activity:** offers by round with an Approval column.
- **Visit Summary/Details reports:** per-user visited/scheduled/canceled; details include place, status, comment, and "View Location" (geo check-in implied).
- **Internal Task:** staff tasks with title, type, priority, status, progress %, due date, assigned to/by.

## 7. Property, booking, sale (CRM-adjacent)

- **Flat:** project, building, floor, flat no, size (sft), bed/bath, facing, price, sale status.
- **Share/Package:** land-share packages with share size and price.
- **Land:** Road / Block / Land submenus.
- **Booking:** customer, project/unit, booking date, total cost breakdown (unit price, utility, parking, registration-type charges), paid, due, status.
- **Sale Offer:** quotation linked to lead/customer and unit with offered price and status.

## 8. Reports (15) and KPI

Reports observed, generally with date/team/user filters and PDF/Excel buttons:
Call Report, Call Details Report, User Wise Report (including untouched leads), User Activity Report, Source Wise Lead Report, Sales Pipeline Funnel Report, Team Reports, Interested Flat/Land, Requirements, Sales Probability, Flat/Land Sale Report, Missed FollowUp/Visit Summary, Deal Negotiation Report, Call Log Report, Call Log Details Report.

KPI: per-employee monthly targets for call, visit, and sales, with target-vs-achieved reports.

Caution: the funnel report can show conversion above 100% because stages are not strictly sequential. Do not copy that logic.

## 9. Roles, permissions, integrations

- 14 roles, including Super Admin, Admin, CRM User, CRM Admin, Sales Executive, Accounts, HRM, Inventory, Project, Viewer types.
- Permission matrix per module group: **View All / View / Edit / Delete** — "View All vs View" implies own-records vs all-records scoping.
- Approval Layer setting plus approval column in deal negotiation.
- Integrations evidenced: Facebook Lead Ads, SMS gateway with templates and placeholders (collection, payment, welcome, due reminder, birthday, anniversary), email settings, WhatsApp deep links, mobile call-log sync, bulk push notifications.

Security note: SMS gateway credentials were displayed in plain text on the settings page to admins. In our build, secrets must be masked and stored server-side only.

## 10. UI/UX and tech clues

Collapsible sidebar, card dashboards, modal-heavy CRUD, right-side filter drawer, badge-heavy statuses, DataTables-style grids, light/dark theme, English UI with Bangladesh localization (+880, BDT, Dhaka areas, Eid/birthday templates). URL patterns and error page style suggest a Laravel/PHP monolith (inference, not confirmed). Some spelling/QA issues exist in labels.

## 11. What was not verified

Public site and login page (session was already active), Convert To Customer and Wish SMS forms, AI Assistant capability, geo check-in depth, approval workflow depth, mobile responsiveness, and the internals of Project/Inventory/Accounts/HRM/Requisition beyond menus, dashboards, and permissions.

## 12. Build plan for our CRM

### Phase 1 — Core CRM (MVP)
1. Auth + roles/permissions (View All / View / Edit / Delete, own-vs-all scope)
2. Configurable lead stages with sort order + sales probability
3. Configurable communication statuses with optional auto-stage-change
4. Lead CRUD with source/category/campaign/project/area/profession lookups
5. Lead list: search, rich filters, bulk assign/transfer/delete, Excel import with template, export
6. Lead detail: stage-journey timeline; tabs for follow-ups, visits, attachments, requirements, SMS, email, call log, notes
7. Follow-up logging with next-activity scheduling and due/overdue queues
8. Call assignment + transfer (including shuffle/round-robin) with history audit
9. Junk leads with restore; teams with leader/members
10. Dashboard: stage cards, today/missed/next to-dos, calendar, source/category/funnel charts
11. Reports: call summary/details, user-wise, source-wise, team-wise, funnel, missed follow-up
12. SMS templates + gateway settings with placeholders; birthday/anniversary wishes; new-lead notifications
13. Duplicate-lead detection on manual entry and import (improvement over the original)

### Phase 2 — Advanced
1. Facebook Lead Ads ingestion inbox with duplicate detection and conversion
2. Property inventory (flat/land/share) linked to leads; requirement matching; interested-unit tracking
3. Deal negotiation rounds with approval layer
4. Booking/sale-offer/billing linkage with cost breakdown and due tracking; proper Customer module after conversion
5. Visit geo check-in; mobile call-log sync
6. KPI targets vs achievement (call/visit/sales) — connect with SunsetMonthlyTracker scorecards
7. Internal tasks, WhatsApp integration, bulk push notifications, AI summaries
8. Multi-branch, audit logs

### Suggested data model (starting point)
users, roles, permissions, teams, team_members, leads, lead_stages, lead_stage_history, communication_statuses, lead_activities (follow-up/call/visit/note), lead_requirements, campaigns, lead_sources, lead_categories, areas, professions, projects, properties (flat/land/share), lead_property_interests, deal_negotiations, bookings, sale_offers, customers, sms_templates, sms_logs, email_logs, call_logs, attachments, notifications, kpi_targets, audit_logs.

### Improvements over the original
Sequential funnel logic, masked secrets, duplicate detection, consistent naming, clear dashboard filter scope, mobile-first UI (most Sunset users are on mobile), and a real Customer module after conversion.

## 13. Next decision needed

Choose the starting scope:
- **A. CRM core only** (Phase 1 above) — fastest, recommended
- **B. CRM + Property/Booking** (Phase 1 + inventory/booking parts of Phase 2)
- **C. Full ERP clone** (CRM + Project + Inventory + Accounts + HRM) — largest, not recommended as a first step
