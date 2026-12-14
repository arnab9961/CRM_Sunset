import { Contact, LayoutDashboard, Settings, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group?: string;
  soon?: boolean;
  settings?: boolean;
}

export const mainNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "CRM", href: "/crm", icon: Contact, group: "crm" },
  { label: "Settings", href: "/settings", icon: Settings, settings: true },
];

export interface SettingsItem {
  label: string;
  href: string;
  description: string;
  group?: string;
}

export interface CrmNavItem {
  label: string;
  href: string;
  group?: string;
}

export const crmNav: CrmNavItem[] = [
  { label: "Dashboard", href: "/crm" },
  { label: "Leads", href: "/crm/leads" },
  { label: "Follow-ups", href: "/crm/follow-ups" },
  { label: "Visits", href: "/crm/visits" },
  { label: "Negotiations", href: "/crm/negotiations" },
  { label: "Customers", href: "/crm/customers" },
  { label: "Junk Leads", href: "/crm/junk" },
  { label: "Transfers", href: "/crm/transfers" },
  { label: "Import", href: "/crm/imports", group: "crm_import" },
  { label: "SMS Queue", href: "/crm/sms" },
  { label: "Facebook Inbox", href: "/crm/facebook", group: "crm_facebook" },
  { label: "Reports", href: "/crm/reports", group: "crm_reports" },
  { label: "CRM Settings", href: "/crm/settings", group: "crm_config" },
];

export const settingsGroups: { title: string; items: SettingsItem[] }[] = [
  {
    title: "Organisation",
    items: [
      { label: "Branches", href: "/settings/branches", description: "Offices and operating locations.", group: "settings" },
      { label: "Departments", href: "/settings/departments", description: "Departments used by employees.", group: "settings" },
      { label: "Designations", href: "/settings/designations", description: "Job titles and department mapping.", group: "settings" },
    ],
  },
  {
    title: "People and access",
    items: [
      { label: "Employees", href: "/settings/employees", description: "Employee records and basic salary.", group: "hrm" },
      { label: "Users", href: "/settings/users", description: "Login accounts linked to employees and roles.", group: "user_management" },
      { label: "Roles & Permissions", href: "/settings/roles", description: "View All, View, Edit and Delete per module.", group: "roles_permissions" },
      { label: "Approval Layers", href: "/settings/approvals", description: "Who approves each document and in what order.", group: "approvals" },
    ],
  },
  {
    title: "System setup",
    items: [
      { label: "Modules", href: "/settings/modules", description: "Turn modules on or off as they are rolled out.", group: "settings" },
      { label: "SMS Templates", href: "/settings/sms-templates", description: "Ready-to-use message templates.", group: "settings" },
      { label: "Integrations", href: "/settings/integrations", description: "SMS, Facebook and email connections.", group: "integrations" },
    ],
  },
  {
    title: "Monitoring",
    items: [
      { label: "Audit Log", href: "/settings/audit-logs", description: "A read-only history of changes.", group: "audit_logs" },
      { label: "Notifications", href: "/settings/notifications", description: "In-app alerts for your account." },
      { label: "Import Jobs", href: "/settings/import-jobs", description: "Excel import history and row errors.", group: "settings" },
    ],
  },
];
