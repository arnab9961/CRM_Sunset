"use client";

import {
  ArrowRight,
  Bell,
  Blocks,
  Building2,
  CalendarRange,
  GitBranch,
  Info,
  MessageSquare,
  PlugZap,
  Printer,
  ScrollText,
  ShieldCheck,
  Upload,
  UsersRound,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { canViewSettings, useAuth } from "@/components/auth/AuthProvider";
import { AccessDenied } from "@/components/layout/AccessDenied";
import { settingsGroups } from "@/components/layout/navigation";
import { PageHeader } from "@/components/ui/PageHeader";

const icons: Record<string, LucideIcon> = {
  "/settings/branches": Building2,
  "/settings/departments": GitBranch,
  "/settings/designations": UsersRound,
  "/settings/employees": UsersRound,
  "/settings/users": UsersRound,
  "/settings/roles": ShieldCheck,
  "/settings/approvals": ShieldCheck,
  "/settings/modules": Blocks,
  "/settings/financial-years": CalendarRange,
  "/settings/sms-templates": MessageSquare,
  "/settings/print-templates": Printer,
  "/settings/integrations": PlugZap,
  "/settings/audit-logs": ScrollText,
  "/settings/notifications": Bell,
  "/settings/import-jobs": Upload,
};

const livePaths = new Set([
  "/settings/branches",
  "/settings/departments",
  "/settings/designations",
  "/settings/employees",
  "/settings/users",
  "/settings/roles",
  "/settings/approvals",
  "/settings/modules",
  "/settings/financial-years",
  "/settings/sms-templates",
  "/settings/print-templates",
  "/settings/integrations",
  "/settings/audit-logs",
  "/settings/notifications",
  "/settings/import-jobs",
]);

export default function SettingsHomePage() {
  const { user, can } = useAuth();

  if (!canViewSettings(user)) {
    return <AccessDenied />;
  }

  const groups = settingsGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.group || can(item.group, "view")),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Organisation, people, permissions and system setup. These screens use the live API."
        breadcrumb={[{ label: "Dashboard", href: "/dashboard" }, { label: "Settings" }]}
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-info/25 bg-info-soft px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
        <p className="text-sm text-info">
          <span className="font-semibold">Foundation settings are live.</span> Changes
          here are saved to the API and recorded in the audit log. Modules that are not
          built yet stay labelled as coming soon.
        </p>
      </div>

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.title} aria-labelledby={`settings-${group.title}`}>
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h2
                id={`settings-${group.title}`}
                className="text-card font-semibold text-ink"
              >
                {group.title}
              </h2>
              <span className="text-xs font-medium text-muted">
                {group.items.length} {group.items.length === 1 ? "screen" : "screens"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map((item) => {
                const Icon = icons[item.href] ?? WalletCards;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group rounded-xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent/40 hover:bg-background/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-ink">{item.label}</p>
                          <ArrowRight
                            className="mt-0.5 h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-0.5 text-sm leading-relaxed text-muted">
                          {item.description}
                        </p>
                        <span className="mt-2 inline-flex rounded bg-success-soft px-1.5 py-0.5 text-[11px] font-semibold text-success">
                          {livePaths.has(item.href) ? "Live API" : "Available"}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
