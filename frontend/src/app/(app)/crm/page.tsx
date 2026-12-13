"use client";

import { ChevronLeft, ChevronRight, Info, Plus, RefreshCw, Trophy } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { DonutChart, HorizontalBarChart } from "@/components/ui/Charts";
import { DateInput } from "@/components/ui/DateInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import type { CrmCalendarDay, CrmDashboard, CrmTodoCounts } from "@/lib/types";

const chartColours = [
  "var(--color-primary)",
  "var(--color-accent)",
  "var(--color-info)",
  "var(--color-success)",
  "var(--color-warning)",
  "var(--color-muted)",
];

function isoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function rangeForDays(days: number) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  return { from: isoDate(from), to: isoDate(to) };
}

type TodoTab = "follow_up" | "call" | "visit";

const TODO_TABS: { key: TodoTab; label: string; page: string; buckets: [string, string, string]; noun: string }[] = [
  { key: "follow_up", label: "Follow-up", page: "/crm/follow-ups", buckets: ["due_today", "overdue", "upcoming"], noun: "follow-ups and tasks" },
  { key: "call", label: "Call", page: "/crm/follow-ups", buckets: ["due_today", "overdue", "upcoming"], noun: "planned calls" },
  { key: "visit", label: "Visit", page: "/crm/visits", buckets: ["today", "missed", "upcoming"], noun: "scheduled visits" },
];

export default function CrmDashboardPage() {
  return (
    <PermissionGate group="crm">
      <Dashboard />
    </PermissionGate>
  );
}

