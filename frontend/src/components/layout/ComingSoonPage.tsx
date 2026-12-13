import { Construction } from "lucide-react";
import Link from "next/link";

import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

export function ComingSoonPage({
  title,
  description,
  planned,
}: {
  title: string;
  description: string;
  planned: string[];
}) {
  return (
    <>
      <PageHeader
        title={title}
        description={description}
        badge={
          <span className="rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning">
            Coming soon
          </span>
        }
      />
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center px-5 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Construction className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[22px] font-bold tracking-tight text-ink">
            This module is not built yet
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted md:text-base">
            {title} is part of a later phase. The navigation, permissions and audit
            foundation are already in place, so the screens can be added without
            changing how your team signs in.
          </p>

          <div className="mt-6 w-full max-w-md rounded-xl border border-border bg-background p-4 text-left">
            <p className="text-sm font-semibold text-ink">Planned in this area</p>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              {planned.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Back to dashboard
            </Link>
            <Link
              href="/settings"
              className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-background"
            >
              Open settings
            </Link>
          </div>
        </div>
      </Card>
    </>
  );
}
