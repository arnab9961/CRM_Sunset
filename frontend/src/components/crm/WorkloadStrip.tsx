"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Card } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import type { CrmWorkload } from "@/lib/types";

export function WorkloadStrip() {
  const [data, setData] = useState<CrmWorkload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get<CrmWorkload>("/crm/workload")
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed || !data) return null;

  const overloaded = data.users.filter((person) => person.band === "red").slice(0, 3);
  const headline =
    data.summary.red > 0
      ? `${formatNumber(data.summary.red)} ${data.summary.red === 1 ? "person is" : "people are"} overloaded`
      : "Workload is within limits";
  const detail =
    data.summary.red > 0
      ? overloaded.map((person) => `${person.name} (${formatNumber(person.load)})`).join(", ")
      : `${formatNumber(data.summary.upcoming)} upcoming and ${formatNumber(data.summary.overdue)} overdue`;

  return (
    <Card className="mt-5" aria-label="Team workload">
      <div className="flex flex-col gap-4 p-4 md:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Team workload</p>
          <p className="mt-1 text-lg font-semibold text-ink">{headline}</p>
          <p className="mt-0.5 truncate text-sm text-muted">{detail}</p>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:min-w-80">
          {[
            { label: "Overloaded", value: data.summary.red, tone: "text-danger", bg: "bg-danger-soft" },
            { label: "Near limit", value: data.summary.amber, tone: "text-warning", bg: "bg-warning-soft" },
            { label: "Upcoming", value: data.summary.upcoming, tone: "text-ink", bg: "bg-background" },
            { label: "Overdue", value: data.summary.overdue, tone: data.summary.overdue > 0 ? "text-danger" : "text-ink", bg: "bg-background" },
          ].map((item) => (
            <div key={item.label} className={cn("rounded-lg px-2 py-2 text-center", item.bg)}>
              <p className={cn("text-lg font-bold", item.tone)}>{formatNumber(item.value)}</p>
              <p className="text-[11px] font-medium text-muted">{item.label}</p>
            </div>
          ))}
        </div>
        <Link
          href="/crm/workload"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-semibold text-primary transition-colors hover:border-accent hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Open workload
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
