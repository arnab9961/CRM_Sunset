# Step 2 brief — CRM module (verbatim from Arnab, 12 Dec 2026)

Build Step 2: the CRM module on top of the existing Sunset ERP foundation
(Next.js frontend + FastAPI backend + SQLite local / PostgreSQL production).
Reuse the existing auth, permission groups, approval engine, document numbering,
audit logging, notifications, attachments, import-job history, and the static-color
design system (Deep Navy #12355B, Sunset Orange #F97316, background #F6F7F9,
plain-English text, mobile-first). Do not rebuild or break Step 1.

Also read docs/sunset-somikoron-crm-rnd-report-2026-12-11.md (CRM R&D detail).

FIXED DECISIONS (do not change):
- Single company. No company_id. Monthly Tracker is separate; do not integrate it.
- SMS and Facebook credentials are NOT available yet. Build both integration-ready: screens, templates, queues, webhook endpoint, and settings must exist, but sending and live Facebook sync stay disabled with a clear "Not connected yet" state. Never fake a sent SMS or a received Facebook lead.
- Property inventory (flat/land/share) comes in a later phase. For now store interested project, property type, size, area, price range, and pricing notes on the lead/requirement. Interested Flat/Land and Flat/Land Sale reports use this data plus booking/sold stage information available now; label their limits in the UI.
- Backend enforces all data visibility. Hiding buttons in the frontend is not security.

BUILD ORDER: A config/masters/roles; B leads+detail+follow-up automation; C visits, negotiation, junk, customer; D import/export, SMS queue (disabled), FB inbox (disabled); E 15 reports + dashboard; F tests, build/lint, verification, report.

## PART A — CRM CONFIGURATION & MASTER SETTINGS
CRUD screens + APIs (name, description where useful, status active/inactive, sort order where useful, audit logged):
Communication Status (optional mapped Lead Stage for auto stage change); Lead Category (seed Hot, Warm, Cold); Profession; Lead Source (seed Facebook, Lead Fair, Personal, Walk-in, Phone Call, Website, Referral); Area; Lead Stage (sort order + probability % + status); Teams (name, leader, members; a user in one team at a time); Visit Places (seed Office, Project Site, Client Home, Client Office); Task Type. Also: Campaign (source, name, Facebook Form ID), Interested Project (name list), Price Range, Requirement Type, Visit Status (Scheduled, Visited, Cancelled, Missed), Offers.

17 stages in order with probability: New Assignment 5, New Lead 10, Not Interested 0, Not Received 5, Cancel 0, Hold 10, EMI 60, Booking 80, Token 70, High Potential 75, Potential 50, Follow Up 30, EXCHANGE 40, Sold 100, Interested 40, Token Lead 65, Registration & Handover 100.

Communication statuses: Call Received, Call Not Received, Busy, Switched Off, Wrong Number, Interested, Not Interested, Call Back Later, Visit Scheduled, Visit Done, Meeting Fixed, Price Negotiation, Token Money, Booking Done, WhatsApp Sent, SMS Sent, Email Sent, Number Collected, Decision Pending, Will Visit Later. Default mapping: Interested->Interested, Not Interested->Not Interested, Visit Scheduled->Follow Up, Token Money->Token, Booking Done->Booking. Editable.

ROLES: Super Admin, Admin, CRM Admin, CRM User, Sales Executive, Team Leader, Customer Representative. Matrix View All / View Own / Edit / Delete per module group, enforced in FastAPI on every endpoint.
Visibility: Sales Executive / CRM User own assigned leads; Team Leader own + team members' leads; Customer Representative leads where assigned CR + own assigned; CRM Admin/Admin/Super Admin all. Team scope in backend query; tests proving a Sales Executive cannot read another executive's lead by ID (403/404).

## PART B — LEAD MANAGEMENT
Lead fields: lead code (document numbering, prefix L), date, name, mobile (BD 11-digit validation, duplicate warning), secondary phone, email, address, organization, designation, profession, birth date, anniversary date, source, campaign, category, area, interested project, assigned SR, assigned CR, team (from assignee), stage, status (active/junk/converted), created by, last activity, next activity date/time and type.
Lead list: create/edit/soft delete with validation + audit; assign; transfer; bulk assign/transfer/shuffle (random redistribution among selected users, preview count before confirm). Search name/mobile/address; filters: date range, category, team, project, area, source, SR, CR, profession, creator, campaign, occasion (birthday/anniversary), lead type (converted/non-converted/new/sold/without stage), stage, status. Server-side pagination, sorting, page sizes 10/25/50/100. Bulk bar: Assign, Transfer, Shuffle, Send SMS, Wish SMS, Convert to Customer, Move to Junk, Delete, Export Excel. Assignment/transfer history per lead + global Transfer History screen (from, to, lead, date, note, type assign/transfer/shuffle/import/facebook).
Lead detail: header (initials avatar, name, stage badge, mobile, SR/CR, quick actions New Follow-up, Call link, WhatsApp link, Send SMS, Attachment, Mark as Sold, Move to Junk, Convert to Customer). Stage Journey timeline (date/time, from, to, by, reason manual/automation/import/conversion). Tabs: Follow-up history, Visits, Attachments, Requirements, SMS history, Email history, Call Log, Notes, Deal Negotiation, Assignment History. Requirements: price range, size, area, property type (Used/Ready/Ongoing/Land Share/Land), description, with history. Property & pricing in follow-up: interested project, property type, unit description, listed price, offered price, notes.
Follow-up workspace: communication status (req), comment (req), sales possibility %, current activity type (follow-up/task/visit), property & pricing, Next Activity Follow-up/Task-Visit/Stop, next date+time, assignee, note. Saving: adds history, updates last activity, schedules next, auto stage change if mapped (journey reason automation). Message e.g. "Follow-up saved. Lead stage changed to Token automatically."
Follow-up queue: due today, overdue, upcoming, completed; filters date/user/team/project/stage/status. Untouched leads identifiable.

