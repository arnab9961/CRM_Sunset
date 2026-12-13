"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { Card, CardBody } from "@/components/ui/Card";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { formatPhone, formatUtcDateTime } from "@/lib/format";
import type { CrmCustomer, Page } from "@/lib/types";

export default function CustomersPage() {
  return (
    <PermissionGate group="crm">
      <CustomersWorkspace />
    </PermissionGate>
  );
}

function CustomersWorkspace() {
  const [rows, setRows] = useState<CrmCustomer[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Page<CrmCustomer>>("/crm/customers", {
        page,
        page_size: pageSize,
        search: search || undefined,
      });
      setRows(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Customers could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: DataColumn<CrmCustomer>[] = [
    {
      key: "name",
      header: "Customer",
      render: (row) => (
        <div>
          <Link href={`/crm/customers/${row.id}`} className="text-left font-semibold text-primary hover:text-accent">
            {row.name}
          </Link>
          <p className="text-xs text-muted">
            {row.customer_code ? `${row.customer_code} · ` : ""}
            {formatPhone(row.mobile)}
          </p>
        </div>
      ),
    },
    {
      key: "profession_name",
      header: "Profession",
      render: (row) => <span className="text-sm text-ink">{row.profession_name ?? "—"}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (row) => <span className="text-sm text-muted">{row.email ?? "—"}</span>,
    },
    {
      key: "source_lead_id",
      header: "Source lead",
      render: (row) =>
        row.source_lead_id ? (
          <Link href={`/crm/leads/${row.source_lead_id}`} className="text-sm font-semibold text-primary hover:text-accent">
            Open lead
          </Link>
        ) : (
          <span className="text-sm text-muted">—</span>
        ),
    },
    {
      key: "converted_at",
      header: "Converted",
      render: (row) => (
        <div>
          <p className="text-sm text-ink">{formatUtcDateTime(row.converted_at)}</p>
          <p className="text-xs text-muted">{row.converted_by_name ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: () => <StatusBadge tone="success">Customer</StatusBadge>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Leads become customers after conversion. The original lead and its full history stay linked."
      />

      <Card className="mb-4">
        <CardBody>
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, code, mobile or email…"
              aria-label="Search customers"
              className="min-h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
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
        emptyTitle="No customers yet"
        emptyMessage="Customers appear here after you convert a lead. Open a lead and choose Convert to customer."
        minWidthClass="min-w-[760px]"
      />

    </>
  );
}
