"use client";

import { AlertTriangle, Filter } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { SMS_DISABLED_MESSAGE, SmsComposer } from "@/components/crm/SmsComposer";
import { toOptions, useCrmLookups } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { DateInput } from "@/components/ui/DateInput";
import { FilterDrawer } from "@/components/ui/FilterDrawer";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { formatUtcDateTime, truncate } from "@/lib/format";
import type { Page } from "@/lib/types";

interface SmsLogRow {
  id: string;
  lead_id: string | null;
  lead_name: string | null;
  lead_code: string | null;
  recipient: string;
  body: string;
  status: string;
  segments: number;
  template_name: string | null;
  created_by_name: string | null;
  created_at: string;
}

const STATUS_LABELS: Record<string, string> = {
  disabled: "Not connected yet",
  queued: "Queued",
  sent: "Sent",
  failed: "Failed",
};
const STATUS_TONES: Record<string, StatusTone> = { disabled: "warning", queued: "info", sent: "success", failed: "danger" };

type Audience = { search: string; category_id: string; source_id: string; stage_id: string; project_id: string };
const emptyAudience: Audience = { search: "", category_id: "", source_id: "", stage_id: "", project_id: "" };

type LogFilters = { status: string; date_from: string; date_to: string };
const emptyLogFilters: LogFilters = { status: "", date_from: "", date_to: "" };

export default function SmsPage() {
  return (
    <PermissionGate group="crm">
      <SmsWorkspace />
    </PermissionGate>
  );
}

function SmsWorkspace() {
  const toast = useToast();
  const { can } = useAuth();
  const canSend = can("crm", "edit");
  const { lookups } = useCrmLookups();
  const [audience, setAudience] = useState<Audience>(emptyAudience);
  const [logKey, setLogKey] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);

  const filters: Record<string, string> = {};
  for (const [key, value] of Object.entries(audience)) if (value.trim()) filters[key] = value.trim();

  return (
    <>
      <PageHeader
        title="SMS queue"
        description="Prepare messages for the leads you can see. The SMS gateway is not connected yet, so messages wait in the queue and are never sent."
        breadcrumb={[{ label: "CRM", href: "/crm" }, { label: "SMS queue" }]}
        badge={<StatusBadge tone="warning">Not connected yet</StatusBadge>}
      />

      {canSend && (
        <div className="mb-6 grid gap-5 lg:grid-cols-[1fr_1.3fr]">
          <Card>
            <CardHeader
              title="1. Who should get it?"
              description="Narrow the audience here, or tick leads on the Leads screen and use Send SMS or Wish SMS there."
            />
            <CardBody className="space-y-3">
              <Input
                label="Search"
                value={audience.search}
                onChange={(event) => setAudience({ ...audience, search: event.target.value })}
                placeholder="Name, mobile or address"
              />
              <Select label="Category" value={audience.category_id} onChange={(event) => setAudience({ ...audience, category_id: event.target.value })} options={toOptions(lookups["lead-categories"], "Any category")} />
              <Select label="Source" value={audience.source_id} onChange={(event) => setAudience({ ...audience, source_id: event.target.value })} options={toOptions(lookups["lead-sources"], "Any source")} />
              <Select label="Stage" value={audience.stage_id} onChange={(event) => setAudience({ ...audience, stage_id: event.target.value })} options={toOptions(lookups["lead-stages"], "Any stage")} />
              <Select label="Interested project" value={audience.project_id} onChange={(event) => setAudience({ ...audience, project_id: event.target.value })} options={toOptions(lookups["projects"], "Any project")} />
              <p className="text-sm text-muted">
                With no filters, the audience is every active lead you are allowed to see. The count in step 2 shows exactly how many people will be in the queue.{" "}
                <Link href="/crm/leads" className="font-semibold text-accent hover:underline">
                  Open the Leads screen
                </Link>
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="2. Write the message" description="Pick a template, edit it, and check the count before saving." />
            <CardBody className="space-y-3">
              {saved && (
                <p className="flex items-start gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success" role="status">
                  {saved}
                </p>
              )}
              <SmsComposer
                target={{ filters }}
                confirmFirst
                onQueued={(message) => {
                  setSaved(message);
                  toast.info("Saved to the SMS queue.", SMS_DISABLED_MESSAGE);
                  setLogKey((value) => value + 1);
                }}
                onError={(message) => toast.error(message)}
              />
            </CardBody>
          </Card>
        </div>
      )}

      <h2 className="mb-3 text-base font-semibold text-ink">Queue log</h2>
      <QueueLog reloadKey={logKey} />
    </>
  );
}

