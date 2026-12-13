"use client";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { ResourcePage, type ResourceField } from "@/components/settings/ResourcePage";
import type { DataColumn } from "@/components/ui/DataTable";
import { booleanBadge } from "@/components/ui/StatusBadge";
import { formatDate, truncate } from "@/lib/format";
import type { SmsTemplate } from "@/lib/types";

const fields: ResourceField[] = [
  { name: "name", label: "Template name", type: "text", required: true, placeholder: "Booking Confirmation" },
  {
    name: "trigger_key",
    label: "Trigger key",
    type: "text",
    required: true,
    placeholder: "booking",
    helper: "A short key such as booking, payment or due. Later modules use it to pick the template.",
  },
  {
    name: "body",
    label: "Message body",
    type: "textarea",
    required: true,
    colSpan: 2,
    placeholder: "Dear {customer_name}, your booking {booking_no} is confirmed.",
    helper: "Use placeholders in curly braces. SMS is not sent until a gateway is connected.",
  },
  { name: "is_active", label: "Active template", type: "checkbox", defaultValue: true, colSpan: 2 },
];

const columns: DataColumn<SmsTemplate>[] = [
  {
    key: "name",
    header: "Template",
    render: (row) => (
      <div>
        <p className="font-semibold text-ink">{row.name}</p>
        <p className="text-xs text-muted">{row.trigger_key}</p>
      </div>
    ),
  },
  { key: "body", header: "Message", render: (row) => <span title={row.body}>{truncate(row.body, 90)}</span> },
  { key: "is_active", header: "Status", render: (row) => booleanBadge(row.is_active) },
  { key: "created_at", header: "Added", render: (row) => formatDate(row.created_at) },
];

export default function SmsTemplatesPage() {
  return (
    <PermissionGate group="settings">
      <ResourcePage<SmsTemplate>
        title="SMS Templates"
        description="Ready-to-use messages for later CRM and Billing events. No SMS is sent in this phase."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "SMS Templates" }]}
        endpoint="sms-templates"
        permissionGroup="settings"
        itemLabel="SMS template"
        columns={columns}
        fields={fields}
        searchPlaceholder="Search templates by name, key or message…"
        emptyTitle="No SMS templates yet"
        emptyMessage="Add a template so later modules can send consistent messages."
        rowLabel={(row) => row.name}
        defaultSort="created_at"
        defaultOrder="desc"
        minWidthClass="min-w-[860px]"
      />
    </PermissionGate>
  );
}