function Dashboard() {
  const [range, setRange] = useState(() => rangeForDays(30));
  const [data, setData] = useState<CrmDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [todoTab, setTodoTab] = useState<TodoTab>("follow_up");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<CrmDashboard>("/crm/dashboard", { date_from: range.from, date_to: range.to }));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the CRM dashboard.");
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    void load();
  }, [load]);

  const rangeText = data ? `${formatDate(data.range.from)} to ${formatDate(data.range.to)}` : "";
  const activeTab = TODO_TABS.find((item) => item.key === todoTab) ?? TODO_TABS[0];

  return (
    <>
      <PageHeader
        title="CRM dashboard"
        description="Your pipeline at a glance. Every number only counts leads you are allowed to see."
        actions={
          <>
            <Button variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />} onClick={() => void load()}>
              Refresh
            </Button>
            <Link href="/crm/leads?new=1">
              <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}>New lead</Button>
            </Link>
          </>
        }
      />

      <Card className="mb-3">
        <CardBody className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <DateInput label="From" value={range.from} onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} />
          <DateInput label="To" value={range.to} onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} />
          <Select
            label="Quick range"
            value=""
            placeholder="Choose a range"
            options={[
              { value: "1", label: "Today" },
              { value: "7", label: "Last 7 days" },
              { value: "30", label: "Last 30 days" },
              { value: "90", label: "Last 90 days" },
            ]}
            onChange={(event) => {
              if (event.target.value) setRange(rangeForDays(Number(event.target.value)));
            }}
          />
        </CardBody>
      </Card>

      {data && (
        <p className="mb-4 text-sm text-ink" aria-live="polite">
          Showing <strong>{data.scope.label.toLowerCase()}</strong> · leads created {rangeText}
        </p>
      )}

      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 rounded-xl border border-border bg-surface p-4">
              <div className="skeleton mb-3 h-3 w-20" />
              <div className="skeleton h-6 w-12" />
            </div>
          ))}
        </div>
      ) : data ? (
        <>
          <section aria-label="Lead totals" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "Total leads", value: data.totals.total, helper: "Not counting junk", href: "/crm/leads" },
              { label: "Converted", value: data.totals.converted, helper: "Became customers", href: "/crm/leads?status=converted" },
              { label: "Sold", value: data.totals.sold, helper: "Marked as sold", href: "/crm/leads?lead_type=sold" },
              { label: "Junk", value: data.totals.junk, helper: "Moved to junk", href: "/crm/junk" },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="rounded-xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <p className="text-sm font-medium text-muted">{item.label}</p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-ink">{formatNumber(item.value)}</p>
                <p className="text-xs text-muted">{item.helper}</p>
              </Link>
            ))}
          </section>

          <Card className="mt-5">
            <CardHeader
              title="To-do"
              description="Work waiting for you, today and beyond. These counts do not depend on the date range above."
            />
            <Tabs
              ariaLabel="To-do type"
              className="px-2"
              value={todoTab}
              onChange={(key) => setTodoTab(key as TodoTab)}
              items={TODO_TABS.map((item) => ({ key: item.key, label: item.label, count: data.todos[item.key].missed }))}
            />
            <CardBody>
              <TodoTiles counts={data.todos[todoTab]} tab={activeTab} />
              <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Today is everything due today. Missed is anything whose time has already passed (including earlier today). Next is
                  everything due after today. The number on each tab is how many are missed.
                  {data.todos.untouched > 0 && (
                    <>
                      {" "}
                      <Link href="/crm/follow-ups?bucket=untouched" className="font-semibold text-primary hover:text-accent">
                        {formatNumber(data.todos.untouched)} untouched leads
                      </Link>{" "}
                      have no activity yet.
                    </>
                  )}
                </span>
              </p>
            </CardBody>
          </Card>

          <Card className="mt-5">
            <CardHeader title="Lead stage pipeline" description={`Leads created ${rangeText}, by the stage they are in now. Junk leads are not included.`} />
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-b-xl bg-border sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {data.stage_cards.map((stage) => (
                <Link
                  key={stage.stage_id}
                  href={`/crm/leads?stage_id=${stage.stage_id}`}
                  className="min-h-20 bg-surface p-3 transition-colors hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                >
                  <p className="truncate text-xs font-medium text-muted">{stage.name}</p>
                  <p className="mt-1 text-xl font-bold text-ink">{formatNumber(stage.count)}</p>
                  <p className="text-[11px] text-muted">{stage.probability}% probability</p>
                </Link>
              ))}
            </div>
          </Card>

          <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <CardBody>
                <HorizontalBarChart
                  title="Leads by source"
                  subtitle={`Leads created ${rangeText}.`}
                  data={data.sources.map((item) => ({ label: item.name, value: item.count }))}
                />
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <DonutChart
                  title="Lead categories"
                  subtitle={`Leads created ${rangeText}.`}
                  data={data.categories.map((item, index) => ({
                    label: item.name,
                    value: item.count,
                    color: chartColours[index % chartColours.length],
                  }))}
                  centerLabel="Leads"
                />
              </CardBody>
            </Card>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card>
              <CardBody>
                <HorizontalBarChart
                  title="Sales funnel"
                  subtitle="Leads that reached each stage. A lead counts for a stage if it is there now or ever was in it or a later stage."
                  emptyText="No leads in this range have entered the funnel yet."
                  data={data.funnel.stages.map((item, index) => ({
                    label: item.stage,
                    value: item.reached,
                    note: index > 0 && item.step_pct !== null ? `${item.step_pct}%` : undefined,
                  }))}
                />
                {(data.funnel.outside.length > 0 || data.funnel.never_in_funnel > 0) && (
                  <p className="mt-3 rounded-lg bg-neutralsoft px-3 py-2 text-xs text-muted">
                    Outside the funnel:{" "}
                    {[
                      ...data.funnel.outside.map((item) => `${item.current} now in ${item.stage}`),
                      data.funnel.never_in_funnel > 0 ? `${data.funnel.never_in_funnel} never entered a funnel stage` : "",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    . The percentage is the share of the previous stage.{" "}
                    <Link href="/crm/reports/funnel" className="font-semibold text-primary hover:text-accent">
                      Full funnel report
                    </Link>
                  </p>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Top performers"
                description="Sales and conversions made in the date range, then activity logged."
              />
              {data.top_performers.length === 0 ? (
                <EmptyState title="No results yet" message="Sales, conversions and follow-ups will rank your team here." />
              ) : (
                <ol className="divide-y divide-border">
                  {data.top_performers.map((person, index) => (
                    <li key={person.user_id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                          index === 0 ? "bg-accent text-white" : "bg-accent-soft text-accent",
                        )}
                      >
                        {index === 0 ? <Trophy className="h-4 w-4" aria-hidden="true" /> : index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{person.name}</p>
                        <p className="text-xs text-muted">
                          {person.sold} sold · {person.converted} converted · {formatNumber(person.activities)} activities
                        </p>
                      </div>
                      <p className="shrink-0 text-xs text-muted">{formatNumber(person.leads)} new leads</p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          <CrmCalendar initial={data.calendar} today={data.today} />

          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/crm/follow-ups">
              <Button variant="secondary">Work the follow-up queue</Button>
            </Link>
            <Link href="/crm/leads">
              <Button>All leads</Button>
            </Link>
            <Link href="/crm/reports">
              <Button variant="secondary">Reports</Button>
            </Link>
          </div>
        </>
      ) : null}
    </>
  );
}

function TodoTiles({ counts, tab }: { counts: CrmTodoCounts; tab: (typeof TODO_TABS)[number] }) {
  const tiles = [
    { label: "Today", value: counts.today, helper: `${tab.noun} due today`, tone: "text-ink", bucket: tab.buckets[0] },
    { label: "Missed", value: counts.missed, helper: "Time has passed", tone: counts.missed > 0 ? "text-danger" : "text-ink", bucket: tab.buckets[1] },
    { label: "Next", value: counts.next, helper: "Due after today", tone: "text-ink", bucket: tab.buckets[2] },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((tile) => (
        <Link
          key={tile.label}
          href={`${tab.page}?bucket=${tile.bucket}`}
          className="rounded-xl border border-border bg-background p-3 transition-colors hover:border-accent/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:p-4"
        >
          <p className="text-sm font-medium text-muted">{tile.label}</p>
          <p className={cn("mt-1 text-2xl font-bold", tile.tone)}>{formatNumber(tile.value)}</p>
          <p className="hidden text-xs text-muted sm:block">{tile.helper}</p>
        </Link>
      ))}
    </div>
  );
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function shiftMonth(month: string, delta: number) {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function CrmCalendar({ initial, today }: { initial: { month: string; days: CrmCalendarDay[] }; today: string }) {
  const [month, setMonth] = useState(initial.month);
  const [days, setDays] = useState<CrmCalendarDay[]>(initial.days);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (month === initial.month) {
      setDays(initial.days);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<{ month: string; days: CrmCalendarDay[] }>("/crm/dashboard/calendar", { month })
      .then((result) => {
        if (!cancelled) setDays(result.days);
      })
      .catch(() => {
        if (!cancelled) setError("The calendar could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month, initial]);

  const [year, number] = month.split("-").map(Number);
  const firstWeekday = new Date(year, number - 1, 1).getDay();
  const dayCount = new Date(year, number, 0).getDate();
  const byDay = new Map(days.map((item) => [item.date, item]));
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
  const label = new Date(year, number - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <Card className="mt-5">
      <CardHeader
        title="Activity calendar"
        description="Follow-ups (F), calls (C) and visits (V) planned for each day."
        action={
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted hover:bg-background"
              onClick={() => setMonth(shiftMonth(month, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-32 text-center text-sm font-semibold text-ink">{label}</span>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border text-muted hover:bg-background"
              onClick={() => setMonth(shiftMonth(month, 1))}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        }
      />
      <CardBody className={cn("p-2 md:p-4", loading && "opacity-60")}>
        {error && <p className="mb-2 text-sm text-danger">{error}</p>}
        {days.length === 0 && !loading && (
          <p className="mb-3 rounded-lg bg-neutralsoft px-3 py-2 text-sm text-muted">Nothing is scheduled this month.</p>
        )}
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted">
          {WEEKDAYS.map((day) => (
            <span key={day} className="py-1">
              {day}
            </span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((day, index) => {
            if (day === null) return <span key={`blank-${index}`} aria-hidden="true" />;
            const key = `${month}-${String(day).padStart(2, "0")}`;
            const entry = byDay.get(key);
            const isToday = key === today;
            return (
              <div
                key={key}
                className={cn(
                  "min-h-14 rounded-lg border p-1 text-left sm:min-h-16 sm:p-1.5",
                  isToday ? "border-accent bg-accent-soft" : "border-border bg-surface",
                )}
                aria-label={
                  entry
                    ? `${formatDate(key)}: ${entry.follow_up} follow-ups, ${entry.call} calls, ${entry.visit} visits`
                    : `${formatDate(key)}: nothing planned`
                }
              >
                <span className={cn("text-xs font-semibold", isToday ? "text-accent" : "text-ink")}>{day}</span>
                {entry && (
                  <div className="mt-0.5 space-y-0.5 text-[10px] font-semibold leading-tight sm:text-[11px]">
                    {entry.follow_up > 0 && <p className="text-primary">F {entry.follow_up}</p>}
                    {entry.call > 0 && <p className="text-info">C {entry.call}</p>}
                    {entry.visit > 0 && <p className="text-success">V {entry.visit}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardBody>
    </Card>
  );
}
