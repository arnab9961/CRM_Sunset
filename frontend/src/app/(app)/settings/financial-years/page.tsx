"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { StatusBadge, booleanBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import type { FinancialYear } from "@/lib/types";

const fields: ResourceField[] = [
  { name: "name", label: "Financial year name", type: "text", required: true, placeholder: "FY 2026-2027" },
  { name: "start_date", label: "Start date", type: "date", required: true },
  { name: "end_date", label: "End date", type: "date", required: true },
  { name: "is_current", label: "Current financial year", type: "checkbox", colSpan: 2 },
  { name: "is_closed", label: "Closed", type: "checkbox", colSpan: 2 },
];

const columns: DataColumn<FinancialYear>[] = [
  {
    key: "name",
    header: "Financial year",
    render: (row) => (
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-ink">{row.name}</p>
        {row.is_current && <StatusBadge tone="success">Current</StatusBadge>}
        {row.is_closed && <StatusBadge tone="neutral">Closed</StatusBadge>}
      </div>
    ),
  },
  { key: "start_date", header: "Starts", render: (row) => formatDate(row.start_date) },
  { key: "end_date", header: "Ends", render: (row) => formatDate(row.end_date) },
  { key: "is_current", header: "Current", render: (row) => booleanBadge(row.is_current, "Yes", "No") },
  { key: "created_at", header: "Added", render: (row) => formatDate(row.created_at) },
];

export default function FinancialYearsPage() {
  return (
    <PermissionGate group="accounts">
      <ResourcePage<FinancialYear>
        title="Financial Years"
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Financial Years" }]}
        endpoint="financial-years"
        permissionGroup="accounts"
        itemLabel="Financial year"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search financial years…"
        emptyTitle="No financial years found"
        rowLabel={(row) => row.name}
        defaultSort="created_at"
        defaultOrder="desc"
      />
    </PermissionGate>
  );
}
