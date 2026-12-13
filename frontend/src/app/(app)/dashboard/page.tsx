"use client";

import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Phone,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { BarChart, DonutChart } from "@/components/ui/Charts";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import {
  firstName,
  formatDateLong,
  formatMoney,
  greeting,
} from "@/lib/format";
import {
  demoActivities,
  demoBarChart,
  demoDateRanges,
  demoDonutChart,
  demoPerformers,
  demoStats,
  demoTodos,
} from "@/lib/mock-data";
import { cn } from "@/lib/cn";

const todoTabs = [
  { key: "today", label: "Today" },
  { key: "missed", label: "Missed" },
  { key: "next", label: "Upcoming" },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const { info } = useToast();
  const [todoTab, setTodoTab] = useState<"today" | "missed" | "next">("today");
  const [range, setRange] = useState("this_month");

  const todos = demoTodos[todoTab];
  const today = new Date();

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName(user?.name) || "there"}`}
        description={`${formatDateLong(today)} · Here is the demo overview of your sales day.`}
        badge={
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-accent">
            Demo
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() =>
                info("Demo data refreshed", "Dashboard numbers are sample data until CRM is connected.")
              }
            >
              Refresh
            </Button>
            <Button
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() =>
                info("CRM is coming soon", "Lead creation will arrive with the CRM module.")
              }
            >
              New lead
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-info/25 bg-info-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <p className="text-sm text-info">
            <span className="font-semibold">Demo dashboard data.</span> Every number,
            name and amount below is sample content for previewing the layout. It is not
            connected to real customers or company records.
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm text-info">
          <span className="whitespace-nowrap font-medium">Show</span>
          <select
            value={range}
            onChange={(event) => setRange(event.target.value)}
            className="min-h-11 rounded-lg border border-info/30 bg-surface px-3 text-sm font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            aria-label="Demo date range"
          >
            {demoDateRanges.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section aria-label="Key demo numbers" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {demoStats.map((stat) => (
          <StatCard key={stat.key} stat={stat} />
        ))}
      </section>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardBody>
            <BarChart
              title={demoBarChart.title}
              subtitle={demoBarChart.subtitle}
              data={demoBarChart.data}
            />
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <DonutChart
              title={demoDonutChart.title}
              subtitle={demoDonutChart.subtitle}
              data={demoDonutChart.data}
              centerLabel="Leads"
            />
          </CardBody>
        </Card>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader
            title="Follow-up list"
            description="Calls and visits planned for your demo leads."
            action={
              <span className="rounded-full bg-neutralsoft px-2.5 py-1 text-xs font-semibold text-muted">
                DEMO
              </span>
            }
          />
          <div className="px-4 pt-3 md:px-5">
            <Tabs
              items={todoTabs.map((tab) => ({
                ...tab,
                count: demoTodos[tab.key as "today" | "missed" | "next"].length,
              }))}
              value={todoTab}
              onChange={(value) => setTodoTab(value as "today" | "missed" | "next")}
              ariaLabel="Follow-up lists"
            />
          </div>

          {todos.length === 0 ? (
            <EmptyState
              title="Nothing waiting here"
              message="This demo list is empty. Real follow-ups will appear once CRM is connected."
              icon={<CalendarCheck2 className="h-7 w-7" aria-hidden="true" />}
            />
          ) : (
            <ul className="divide-y divide-border">
              {todos.map((todo) => (
                <li
                  key={todo.id}
                  className="flex flex-col gap-2 px-4 py-3.5 hover:bg-background/60 md:flex-row md:items-center md:justify-between md:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <CalendarDays className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{todo.lead}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {todo.mobile}
                        </span>
                        <span>{todo.assignee}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 md:pl-0">
                    <StatusBadge tone={statusTone(todo.stage)}>{todo.stage}</StatusBadge>
                    <span className="text-xs font-medium text-muted">{todo.time}</span>
                    <button
                      type="button"
                      onClick={() => info("Calling is not connected", "Phone actions arrive with the CRM module.")}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      aria-label={`Call ${todo.lead}`}
                    >
                      <Phone className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-border px-4 py-3 md:px-5">
            <Link
              href="/crm"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:text-accent"
            >
              Open CRM (coming soon)
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Top performers"
            description="Demo targets for the current month."
            action={
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                DEMO
              </span>
            }
          />
          <CardBody className="space-y-4">
            {demoPerformers.map((person) => {
              const percent = Math.min(100, Math.round((person.total / person.target) * 100));
              return (
                <div key={person.id} className="flex items-center gap-3">
                  <Avatar name={person.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">{person.name}</p>
                      <p className="shrink-0 text-xs font-semibold text-muted">
                        {percent}%
                      </p>
                    </div>
                    <p className="text-xs text-muted">{person.role}</p>
                    <div
                      className="mt-1.5 h-2 overflow-hidden rounded-full bg-neutralsoft"
                      role="img"
                      aria-label={`${person.name}: ${person.total} of ${person.target}`}
                    >
                      <div
                        className={cn(
                          "h-full rounded-full",
                          percent >= 80 ? "bg-success" : percent >= 60 ? "bg-accent" : "bg-warning",
                        )}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                  <p className="shrink-0 text-xs font-semibold text-ink">
                    {person.total}/{person.target}
                  </p>
                </div>
              );
            })}
            <p className="rounded-lg bg-neutralsoft px-3 py-2 text-xs text-muted">
              Collection this month is{" "}
              <span className="font-semibold text-ink">{formatMoney(4250000)}</span> in demo data.
            </p>
          </CardBody>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Recent activity"
          description="A sample timeline of lead and collection events."
          action={
            <Link
              href="/settings/audit-logs"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:text-accent"
            >
              Audit log
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
        <CardBody>
          <ol className="relative space-y-5 border-l border-border pl-5">
            {demoActivities.map((activity) => (
              <li key={activity.id} className="relative">
                <span
                  className={cn(
                    "absolute -left-[27px] top-1.5 flex h-3 w-3 items-center justify-center rounded-full ring-4 ring-surface",
                    activity.tone === "success" && "bg-success",
                    activity.tone === "warning" && "bg-warning",
                    activity.tone === "info" && "bg-info",
                    activity.tone === "accent" && "bg-accent",
                  )}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <p className="text-sm font-semibold text-ink">{activity.title}</p>
                  <p className="shrink-0 text-xs text-muted">{activity.time}</p>
                </div>
                <p className="mt-0.5 text-sm text-muted">{activity.description}</p>
              </li>
            ))}
          </ol>
        </CardBody>
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="bg-primary text-white">
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
                Foundation is ready
              </p>
              <p className="mt-1 text-sm text-white/70">
                Branches, employees, users, roles, approvals and settings use the live API.
              </p>
            </div>
            <Link
              href="/settings"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold text-primary hover:bg-white/90"
            >
              Open settings
            </Link>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">Need to invite your team?</p>
              <p className="mt-1 text-sm text-muted">
                Add employees first, then create their login accounts and roles.
              </p>
            </div>
            <Link
              href="/settings/users"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-background"
            >
              Manage users
            </Link>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
