"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import { booleanBadge } from "@/components/ui/StatusBadge";
import type { DataColumn } from "@/components/ui/DataTable";
import { formatDate } from "@/lib/format";
import type { Department } from "@/lib/types";

const fields: ResourceField[] = [
  { name: "name", label: "Department name", type: "text", required: true, placeholder: "Sales" },
  { name: "code", label: "Department code", type: "text", required: true, placeholder: "SALES", helper: "A short unique code for reports and imports." },
  { name: "is_active", label: "Active department", type: "checkbox", defaultValue: true },
];

const columns: DataColumn<Department>[] = [
  {
    key: "name",
    header: "Department",
    sortable: true,
    render: (row) => (
      <div>
        <p className="font-semibold text-ink">{row.name}</p>
        <p className="text-xs text-muted">{row.code}</p>
      </div>
    ),
  },
  { key: "is_active", header: "Status", render: (row) => booleanBadge(row.is_active) },
  { key: "created_at", header: "Added", sortable: true, render: (row) => formatDate(row.created_at) },
];

export default function DepartmentsPage() {
  return (
    <PermissionGate group="settings">
      <ResourcePage<Department>
        title="Departments"
        description="Departments group employees and designations across the company."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Departments" }]}
        endpoint="departments"
        permissionGroup="settings"
        itemLabel="Department"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search departments by name or code…"
        emptyTitle="No departments yet"
        emptyMessage="Add a department such as Sales, Accounts or HRM."
        rowLabel={(row) => row.name}
        defaultSort="name"
        defaultOrder="asc"
      />
    </PermissionGate>
  );
}
