"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceFilter } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { formatDateTime, titleCase, truncate } from "@/lib/format";
import type { AuditLog } from "@/lib/types";

const filters: ResourceFilter[] = [
  {
    name: "action",
    label: "Action",
    options: [
      { value: "create", label: "Create" },
      { value: "update", label: "Update" },
      { value: "delete", label: "Delete" },
      { value: "login", label: "Sign in" },
      { value: "logout", label: "Sign out" },
      { value: "submit", label: "Submit for approval" },
      { value: "approve", label: "Approve" },
      { value: "reject", label: "Reject" },
      { value: "deactivate", label: "Deactivate" },
    ],
  },
  {
    name: "entity_type",
    label: "Record type",
    options: [
      { value: "branch", label: "Branch" },
      { value: "department", label: "Department" },
      { value: "designation", label: "Designation" },
      { value: "employee", label: "Employee" },
      { value: "user", label: "User" },
      { value: "role", label: "Role" },
      { value: "role_permissions", label: "Role permissions" },
      { value: "approval_workflow", label: "Approval workflow" },
      { value: "approval_request", label: "Approval request" },
      { value: "financial_year", label: "Financial year" },
      { value: "sms_template", label: "SMS template" },
      { value: "print_template", label: "Print template" },
      { value: "integration_credential", label: "Integration credential" },
      { value: "module", label: "Module" },
      { value: "setting", label: "Setting" },
      { value: "auth", label: "Authentication" },
    ],
  },
];

function actionTone(action: string): StatusTone {
  if (["create", "approve", "login"].includes(action)) return "success";
  if (["delete", "reject", "deactivate"].includes(action)) return "danger";
  if (["update", "submit"].includes(action)) return "info";
  return "neutral";
}

const columns: DataColumn<AuditLog>[] = [
  { key: "created_at", header: "When", sortable: true, render: (row) => formatDateTime(row.created_at) },
  {
    key: "user_name",
    header: "Person",
    render: (row) => (
      <div>
        <p className="font-medium text-ink">{row.user_name ?? "System"}</p>
        <p className="text-xs text-muted">{row.ip_address ?? "No IP recorded"}</p>
      </div>
    ),
  },
  {
    key: "action",
    header: "Action",
    render: (row) => <StatusBadge tone={actionTone(row.action)}>{titleCase(row.action)}</StatusBadge>,
  },
  {
    key: "entity_type",
    header: "Record",
    render: (row) => (
      <div>
        <p className="font-medium text-ink">{titleCase(row.entity_type)}</p>
        <p className="text-xs text-muted" title={row.entity_id ?? ""}>
          {truncate(row.entity_id ?? "—", 18)}
        </p>
      </div>
    ),
  },
  {
    key: "old_values",
    header: "Changes",
    render: (row) => {
      const changed: string[] = [];
      if (row.old_values && typeof row.old_values === "object") {
        changed.push(...Object.keys(row.old_values).filter((key) => key !== "password_hash"));
      }
      if (row.new_values && typeof row.new_values === "object") {
        for (const key of Object.keys(row.new_values)) {
          if (key !== "password_hash" && !changed.includes(key)) changed.push(key);
        }
      }
      return changed.length > 0 ? (
        <span className="text-xs text-muted">{changed.slice(0, 4).join(", ")}{changed.length > 4 ? "…" : ""}</span>
      ) : (
        <span className="text-muted">—</span>
      );
    },
  },
];

export default function AuditLogsPage() {
  return (
    <PermissionGate group="audit_logs">
      <ResourcePage<AuditLog>
        title="Audit Log"
        description="A read-only history of sign-ins and changes. Newest entries appear first."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Audit Log" }]}
        endpoint="audit-logs"
        permissionGroup="audit_logs"
        itemLabel="Audit entry"
        columns={columns}
        fields={[]}
        filters={filters}
        searchPlaceholder="Search action, record type or record ID…"
        emptyTitle="No audit entries yet"
        emptyMessage="Sign-ins and changes will appear here as your team uses the system."
        defaultSort="created_at"
        defaultOrder="desc"
        readOnly
        minWidthClass="min-w-[900px]"
      />
    </PermissionGate>
  );
}
