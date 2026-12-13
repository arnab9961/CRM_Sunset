import { ShieldAlert } from "lucide-react";
import Link from "next/link";

import { Card } from "@/components/ui/Card";

export function AccessDenied({
  title = "You do not have access to this page",
  message = "Your role does not include this area. Ask an administrator to adjust your permissions if you need access.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <Card>
      <div className="flex flex-col items-center px-5 py-12 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft text-danger">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-[22px] font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">{message}</p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Back to dashboard
        </Link>
      </div>
    </Card>
  );
}
