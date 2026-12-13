"use client";

import { CalendarClock, Clock, MessageCircle, Phone, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { toOptions, useAssignableUsers, useCrmLookups, userOptions } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { DateInput } from "@/components/ui/DateInput";
import { FilterDrawer } from "@/components/ui/FilterDrawer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatNumber, formatUtcDateTime, titleCase, whatsappLink } from "@/lib/format";
import type { CrmCompletedItem, CrmLead, CrmQueueCounts, Page } from "@/lib/types";

type Bucket = keyof CrmQueueCounts;
type QueueRow = (CrmLead & { is_untouched?: boolean }) | CrmCompletedItem;
type QueueResponse = Page<QueueRow> & { counts: CrmQueueCounts; as_of: string };

const bucketMeta: { key: Bucket; label: string; helper: string }[] = [
  { key: "due_today", label: "Due today", helper: "Scheduled from now until midnight tonight." },
  { key: "overdue", label: "Overdue", helper: "The planned time has passed and nothing was recorded. Work these first." },
  { key: "upcoming", label: "Upcoming", helper: "Scheduled for tomorrow or later." },
  { key: "completed", label: "Completed", helper: "Follow-ups that were saved. Uses today unless you pick dates." },
  { key: "untouched", label: "Untouched", helper: "Assigned leads where nobody has recorded anything since they were assigned." },
];

const emptyFilters = {
  user_id: "",
  team_id: "",
  project_id: "",
  stage_id: "",
  status_id: "",
  activity_type: "",
  date_from: "",
  date_to: "",
};

function isCompleted(row: QueueRow): row is CrmCompletedItem {
  return "done_at" in row;
}

export default function FollowUpsPage() {
  return (
    <PermissionGate group="crm">
      <FollowUpQueue />
    </PermissionGate>
  );
}

function FollowUpQueue() {
  const { can } = useAuth();
  const { lookups } = useCrmLookups();
  const { users } = useAssignableUsers();

  const [bucket, setBucket] = useState<Bucket>("due_today");
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [counts, setCounts] = useState<CrmQueueCounts>({ due_today: 0, overdue: 0, upcoming: 0, completed: 0, untouched: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(emptyFilters);

  // Links from the dashboard open a specific tab, for example /crm/follow-ups?bucket=overdue.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("bucket");
    if (wanted && ["due_today", "overdue", "upcoming", "completed", "untouched"].includes(wanted)) {
      setBucket(wanted as Bucket);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query: Record<string, string | number> = { bucket, page, page_size: pageSize };
      for (const [key, value] of Object.entries(filters)) if (value) query[key] = value;
      if (search.trim()) query.search = search.trim();
      const data = await api.get<QueueResponse>("/crm/follow-ups/queue", query);
      setRows(data.items);
      setTotal(data.total);
      setCounts(data.counts);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The follow-up queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [bucket, page, pageSize, filters, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  const teams = useMemo(
    () =>
      Array.from(
        new Map(users.filter((u) => u.team_id && u.team_name).map((u) => [u.team_id as string, u.team_name as string])).entries(),
      ).map(([id, name]) => ({ id, name })),
    [users],
  );
  const activeFilters = Object.values(filters).filter(Boolean).length;
  const canEdit = can("crm", "edit");

  const leadColumns: DataColumn<CrmLead & { is_untouched?: boolean }>[] = [
    {
      key: "name",
      header: "Lead",
      render: (row) => (
        <div>
          <Link href={`/crm/leads/${row.id}`} className="font-semibold text-primary hover:text-accent">
            {row.name}
          </Link>
          <p className="text-xs text-muted">
            {row.lead_code} · {row.mobile}
          </p>
          {row.is_untouched && bucket !== "untouched" && <StatusBadge tone="warning">Untouched</StatusBadge>}
        </div>
      ),
    },
    { key: "stage_name", header: "Stage", render: (row) => <StatusBadge tone="accent">{row.stage_name ?? "No stage"}</StatusBadge> },
    {
      key: "next_activity_at",
      header: "Planned for",
      render: (row) => (
        <div>
          <p className={`text-sm ${bucket === "overdue" ? "font-semibold text-danger" : "text-ink"}`}>
            {row.next_activity_at ? formatDateTime(row.next_activity_at) : "Nothing planned yet"}
          </p>
          {row.next_activity_at && <p className="text-xs text-muted">{titleCase(row.next_activity_type ?? "follow_up")}</p>}
        </div>
      ),
    },
    { key: "sr", header: "Owner", render: (row) => <span className="text-sm">{row.assigned_sr_name ?? "Unassigned"}</span> },
    { key: "note", header: "Reminder", render: (row) => <span className="text-sm text-muted">{row.next_activity_note ?? "—"}</span> },
    {
      key: "actions",
      header: "",
      render: (row) => <LeadActions mobile={row.mobile} id={row.id} canEdit={canEdit} />,
    },
  ];

  const completedColumns: DataColumn<CrmCompletedItem>[] = [
    {
      key: "name",
      header: "Lead",
      render: (row) => (
        <div>
          <Link href={`/crm/leads/${row.lead_id}`} className="font-semibold text-primary hover:text-accent">
            {row.name}
          </Link>
          <p className="text-xs text-muted">
            {row.lead_code} · {row.mobile}
          </p>
        </div>
      ),
    },
    { key: "status", header: "Status", render: (row) => <StatusBadge tone="info">{row.communication_status_name ?? "Follow-up"}</StatusBadge> },
    { key: "comment", header: "Comment", render: (row) => <span className="line-clamp-2 text-sm text-ink">{row.comment}</span> },
    { key: "by", header: "Done by", render: (row) => <span className="text-sm">{row.done_by_name ?? "—"}</span> },
    { key: "at", header: "Saved", render: (row) => <span className="whitespace-nowrap text-sm">{formatUtcDateTime(row.done_at)}</span> },
    {
      key: "next",
      header: "Next",
      render: (row) => (
        <span className="text-sm text-muted">
          {row.next_activity_at ? `${titleCase(row.next_activity_type)} · ${formatDateTime(row.next_activity_at)}` : "Stopped"}
        </span>
      ),
    },
  ];

  const completedMode = bucket === "completed";
  const summaryCards = [
    { label: "Due today", value: counts.due_today, tone: "info", icon: CalendarClock },
    { label: "Overdue", value: counts.overdue, tone: "danger", icon: Clock },
    { label: "Upcoming", value: counts.upcoming, tone: "accent", icon: CalendarClock },
    { label: "Untouched", value: counts.untouched, tone: "warning", icon: Users },
  ];

  return (
    <>
      <PageHeader
        title="Follow-up queue"
        description="Work today's calls and visits first. Times are in company local time."
        actions={
          <Button variant="secondary" onClick={() => void load()} leftIcon={<Clock className="h-4 w-4" aria-hidden="true" />}>
            Refresh queue
          </Button>
        }
      />

      <section aria-label="Queue summary" className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map((item) => (
          <Card key={item.label}>
            <CardBody className="flex items-center gap-3 !p-3">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  item.tone === "danger"
                    ? "bg-danger-soft text-danger"
                    : item.tone === "warning"
                      ? "bg-warning-soft text-warning"
                      : item.tone === "accent"
                        ? "bg-accent-soft text-accent"
                        : "bg-info-soft text-info"
                }`}
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm text-muted">{item.label}</p>
                <p className="text-xl font-bold text-ink">{formatNumber(item.value)}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </section>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Tabs
          className="max-w-full"
          items={bucketMeta.map((item) => ({ key: item.key, label: item.label, count: counts[item.key] }))}
          value={bucket}
          onChange={(key) => {
            setBucket(key as Bucket);
            setPage(1);
          }}
        />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setDraft(filters);
            setFilterOpen(true);
          }}
        >
          Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
        </Button>
      </div>
      <p className="mb-3 text-sm text-muted">{bucketMeta.find((item) => item.key === bucket)?.helper}</p>

      <div className="hidden md:block">
        {completedMode ? (
          <DataTable
            data={rows.filter(isCompleted)}
            columns={completedColumns}
            rowKey={(row) => row.id}
            loading={loading}
            error={error}
            onRetry={() => void load()}
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            search={search}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder="Search name, mobile or code"
            emptyTitle="Nothing completed in this period"
            emptyMessage="Saved follow-ups appear here. Pick a date range in Filters to look further back."
            minWidthClass="min-w-[860px]"
          />
        ) : (
          <DataTable
            data={rows.filter((row): row is CrmLead & { is_untouched?: boolean } => !isCompleted(row))}
            columns={leadColumns}
            rowKey={(row) => row.id}
            loading={loading}
            error={error}
            onRetry={() => void load()}
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            search={search}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder="Search name, mobile or code"
            emptyTitle="Queue is clear"
            emptyMessage={bucket === "overdue" ? "No overdue follow-ups. Great work." : "Nothing in this list right now."}
            minWidthClass="min-w-[860px]"
          />
        )}
      </div>

      <div className="md:hidden">
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search name, mobile or code"
          aria-label="Search the queue"
          className="mb-3 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        {error ? (
          <p className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="skeleton h-24 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
            {completedMode ? "Nothing completed in this period." : "Queue is clear. Nothing in this list right now."}
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((row) =>
              isCompleted(row) ? (
                <li key={row.id} className="rounded-xl border border-border bg-surface p-3 shadow-card">
                  <Link href={`/crm/leads/${row.lead_id}`} className="font-semibold text-primary">
                    {row.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {row.lead_code} · {row.mobile}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StatusBadge tone="info">{row.communication_status_name ?? "Follow-up"}</StatusBadge>
                    <span className="text-xs text-muted">{formatUtcDateTime(row.done_at)}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-sm text-ink">{row.comment}</p>
                </li>
              ) : (
                <li key={row.id} className="rounded-xl border border-border bg-surface p-3 shadow-card">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/crm/leads/${row.id}`} className="block break-words font-semibold text-primary">
                        {row.name}
                      </Link>
                      <p className="text-xs text-muted">
                        {row.lead_code} · {row.stage_name ?? "No stage"}
                      </p>
                    </div>
                    {row.is_untouched && bucket !== "untouched" && <StatusBadge tone="warning">Untouched</StatusBadge>}
                  </div>
                  <p className={`mt-1.5 text-sm ${bucket === "overdue" ? "font-semibold text-danger" : "text-ink"}`}>
                    {row.next_activity_at ? `${titleCase(row.next_activity_type ?? "follow_up")} · ${formatDateTime(row.next_activity_at)}` : "Nothing planned yet"}
                  </p>
                  {row.next_activity_note && <p className="text-xs text-muted">{row.next_activity_note}</p>}
                  <div className="mt-2 border-t border-border pt-2">
                    <LeadActions mobile={row.mobile} id={row.id} canEdit={canEdit} wide />
                  </div>
                </li>
              ),
            )}
          </ul>
        )}
        <div className="mt-3 flex items-center justify-between text-sm text-muted">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {Math.max(1, Math.ceil(total / pageSize))}
          </span>
          <Button variant="secondary" size="sm" disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={() => {
          setFilters(draft);
          setPage(1);
        }}
        onReset={() => {
          setDraft(emptyFilters);
          setFilters(emptyFilters);
          setPage(1);
          setFilterOpen(false);
        }}
        activeCount={Object.values(draft).filter(Boolean).length}
      >
        <div className="space-y-3">
          <Select label="Person" value={draft.user_id} onChange={(event) => setDraft({ ...draft, user_id: event.target.value })} options={userOptions(users, "Anyone")} helper="Owner of the lead or the person the next activity is assigned to. For Completed: who saved it." />
          <Select label="Team" value={draft.team_id} onChange={(event) => setDraft({ ...draft, team_id: event.target.value })} options={[{ value: "", label: "Any team" }, ...teams.map((team) => ({ value: team.id, label: team.name }))]} />
          <Select label="Interested project" value={draft.project_id} onChange={(event) => setDraft({ ...draft, project_id: event.target.value })} options={toOptions(lookups.projects, "Any project")} />
          <Select label="Lead stage" value={draft.stage_id} onChange={(event) => setDraft({ ...draft, stage_id: event.target.value })} options={toOptions(lookups["lead-stages"], "Any stage")} />
          <Select label="Last communication status" value={draft.status_id} onChange={(event) => setDraft({ ...draft, status_id: event.target.value })} options={toOptions(lookups["communication-statuses"], "Any status")} />
          <Select
            label="Activity type"
            value={draft.activity_type}
            onChange={(event) => setDraft({ ...draft, activity_type: event.target.value })}
            options={[
              { value: "", label: "Any type" },
              { value: "follow_up", label: "Follow-up" },
              { value: "call", label: "Phone call" },
              { value: "task", label: "Task" },
              { value: "visit", label: "Visit" },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <DateInput label="From date" value={draft.date_from} onChange={(event) => setDraft({ ...draft, date_from: event.target.value })} />
            <DateInput label="To date" value={draft.date_to} onChange={(event) => setDraft({ ...draft, date_to: event.target.value })} />
          </div>
          <p className="text-xs text-muted">Dates narrow the planned time, or the saved time on the Completed tab.</p>
        </div>
      </FilterDrawer>
    </>
  );
}

function LeadActions({ id, mobile, canEdit, wide = false }: { id: string; mobile: string; canEdit: boolean; wide?: boolean }) {
  const whatsapp = whatsappLink(mobile);
  const base = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold";
  return (
    <div className={`flex gap-2 ${wide ? "" : "justify-end"}`}>
      <a href={`tel:${mobile}`} className={`${base} ${wide ? "flex-1" : ""} bg-accent-soft text-accent`}>
        <Phone className="h-4 w-4" aria-hidden="true" /> Call
      </a>
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${base} bg-success-soft text-success`} aria-label="WhatsApp">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
      {canEdit && (
        <Link href={`/crm/leads/${id}/follow-up`} className={`${base} ${wide ? "flex-1" : ""} bg-primary text-white`}>
          Follow up
        </Link>
      )}
    </div>
  );
}
