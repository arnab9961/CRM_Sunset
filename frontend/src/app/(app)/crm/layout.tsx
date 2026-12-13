"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/components/auth/AuthProvider";
import { crmNav } from "@/components/layout/navigation";
import { cn } from "@/lib/cn";

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();

  const items = crmNav.filter((item) => {
    if (!item.group || !user) return true;
    const flags = user.permissions[item.group];
    return Boolean(flags?.view || flags?.view_all);
  });

  return (
    <div>
      <nav
        aria-label="CRM sections"
        className="mb-5 -mx-4 overflow-x-auto border-b border-border px-2 md:-mx-6 md:px-4"
      >
        <ul className="flex min-w-max gap-1">
          {items.map((item) => {
            const active =
              item.href === "/crm"
                ? pathname === "/crm"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex min-h-11 items-center rounded-t-lg px-3 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                    active ? "text-accent" : "text-muted hover:bg-background hover:text-ink",
                  )}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" aria-hidden="true" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </div>
  );
}
