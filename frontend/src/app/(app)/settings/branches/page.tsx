"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import { booleanBadge } from "@/components/ui/StatusBadge";
import type { DataColumn } from "@/components/ui/DataTable";
import { formatDate, formatPhone } from "@/lib/format";
import type { Branch } from "@/lib/types";

const fields: ResourceField[] = [
  { name: "name", label: "Branch name", type: "text", required: true, placeholder: "Head Office" },
  { name: "code", label: "Branch code", type: "text", required: true, placeholder: "HO", helper: "A short unique code, for example HO or CTG." },
  { name: "phone", label: "Phone", type: "text", placeholder: "01XXXXXXXXX", helper: "Use a Bangladesh mobile or office number." },
  { name: "email", label: "Email", type: "email", placeholder: "branch@company.com" },
  { name: "address", label: "Address", type: "textarea", colSpan: 2, placeholder: "Street, area, city" },
  { name: "is_active", label: "Active branch", type: "checkbox", defaultValue: true, helper: "Inactive branches stay in history but cannot be selected for new records." },
];

const columns: DataColumn<Branch>[] = [
  {
    key: "name",
    header: "Branch",
    sortable: true,
    render: (row) => (
      <div>
        <p className="font-semibold text-ink">{row.name}</p>
        <p className="text-xs text-muted">{row.code}</p>
      </div>
    ),
  },
  { key: "phone", header: "Phone", render: (row) => formatPhone(row.phone) },
  { key: "email", header: "Email", render: (row) => row.email ?? "—" },
  { key: "is_active", header: "Status", render: (row) => booleanBadge(row.is_active) },
  { key: "created_at", header: "Added", sortable: true, render: (row) => formatDate(row.created_at) },
];

export default function BranchesPage() {
  return (
    <PermissionGate group="settings">
      <ResourcePage<Branch>
        title="Branches"
        description="Offices and operating locations. Branches can be linked to employees and users."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Branches" }]}
        endpoint="branches"
        permissionGroup="settings"
        itemLabel="Branch"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search by name, code, phone or email…"
        emptyTitle="No branches yet"
        emptyMessage="Add your first branch so employees and users can be linked to an office."
        rowLabel={(row) => row.name}
        defaultSort="name"
        defaultOrder="asc"
      />
    </PermissionGate>
  );
}
