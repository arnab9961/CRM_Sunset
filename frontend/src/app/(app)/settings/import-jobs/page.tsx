"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceFilter } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { formatDateTime, formatNumber, titleCase, truncate } from "@/lib/format";
import type { ImportJob } from "@/lib/types";

const filters: ResourceFilter[] = [
  {
    name: "status",
    label: "Status",
    options: [
      { value: "pending", label: "Pending" },
      { value: "processing", label: "Processing" },
      { value: "completed", label: "Completed" },
      { value: "failed", label: "Failed" },
    ],
  },
];

const columns: DataColumn<ImportJob>[] = [
  {
    key: "filename",
    header: "File",
    render: (row) => (
      <div>
        <p className="font-semibold text-ink" title={row.filename}>{truncate(row.filename, 40)}</p>
        <p className="text-xs text-muted">{titleCase(row.import_type)}</p>
      </div>
    ),
  },
  { key: "status", header: "Status", render: (row) => <StatusBadge tone={statusTone(row.status)}>{titleCase(row.status)}</StatusBadge> },
  {
    key: "total_rows",
    header: "Rows",
    className: "text-right",
    headerClassName: "text-right",
    render: (row) => (
      <div className="text-right">
        <p className="font-medium text-ink">{formatNumber(row.total_rows)} total</p>
        <p className="text-xs text-muted">
          {formatNumber(row.success_rows)} saved · {formatNumber(row.failed_rows)} failed
        </p>
      </div>
    ),
  },
  {
    key: "errors",
    header: "Errors",
    render: (row) =>
      row.errors.length > 0 ? (
        <span className="text-xs text-danger" title={row.errors.map((item) => `Row ${item.row_number}: ${item.error_message}`).join("\n")}>
          {row.errors.length} {row.errors.length === 1 ? "error" : "errors"}
        </span>
      ) : (
        <span className="text-muted">None</span>
      ),
  },
  { key: "created_at", header: "Started", render: (row) => formatDateTime(row.created_at) },
  { key: "completed_at", header: "Finished", render: (row) => (row.completed_at ? formatDateTime(row.completed_at) : "—") },
];

export default function ImportJobsPage() {
  return (
    <PermissionGate group="settings">
      <div className="mb-4 rounded-xl border border-info/25 bg-info-soft px-4 py-3 text-sm text-info">
        <span className="font-semibold">Import history only.</span> Excel processing
        arrives with the CRM module. Jobs will appear here with row-level errors after
        an import runs.
      </div>
      <ResourcePage<ImportJob>
        title="Import Jobs"
        description="History of Excel imports. The import engine itself arrives with later modules."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Import Jobs" }]}
        endpoint="import-jobs"
        permissionGroup="settings"
        itemLabel="Import job"
        columns={columns}
        fields={[]}
        filters={filters}
        searchPlaceholder="Search by file name or import type…"
        emptyTitle="No import jobs yet"
        emptyMessage="When Excel import is switched on, each upload will be listed here."
        defaultSort="created_at"
        defaultOrder="desc"
        readOnly
        minWidthClass="min-w-[920px]"
      />
    </PermissionGate>
  );
}
