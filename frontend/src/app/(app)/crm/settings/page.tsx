"use client";

import { ArrowRight, Users } from "lucide-react";
import Link from "next/link";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { configEntities, configGroups } from "@/components/crm/configEntities";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

function SettingCard({ href, title, summary }: { href: string; title: string; summary: string }) {
  return (
    <Link
      href={href}
      className="group block h-full rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Card className="flex h-full min-h-24 items-start justify-between gap-3 p-4 transition-colors group-hover:border-accent">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <p className="mt-1 text-sm text-muted">{summary}</p>
        </div>
        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted group-hover:text-accent" aria-hidden="true" />
      </Card>
    </Link>
  );
}

export default function CrmSettingsPage() {
  return (
    <PermissionGate group="crm_config">
      <PageHeader
        title="CRM Settings"
        description="Set up the lists your sales team picks from. Changes apply to everyone and are recorded in the audit log."
        breadcrumb={[{ label: "CRM", href: "/crm" }, { label: "Settings" }]}
      />

      <div className="space-y-7">
        {configGroups.map((group) => {
          const entities = configEntities.filter((entity) => entity.group === group.key);
          return (
            <section key={group.key} aria-labelledby={`crm-settings-${group.key}`}>
              <h2 id={`crm-settings-${group.key}`} className="text-base font-semibold text-ink">
                {group.title}
              </h2>
              <p className="mb-3 text-sm text-muted">{group.description}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {entities.map((entity) => (
                  <SettingCard
                    key={entity.slug}
                    href={`/crm/settings/${entity.slug}`}
                    title={entity.title}
                    summary={entity.summary}
                  />
                ))}
              </div>
            </section>
          );
        })}

        <section aria-labelledby="crm-settings-people">
          <h2 id="crm-settings-people" className="text-base font-semibold text-ink">
            People
          </h2>
          <p className="mb-3 text-sm text-muted">Who works together and who leads them.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <SettingCard
              href="/crm/settings/teams"
              title="Teams"
              summary="Sales teams with a leader and members. A person can be in one team at a time."
            />
            <SettingCard
              href="/crm/settings/auto-assign"
              title="Facebook auto-assign"
              summary="Optionally give new Facebook leads to the best-performing salesperson. Off by default."
            />
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted">
            <Users className="h-4 w-4" aria-hidden="true" />
            Team leaders see their team&apos;s leads. Roles and who can view, edit or delete are set in
            <Link href="/settings/roles" className="font-semibold text-accent underline-offset-2 hover:underline">
              Roles &amp; Permissions
            </Link>
            .
          </p>
        </section>
      </div>
    </PermissionGate>
  );
}
