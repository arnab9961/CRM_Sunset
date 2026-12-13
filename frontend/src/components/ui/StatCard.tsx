import {
  BadgeCheck,
  CalendarClock,
  Coins,
  MapPin,
  UserPlus,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { formatMoney, formatNumber } from "@/lib/format";
import type { DashboardStat } from "@/lib/mock-data";

const icons: Record<DashboardStat["icon"], ReactNode> = {
  leads: <Users className="h-5 w-5" aria-hidden="true" />,
  new: <UserPlus className="h-5 w-5" aria-hidden="true" />,
  followup: <CalendarClock className="h-5 w-5" aria-hidden="true" />,
  visit: <MapPin className="h-5 w-5" aria-hidden="true" />,
  collection: <Coins className="h-5 w-5" aria-hidden="true" />,
  due: <BadgeCheck className="h-5 w-5" aria-hidden="true" />,
};

export function StatCard({ stat }: { stat: DashboardStat }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted">{stat.label}</p>
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent" aria-hidden="true">
          {icons[stat.icon]}
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-ink md:text-[26px]">
        {stat.money ? formatMoney(stat.value) : formatNumber(stat.value)}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {stat.trend && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-semibold",
              stat.trendTone === "success" && "bg-success-soft text-success",
              stat.trendTone === "warning" && "bg-warning-soft text-warning",
              (!stat.trendTone || stat.trendTone === "muted") && "bg-neutralsoft text-muted",
            )}
          >
            {stat.trend}
          </span>
        )}
        <span className="text-sm text-muted">{stat.helper}</span>
      </div>
      <span className="mt-2 inline-block rounded bg-neutralsoft px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-muted">
        DEMO
      </span>
    </div>
  );
}
