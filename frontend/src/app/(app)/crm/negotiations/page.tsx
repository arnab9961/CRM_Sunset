"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { toOptions, useAssignableUsers, useCrmLookups, userOptions } from "@/components/crm/useCrmData";
import { Card, CardBody } from "@/components/ui/Card";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { DateInput } from "@/components/ui/DateInput";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { formatMoney, formatUtcDateTime } from "@/lib/format";
import type { CrmNegotiation, Page } from "@/lib/types";

type Filters = { status: string; project_id: string; user_id: string; date_from: string; date_to: string };

const emptyFilters: Filters = { status: "", project_id: "", user_id: "", date_from: "", date_to: "" };

const STATUS_OPTIONS = [
  { value: "", label: "Any status" },
  { value: "pending", label: "Waiting for approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

function negotiationTone(status: string) {
  return status === "approved" ? ("success" as const) : status === "rejected" ? ("danger" as const) : ("warning" as const);
}

function negotiationLabel(status: string) {
  return status === "pending" ? "Waiting for approval" : status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : status;
}

function discount(item: CrmNegotiation): string {
  const price = item.final_price ?? item.counter_offer ?? item.client_offer;
  if (!item.listed_price || price === null || price === undefined) return "—";
  const pct = ((item.listed_price - price) / item.listed_price) * 100;
  return `${pct.toFixed(1)}%`;
}

export default function NegotiationsPage() {
  return (
    <PermissionGate group="crm">
      <NegotiationsWorkspace />
    </PermissionGate>
  );
}

function NegotiationsWorkspace() {
  const { can } = useAuth();
  const { lookups } = useCrmLookups();
  const { users } = useAssignableUsers();
  const [rows, setRows] = useState<CrmNegotiation[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Page<CrmNegotiation>>("/crm/negotiations", {
        page,
        page_size: pageSize,
        search: search || undefined,
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => Boolean(value))),
      });
      setRows(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Negotiations could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  function change(patch: Partial<Filters>) {
    setFilters({ ...filters, ...patch });
    setPage(1);
  }

  const columns: DataColumn<CrmNegotiation>[] = [
    {
      key: "lead_name",
      header: "Lead",
      render: (row) => (
        <Link href={`/crm/leads/${row.lead_id}`} className="text-sm font-semibold text-primary hover:text-accent">
          {row.lead_name ?? "Lead"}
          <span className="block text-xs font-normal text-muted">{row.lead_code}</span>
        </Link>
      ),
    },
    {
      key: "round_number",
      header: "Round",
      render: (row) => <span className="text-sm font-semibold text-ink">#{row.round_number}</span>,
    },
    {
      key: "project_name",
      header: "Project / property",
      render: (row) => (
        <div>
          <p className="text-sm text-ink">{row.project_name ?? "No project"}</p>
          <p className="text-xs text-muted">{row.property_description ?? ""}</p>
        </div>
      ),
    },
    { key: "listed_price", header: "Listed", render: (row) => <span className="text-sm text-ink">{formatMoney(row.listed_price)}</span> },
    { key: "client_offer", header: "Client offer", render: (row) => <span className="text-sm text-ink">{formatMoney(row.client_offer)}</span> },
    { key: "counter_offer", header: "Counter offer", render: (row) => <span className="text-sm text-ink">{formatMoney(row.counter_offer)}</span> },
    { key: "final_price", header: "Final price", render: (row) => <span className="text-sm font-semibold text-ink">{formatMoney(row.final_price)}</span> },
    { key: "discount", header: "Discount", render: (row) => <span className="text-sm text-muted">{discount(row)}</span> },
    {
      key: "status",
      header: "Approval",
      render: (row) => (
        <div>
          <StatusBadge tone={negotiationTone(row.status)}>{negotiationLabel(row.status)}</StatusBadge>
          {row.status === "pending" && row.approval_layer ? (
            <p className="mt-1 text-xs text-muted">Step {row.approval_layer} of {row.approval_total_layers}</p>
          ) : row.decided_at ? (
            <p className="mt-1 text-xs text-muted">{formatUtcDateTime(row.decided_at)}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (row) => (
        <div>
          <p className="text-sm text-ink">{formatUtcDateTime(row.created_at)}</p>
          <p className="text-xs text-muted">{row.created_by_name ?? "—"}</p>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Deal negotiations"
        description="Every price negotiation round across the leads you can see. Each round goes through the Deal Negotiation approval steps."
        actions={
          can("approvals", "view") ? (
            <Link href="/settings/approvals" className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-primary hover:bg-background">
              Approval steps
            </Link>
          ) : undefined
        }
      />

      <Card className="mb-4">
        <CardBody className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select label="Approval status" value={filters.status} onChange={(event) => change({ status: event.target.value })} options={STATUS_OPTIONS} />
          <Select label="Project" value={filters.project_id} onChange={(event) => change({ project_id: event.target.value })} options={toOptions(lookups["projects"], "Any project")} />
          <Select label="Created by" value={filters.user_id} onChange={(event) => change({ user_id: event.target.value })} options={userOptions(users, "Anyone")} />
          <DateInput label="From" value={filters.date_from} onChange={(event) => change({ date_from: event.target.value })} />
          <DateInput label="To" value={filters.date_to} onChange={(event) => change({ date_to: event.target.value })} />
        </CardBody>
      </Card>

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
        searchPlaceholder="Search lead name, code or mobile…"
        emptyTitle="No negotiations yet"
        emptyMessage="Open a lead, go to the Negotiation tab and add a round to start."
        minWidthClass="min-w-[1080px]"
      />
    </>
  );
}
