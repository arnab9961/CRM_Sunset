import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/brand/LogoMark";

export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link
        href="/login"
        className="mb-5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <BrandLogo className="h-48 w-48 sm:h-52 sm:w-52" />
      </Link>
      <p className="mb-5 text-center text-sm font-semibold text-ink">
        Sunset ERP
        <span className="ml-2 font-normal text-muted">Real estate operations</span>
      </p>

      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7">
        <h1 className="text-[24px] font-bold leading-tight tracking-tight text-ink">{title}</h1>
        <p className="mt-1.5 text-sm text-muted">{description}</p>
        <div className="mt-5">{children}</div>
      </div>

      {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
    </div>
  );
}