function QueueLog({ reloadKey }: { reloadKey: number }) {
  const [rows, setRows] = useState<SmsLogRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState<LogFilters>(emptyLogFilters);
  const [draft, setDraft] = useState<LogFilters>(emptyLogFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query: Record<string, string | number> = { page, page_size: pageSize };
      for (const [key, value] of Object.entries(applied)) if (value) query[key] = value;
      if (search.trim()) query.search = search.trim();
      const data = await api.get<Page<SmsLogRow>>("/crm/sms/logs", query);
      setRows(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The SMS queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [applied, page, pageSize, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load, reloadKey]);

  const activeCount = Object.values(applied).filter(Boolean).length;

  const columns: DataColumn<SmsLogRow>[] = [
    { key: "created_at", header: "Saved", render: (row) => <span className="whitespace-nowrap text-sm">{formatUtcDateTime(row.created_at)}</span> },
    {
      key: "lead",
      header: "Lead",
      render: (row) =>
        row.lead_id ? (
          <Link href={`/crm/leads/${row.lead_id}`} className="font-semibold text-primary hover:text-accent">
            {row.lead_name ?? "Lead"}
            <span className="block text-xs font-normal text-muted">{row.lead_code}</span>
          </Link>
        ) : (
          "-"
        ),
    },
    { key: "recipient", header: "Mobile", render: (row) => <span className="text-sm">{row.recipient}</span> },
    {
      key: "body",
      header: "Message",
      render: (row) => (
        <div className="max-w-md">
          <p className="whitespace-pre-wrap text-sm text-ink">{truncate(row.body, 140)}</p>
          <p className="text-xs text-muted">
            {row.segments} part(s){row.template_name ? ` · ${row.template_name}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge tone={STATUS_TONES[row.status] ?? "neutral"}>{STATUS_LABELS[row.status] ?? row.status}</StatusBadge>,
    },
    { key: "by", header: "Saved by", render: (row) => <span className="text-sm">{row.created_by_name ?? "-"}</span> },
  ];

  return (
    <>
      <p className="mb-3 flex items-start gap-2 text-sm text-muted">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        Every message here has the status &quot;Not connected yet&quot;. None has been sent.
      </p>
      <DataTable
        data={rows}
        columns={columns}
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
        searchPlaceholder="Search name, mobile or message"
        toolbarExtra={
          <Button
            variant="secondary"
            leftIcon={<Filter className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setDraft(applied);
              setFilterOpen(true);
            }}
          >
            Filters{activeCount > 0 ? ` (${activeCount})` : ""}
          </Button>
        }
        emptyTitle="The SMS queue is empty"
        emptyMessage="Messages you save will be listed here. Nothing is sent until an SMS gateway is connected."
        minWidthClass="min-w-[820px]"
      />
      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        onApply={() => {
          setApplied(draft);
          setPage(1);
        }}
        onReset={() => {
          setDraft(emptyLogFilters);
          setApplied(emptyLogFilters);
          setPage(1);
          setFilterOpen(false);
        }}
        activeCount={Object.values(draft).filter(Boolean).length}
      >
        <div className="space-y-3">
          <Select
            label="Status"
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value })}
            options={[
              { value: "", label: "All statuses" },
              { value: "disabled", label: "Not connected yet" },
              { value: "sent", label: "Sent" },
              { value: "failed", label: "Failed" },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <DateInput label="From date" value={draft.date_from} onChange={(event) => setDraft({ ...draft, date_from: event.target.value })} />
            <DateInput label="To date" value={draft.date_to} onChange={(event) => setDraft({ ...draft, date_to: event.target.value })} />
          </div>
        </div>
      </FilterDrawer>
    </>
  );
}