## PART C
Visits: schedule (lead, place, date, time, employee, note); status Scheduled/Visited/Cancelled/Missed; complete with outcome + next activity; list + calendar grouping by day; missed highlighted; employee-wise summary.
Deal negotiation: per lead project/property description, client offer, counter offer, listed price, final price, round number auto per lead, status, created by. Approval via existing approval engine (deal_negotiation workflow). History list screen.
Junk: move with reason; Junk list with restore; excluded from normal lists/reports unless filtered.
Convert to Customer: customer record (name, mobile, email, address, profession, source lead, converted date/by), lead converted, history linked, duplicate customer mobile warning. Customer list + detail.
Mark as Sold: permission; sold date + final amount.

## PART D
Excel import: template download (exact columns + example row); upload with defaults source/category/campaign/stage/assign user; rows need name + valid mobile; duplicate mobile (in file or existing) as error or skipped per option; unknown lookups reported; import job history total/success/error + downloadable error list; journey + assignment history marked import.
CSV fair import: filename carries executive code e.g. 20260001_lead-fair.csv; parse code before first underscore; assign all to that executive; code must exist + be active else stop with error naming the code; preview (file name, executive name, row count, duplicate count); default source Lead Fair unless source column; same validation/history.
Export: lead list Excel respecting filters + visibility scope; audit logged.
SMS/Wish SMS: template picker, editor with char/segment counter, recipient count from selected/filtered leads, birthday/anniversary selection; confirming creates message logs status "disabled" + message "SMS gateway is not connected yet. Messages are saved in the queue and will not be sent." SMS tab reads logs.
Facebook: POST /api/v1/crm/facebook/webhook with verify-token from encrypted settings; absent creds -> clear not-configured response + log attempt; no silent fake leads. Campaign mapping by Form ID. Staging inbox (name, mobile, email, project, campaign/form, remarks, received, duplicate flag, converted). Review: convert (assign choice), transfer, delete; source/campaign retained. Performance auto-assign (default OFF): score over 30 days of conversion rate, follow-up completion, open-lead load (lower better); weights + eligible users editable; recorded in assignment history with reason; no eligible -> unassigned + notify CRM Admins.

## PART E — Dashboard + 15 reports
Dashboard: date filter; stage cards; Total/Junk/Sold; To-Do tabs Today Follow-up/Call/Visit with Missed and Next counts; calendar per-day counts; charts Lead Source, Lead Category, Sales Funnel, Top Performers; scope + date range stated.
Reports (each: date filter, user/team/source/stage filters, search, sort, server pagination, Excel + PDF export, DB-side aggregation):
1 Call Report (user x comm-status matrix + totals) 2 Call Details 3 User Wise (leads, calls, visits, untouched, grand total) 4 User Activity 5 Source Wise (source x stage/status, conversion %) 6 Funnel (sequential %, never >100%, explicit order, skipped stages honest) 7 Team 8 Interested Flat/Land 9 Requirements 10 Sales Probability (weighted, expected value) 11 Flat/Land Sale 12 Missed Follow-up/Visit (days overdue) 13 Deal Negotiation 14 Call Log 15 Call Log Details. Call log table designed for later mobile sync.

## PART F
Alembic migration portable SQLite/PostgreSQL. Seed masters, stages, statuses+mappings, roles; DEMO leads only in separate demo seed command. APIs /api/v1/crm/... Every mutation audit logged; every list/detail scoped. Frontend screens: dashboard, config, lead list, lead detail tabs, follow-up workspace, follow-up queue, visits, junk, customers, transfer history, FB inbox, import (Excel + CSV fair), SMS, 15 reports. Mobile-first.
Tests (pytest SQLite): scope own/team/CR/all + ID guessing; auto stage change; journey; bulk assign/transfer/shuffle counts; junk/restore; convert; Excel import success+errors; CSV fair assigns by filename + rejects unknown; duplicate mobile; FB inbox duplicate + conversion (test payload); auto-assign picks eligible + reason; report totals match seed; funnel never >100%.
Run build/lint/tests; verify: SE sees own only; TL sees team; mapped status changes stage; CSV executive assignment; 390px lead list/detail usable.

FINAL REPORT: 1 what built 2 tables+migration 3 seed 4 how to test 5 build/lint/test results 6 disabled items + enable later 7 assumptions 8 next step.
