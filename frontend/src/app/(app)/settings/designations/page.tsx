"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { booleanBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import type { Designation } from "@/lib/types";
import { useLookup } from "@/lib/use-lookup";

const fields: ResourceField[] = [
  { name: "name", label: "Designation name", type: "text", required: true, placeholder: "Sales Executive" },
  { name: "code", label: "Designation code", type: "text", required: true, placeholder: "SE" },
  {
    name: "department_id",
    label: "Department",
    type: "select",
    optionsFrom: { endpoint: "/departments", labelKey: "name", emptyLabel: "No department" },
    helper: "Optional. Designations can belong to one department.",
  },
  { name: "is_active", label: "Active designation", type: "checkbox", defaultValue: true },
];

export default function DesignationsPage() {
  const departments = useLookup("/departments");

  const columns: DataColumn<Designation>[] = [
    {
      key: "name",
      header: "Designation",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.name}</p>
          <p className="text-xs text-muted">{row.code}</p>
        </div>
      ),
    },
    {
      key: "department_id",
      header: "Department",
      render: (row) => (row.department_id ? departments[row.department_id] ?? "—" : "—"),
    },
    { key: "is_active", header: "Status", render: (row) => booleanBadge(row.is_active) },
    { key: "created_at", header: "Added", sortable: true, render: (row) => formatDate(row.created_at) },
  ];

  return (
    <PermissionGate group="settings">
      <ResourcePage<Designation>
        title="Designations"
        description="Job titles used when employee records are created."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Designations" }]}
        endpoint="designations"
        permissionGroup="settings"
        itemLabel="Designation"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search designations by name or code…"
        emptyTitle="No designations yet"
        emptyMessage="Add job titles such as Sales Executive, Accountant or Site Engineer."
        rowLabel={(row) => row.name}
        defaultSort="name"
        defaultOrder="asc"
      />
    </PermissionGate>
  );
}
