"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { booleanBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatMoney, formatPhone } from "@/lib/format";
import type { Employee } from "@/lib/types";
import { useLookup } from "@/lib/use-lookup";

const fields: ResourceField[] = [
  {
    name: "employee_code",
    label: "Employee ID",
    type: "text",
    required: true,
    placeholder: "EMP-001",
    helper: "A unique ID for this employee.",
    section: "Identity",
  },
  { name: "full_name", label: "Full name", type: "text", required: true, placeholder: "Employee full name", section: "Identity" },
  {
    name: "phone",
    label: "Mobile number",
    type: "text",
    placeholder: "01XXXXXXXXX",
    helper: "Bangladesh mobile number: 11 digits starting with 01.",
    section: "Contact",
  },
  { name: "email", label: "Email", type: "email", placeholder: "employee@company.com", section: "Contact" },
  { name: "address", label: "Address", type: "textarea", colSpan: 2, placeholder: "Street, area, city", section: "Contact" },
  {
    name: "department_id",
    label: "Department",
    type: "select",
    optionsFrom: { endpoint: "/departments", labelKey: "name", emptyLabel: "No department" },
    section: "Job",
  },
  {
    name: "designation_id",
    label: "Designation",
    type: "select",
    optionsFrom: { endpoint: "/designations", labelKey: "name", emptyLabel: "No designation" },
    section: "Job",
  },
  {
    name: "branch_id",
    label: "Branch",
    type: "select",
    optionsFrom: { endpoint: "/branches", labelKey: "name", emptyLabel: "No branch" },
    section: "Job",
  },
  {
    name: "joining_date",
    label: "Joining date",
    type: "date",
    section: "Job",
  },
  {
    name: "basic_salary",
    label: "Basic salary",
    type: "number",
    min: 0,
    step: 1,
    defaultValue: 0,
    helper: "Shown in taka. Use 0 if salary is not set yet.",
    section: "Job",
  },
  { name: "date_of_birth", label: "Date of birth", type: "date", section: "Personal" },
  {
    name: "gender",
    label: "Gender",
    type: "select",
    options: [
      { value: "Male", label: "Male" },
      { value: "Female", label: "Female" },
      { value: "Other", label: "Other" },
    ],
    placeholder: "Not specified",
    section: "Personal",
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
    section: "Personal",
  },
];

export default function EmployeesPage() {
  const departments = useLookup("/departments");
  const designations = useLookup("/designations");
  const branches = useLookup("/branches");

  const columns: DataColumn<Employee>[] = [
    {
      key: "full_name",
      header: "Employee",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.full_name}</p>
          <p className="text-xs text-muted">{row.employee_code}</p>
        </div>
      ),
    },
    {
      key: "designation_id",
      header: "Designation",
      render: (row) => (
        <div>
          <p className="text-ink">{row.designation_id ? designations[row.designation_id] ?? "—" : "—"}</p>
          <p className="text-xs text-muted">
            {row.department_id ? departments[row.department_id] ?? "—" : "No department"}
          </p>
        </div>
      ),
    },
    {
      key: "branch_id",
      header: "Branch",
      render: (row) => (row.branch_id ? branches[row.branch_id] ?? "—" : "—"),
    },
    { key: "phone", header: "Mobile", render: (row) => formatPhone(row.phone) },
    { key: "basic_salary", header: "Basic salary", className: "text-right", headerClassName: "text-right", render: (row) => formatMoney(row.basic_salary) },
    { key: "status", header: "Status", render: (row) => booleanBadge(row.status === "active", "Active", "Inactive") },
    { key: "joining_date", header: "Joined", render: (row) => formatDate(row.joining_date) },
  ];

  return (
    <PermissionGate group="hrm">
      <ResourcePage<Employee>
        title="Employees"
        description="Employee records used for user accounts, approvals and later HRM modules."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Employees" }]}
        endpoint="employees"
        permissionGroup="hrm"
        itemLabel="Employee"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search by name, employee ID, phone or email…"
        emptyTitle="No employees yet"
        emptyMessage="Add your first employee, then link a login account from the Users screen."
        rowLabel={(row) => row.full_name}
        defaultSort="full_name"
        defaultOrder="asc"
        minWidthClass="min-w-[900px]"
      />
    </PermissionGate>
  );
}
