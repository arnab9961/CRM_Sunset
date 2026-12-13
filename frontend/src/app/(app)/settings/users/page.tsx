"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { booleanBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatDateTime } from "@/lib/format";
import type { User } from "@/lib/types";
import { useLookup } from "@/lib/use-lookup";

const fields: ResourceField[] = [
  { name: "name", label: "Full name", type: "text", required: true, placeholder: "User full name", section: "Account" },
  { name: "email", label: "Email address", type: "email", required: true, placeholder: "user@company.com", helper: "This email is used to sign in.", section: "Account" },
  {
    name: "password",
    label: "Password",
    type: "password",
    omitIfBlank: true,
    placeholder: "At least 8 characters",
    helper: "Required for a new user. Leave blank when editing to keep the current password.",
    section: "Account",
  },
  {
    name: "status",
    label: "Status",
    type: "select",
    defaultValue: "active",
    required: true,
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
    ],
    section: "Account",
  },
  {
    name: "role_id",
    label: "Role",
    type: "select",
    required: true,
    optionsFrom: { endpoint: "/roles", labelKey: "name", emptyLabel: "Choose a role" },
    helper: "The role decides which modules and actions are allowed.",
    section: "Access",
  },
  {
    name: "branch_id",
    label: "Branch",
    type: "select",
    optionsFrom: { endpoint: "/branches", labelKey: "name", emptyLabel: "No branch" },
    section: "Access",
  },
  {
    name: "employee_id",
    label: "Linked employee",
    type: "select",
    optionsFrom: { endpoint: "/employees", labelKey: "full_name", emptyLabel: "No linked employee" },
    helper: "Optional. One active login is allowed per employee.",
    section: "Access",
  },
];

export default function UsersPage() {
  const roles = useLookup("/roles");
  const branches = useLookup("/branches");
  const employees = useLookup("/employees", "full_name");

  const columns: DataColumn<User>[] = [
    {
      key: "name",
      header: "User",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.name}</p>
          <p className="text-xs text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role_id",
      header: "Role",
      render: (row) => roles[row.role_id] ?? "—",
    },
    {
      key: "branch_id",
      header: "Branch",
      render: (row) => (row.branch_id ? branches[row.branch_id] ?? "—" : "—"),
    },
    {
      key: "employee_id",
      header: "Employee",
      render: (row) => (row.employee_id ? employees[row.employee_id] ?? "—" : "—"),
    },
    { key: "status", header: "Status", render: (row) => booleanBadge(row.status === "active", "Active", "Inactive") },
    { key: "last_login_at", header: "Last sign-in", sortable: true, render: (row) => (row.last_login_at ? formatDateTime(row.last_login_at) : "Never") },
    { key: "created_at", header: "Added", sortable: true, render: (row) => formatDate(row.created_at) },
  ];

  return (
    <PermissionGate group="user_management">
      <ResourcePage<User>
        title="Users"
        description="Login accounts for your team. Each user gets a role, and can be linked to an employee record."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Users" }]}
        endpoint="users"
        permissionGroup="user_management"
        itemLabel="User"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search users by name or email…"
        emptyTitle="No users yet"
        emptyMessage="Add a login account and choose the role that matches the person's work."
        rowLabel={(row) => row.name}
        defaultSort="created_at"
        defaultOrder="desc"
        minWidthClass="min-w-[980px]"
        deleteMode="deactivate"
      />
    </PermissionGate>
  );
}
