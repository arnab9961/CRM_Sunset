"use client";

import { MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { FollowUpForm } from "@/components/crm/FollowUpForm";
import { statusToneForLead, useAssignableUsers, useCrmLookups } from "@/components/crm/useCrmData";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatUtcDateTime, titleCase, whatsappLink } from "@/lib/format";
import type { CrmLeadDetail } from "@/lib/types";

export default function FollowUpWorkspacePage() {
  return (
    <PermissionGate group="crm">
      <Workspace />
    </PermissionGate>
  );
}

function Workspace() {
  const params = useParams<{ leadId: string }>();
  const router = useRouter();
  const { can } = useAuth();
  const { lookups } = useCrmLookups();
  const { users } = useAssignableUsers();
  const [lead, setLead] = useState<CrmLeadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<CrmLeadDetail>(`/crm/leads/${params.leadId}`)
      .then((data) => {
        if (!cancelled) setLead(data);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : "This lead could not be loaded.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params.leadId]);

  const backHref = `/crm/leads/${params.leadId}`;

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-10 w-2/3 max-w-md" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  if (error || !lead) {
    return (
      <EmptyState
        title="Lead not available"
        message={error ?? "This lead may have been deleted, or you do not have access to it."}
        action={
          <Link href="/crm/leads">
            <Button variant="secondary">Back to leads</Button>
          </Link>
        }
      />
    );
  }

  if (!can("crm", "edit")) {
    return (
      <EmptyState
        title="You can view this lead but not add follow-ups"
        message="Ask your CRM administrator for edit access."
        action={
          <Link href={backHref}>
            <Button variant="secondary">Back to lead</Button>
          </Link>
        }
      />
    );
  }

  const whatsapp = whatsappLink(lead.mobile);
  const recent = lead.activities.slice(0, 3);

  return (
    <>
      <PageHeader
        title="New follow-up"
        description="Record what happened and plan the next step. Saving may change the stage automatically."
        breadcrumb={[
          { label: "CRM", href: "/crm" },
          { label: "Leads", href: "/crm/leads" },
          { label: lead.lead_code, href: backHref },
          { label: "Follow-up" },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-4">
          <Card>
            <CardBody className="space-y-3">
              <div className="flex items-start gap-3">
                <Avatar name={lead.name} size="lg" />
                <div className="min-w-0">
                  <Link href={backHref} className="text-card font-semibold text-primary hover:text-accent">
                    {lead.name}
                  </Link>
                  <p className="text-sm text-muted">{lead.lead_code}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <StatusBadge tone="accent">{lead.stage_name ?? "No stage"}</StatusBadge>
                    <StatusBadge tone={statusToneForLead(lead.status)}>{titleCase(lead.status)}</StatusBadge>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${lead.mobile}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-accent-soft px-3 text-sm font-semibold text-accent"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" /> {lead.mobile}
                </a>
                {whatsapp && (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-success-soft px-3 text-sm font-semibold text-success"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
                  </a>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Last activity</dt>
                  <dd className="text-ink">{lead.last_activity_at ? formatDateTime(lead.last_activity_at) : "Never"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Next activity</dt>
                  <dd className="text-ink">
                    {lead.next_activity_at
                      ? `${formatDateTime(lead.next_activity_at)} · ${titleCase(lead.next_activity_type)}`
                      : "Not scheduled"}
                  </dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Recent follow-ups" description="The last three conversations." />
            {recent.length === 0 ? (
              <p className="p-4 text-sm text-muted">No follow-ups yet. This will be the first one.</p>
            ) : (
              <ul className="divide-y divide-border">
                {recent.map((item) => (
                  <li key={item.id} className="p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <StatusBadge tone="info">{item.communication_status_name ?? "Follow-up"}</StatusBadge>
                      <span className="text-xs text-muted">{formatUtcDateTime(item.created_at)}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-ink">{item.comment}</p>
                    <p className="mt-1 text-xs text-muted">{item.created_by_name ?? "—"}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card>
          <CardHeader title="Follow-up details" description="Fields marked * are required." />
          <CardBody>
            <FollowUpForm
              lead={lead}
              lookups={lookups}
              users={users}
              showActions
              onCancel={() => router.push(backHref)}
              onSaved={() => router.push(backHref)}
            />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
