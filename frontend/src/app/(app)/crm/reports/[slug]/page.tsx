"use client";

import { ArrowLeft, FileSpreadsheet, FileText, Filter, Info } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { PROPERTY_TYPE_OPTIONS, REPORT_CONFIGS, type ReportConfig } from "@/components/crm/reportConfigs";
import { toOptions, useAssignableUsers, useCrmLookups, userOptions } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { HorizontalBarChart } from "@/components/ui/Charts";
import { Checkbox } from "@/components/ui/Checkbox";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { DateInput } from "@/components/ui/DateInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterDrawer } from "@/components/ui/FilterDrawer";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { api, apiDownload, ApiError, saveBlob } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney, formatNumber, titleCase } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { CrmReport, CrmReportColumn, CrmReportRow } from "@/lib/types";

type Applied = {
  user_id: string;
  team_id: string;
  source_id: string;
  stage_id: string;
  project_id: string;
  property_type: string;
  status: string;
  group: string;
  include_junk: boolean;
};

const emptyApplied: Applied = {
  user_id: "",
  team_id: "",
  source_id: "",
  stage_id: "",
  project_id: "",
  property_type: "",
  status: "",
  group: "",
  include_junk: false,
};

function isoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function rangeForDays(days: number | null) {
  if (days === null) return { from: "", to: "" };
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  return { from: isoDate(from), to: isoDate(to) };
}

function thisMonth() {
  const now = new Date();
  return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDate(now) };
}

function cellText(value: unknown) {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function renderCell(column: CrmReportColumn, row: CrmReportRow): ReactNode {
  const value = row[column.key];
  switch (column.type) {
    case "number":
      return value === null || value === undefined ? "—" : formatNumber(value as number);
    case "percent":
      return value === null || value === undefined ? "—" : `${value}%`;
    case "money":
      return value === null || value === undefined ? "—" : formatMoney(value as number);
    case "date":
      return value ? formatDate(String(value)) : "—";
    case "datetime":
      return value ? formatDateTime(String(value)) : "—";
    case "lead":
      return row.lead_id ? (
        <Link href={`/crm/leads/${row.lead_id}`} className="font-semibold text-primary hover:text-accent">
          {cellText(value)}
        </Link>
      ) : (
        cellText(value)
      );
    default: {
      const text = cellText(value);
      return /^[a-z]+(_[a-z]+)*$/.test(text) ? titleCase(text) : text;
    }
  }
}

function minWidthFor(count: number) {
  if (count <= 5) return "min-w-[560px]";
  if (count <= 8) return "min-w-[860px]";
  if (count <= 12) return "min-w-[1100px]";
  return "min-w-[1400px]";
}

export default function ReportPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  return (
    <PermissionGate group="crm_reports">
      <ReportScreen key={slug} slug={slug} />
    </PermissionGate>
  );
}

function ReportScreen({ slug }: { slug: string }) {
  const config: ReportConfig | undefined = REPORT_CONFIGS[slug];
  if (!config) {
    return (
      <Card>
        <EmptyState
          title="Report not found"
          message="This report does not exist. Go back to the list and pick one."
          action={
            <Link href="/crm/reports">
              <Button>All reports</Button>
            </Link>
          }
        />
      </Card>
    );
  }
  return <ReportViewer config={config} />;
}

function ReportViewer({ config }: { config: ReportConfig }) {
  const slug = config.slug;
  const toast = useToast();
  const { lookups } = useCrmLookups();
  const { users } = useAssignableUsers();
  const teams = useMemo(() => {
    const map = new Map<string, string>();
    for (const person of users) if (person.team_id && person.team_name) map.set(person.team_id, person.team_name);
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [users]);

  const [range, setRange] = useState(() => rangeForDays(config.defaultDays));
  const [applied, setApplied] = useState<Applied>(emptyApplied);
  const [draft, setDraft] = useState<Applied>(emptyApplied);
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [sort, setSort] = useState<string | undefined>();
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [data, setData] = useState<CrmReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"xlsx" | "pdf" | null>(null);

  const query = useCallback(() => {
    const result: Record<string, string | number | boolean> = {};
    if (range.from) result.date_from = range.from;
    if (range.to) result.date_to = range.to;
    if (applied.user_id) result.user_id = applied.user_id;
    if (applied.team_id) result.team_id = applied.team_id;
    if (applied.source_id) result.source_id = applied.source_id;
    if (applied.stage_id) result.stage_id = applied.stage_id;
    if (applied.project_id) result.project_id = applied.project_id;
    if (applied.property_type) result.property_type = applied.property_type;
    if (applied.status) result.status = applied.status;
    if (applied.group) result.group = applied.group;
    if (applied.include_junk) result.include_junk = true;
    if (debouncedSearch.trim()) result.search = debouncedSearch.trim();
    if (sort) {
      result.sort = sort;
      result.order = order;
    }
    return result;
  }, [range, applied, debouncedSearch, sort, order]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.get<CrmReport>(`/crm/reports/${slug}`, { ...query(), page, page_size: pageSize }));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "This report could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [slug, query, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  async function download(format: "xlsx" | "pdf") {
    setExporting(format);
    try {
      const blob = await apiDownload(`/crm/reports/${slug}/export`, { ...query(), format });
      saveBlob(blob, `${slug}-report.${format}`);
      toast.success(format === "xlsx" ? "Excel file downloaded." : "PDF downloaded.");
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The export failed. Please try again.");
    } finally {
      setExporting(null);
    }
  }

  const columns: DataColumn<CrmReportRow>[] = useMemo(
    () =>
      (data?.columns ?? []).map((column) => ({
        key: column.key,
        header: column.label,
        sortable: column.sortable,
        className: column.type === "text" || column.type === "lead" ? "max-w-[22rem]" : "whitespace-nowrap text-right tabular-nums",
        headerClassName: column.type === "text" || column.type === "lead" ? undefined : "text-right",
        render: (row: CrmReportRow) => renderCell(column, row),
      })),
    [data?.columns],
  );

  const totalsRow = useMemo(() => {
    if (!data?.totals) return undefined;
    const result: Record<string, ReactNode> = {};
    data.columns.forEach((column, index) => {
      const value = data.totals?.[column.key];
      result[column.key] = index === 0 ? (value ? String(value) : "Total") : value === null || value === undefined ? "" : renderCell(column, data.totals as CrmReportRow);
    });
    return result;
  }, [data]);

  const activeFilters = Object.entries(applied).filter(([key, value]) => (key === "include_junk" ? value === true : Boolean(value))).length;
  const has = (key: ReportConfig["filters"][number]) => config.filters.includes(key);
  const changeRange = (next: { from: string; to: string }) => {
    setRange(next);
    setPage(1);
  };

  const summaryEntries = Object.entries(data?.summary ?? {}).filter(([, value]) => value !== null && value !== undefined && value !== "");
  const hasFilters = activeFilters > 0 || Boolean(range.from || range.to) || Boolean(debouncedSearch.trim());
  const rangeText = range.from || range.to ? `${range.from ? formatDate(range.from) : "the start"} to ${range.to ? formatDate(range.to) : "today"}` : "all dates";

  return (
    <>
      <PageHeader
        title={data?.title ?? "Report"}
        description={data?.description ?? "Loading the report…"}
        breadcrumb={[{ label: "Reports", href: "/crm/reports" }, { label: data?.title ?? "Report" }]}
        actions={
          <>
            <Link href="/crm/reports" className="inline-flex">
              <Button variant="ghost" leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}>
                All reports
              </Button>
            </Link>
            <Button
              variant="secondary"
              leftIcon={<Filter className="h-4 w-4" aria-hidden="true" />}
              onClick={() => {
                setDraft(applied);
                setFilterOpen(true);
              }}
            >
              Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
            </Button>
            <Button
              variant="secondary"
              loading={exporting === "xlsx"}
              disabled={loading || !data || data.total === 0}
              leftIcon={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void download("xlsx")}
            >
              Excel
            </Button>
            <Button
              variant="secondary"
              loading={exporting === "pdf"}
              disabled={loading || !data || data.total === 0}
              leftIcon={<FileText className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void download("pdf")}
            >
              PDF
            </Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardBody className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DateInput label="From" value={range.from} onChange={(event) => changeRange({ ...range, from: event.target.value })} />
          <DateInput label="To" value={range.to} onChange={(event) => changeRange({ ...range, to: event.target.value })} />
          <Select
            label="Quick range"
            value=""
            placeholder="Choose a range"
            options={[
              { value: "today", label: "Today" },
              { value: "7", label: "Last 7 days" },
              { value: "30", label: "Last 30 days" },
              { value: "month", label: "This month" },
              { value: "all", label: "All dates" },
            ]}
            onChange={(event) => {
              const value = event.target.value;
              if (!value) return;
              if (value === "today") changeRange(rangeForDays(1));
              else if (value === "month") changeRange(thisMonth());
              else if (value === "all") changeRange({ from: "", to: "" });
              else changeRange(rangeForDays(Number(value)));
            }}
          />
          <div className="flex items-end">
            <p className="pb-2 text-sm text-muted">
              The dates filter {config.dateAppliesTo}.
            </p>
          </div>
        </CardBody>
      </Card>

      <p className="mb-3 text-sm text-ink" aria-live="polite">
        Showing <strong>{data?.scope_label?.toLowerCase() ?? "your leads"}</strong> · {rangeText}
        {data?.include_junk ? " · junk leads included" : ""}
      </p>

      {data?.limits_note && (
        <div className="mb-4 flex gap-2 rounded-lg border border-info/30 bg-info-soft px-3 py-2.5 text-sm text-info" role="note">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{data.limits_note}</p>
        </div>
      )}

      {summaryEntries.length > 0 && !loading && (
        <div className="mb-4 flex flex-wrap gap-1.5" aria-label="Report summary">
          {summaryEntries.map(([key, value]) => (
            <StatusBadge key={key} tone="neutral" dot={false} className="whitespace-normal text-left">
              {`${key}: ${typeof value === "number" ? formatNumber(value) : value}`}
            </StatusBadge>
          ))}
        </div>
      )}

      {slug === "funnel" && data?.chart && data.chart.length > 0 && !loading && (
        <Card className="mb-4">
          <CardBody>
            <HorizontalBarChart
              title="Sales funnel"
              subtitle="Leads that reached each stage, in funnel order. Each bar can only be as long as the one above it."
              data={data.chart.map((item, index) => ({
                ...item,
                note: data.rows[index]?.step_pct !== null && data.rows[index]?.step_pct !== undefined && index > 0 ? `${data.rows[index].step_pct}% of previous` : undefined,
              }))}
            />
          </CardBody>
        </Card>
      )}

      <DataTable<CrmReportRow>
        data={data?.rows ?? []}
        columns={columns}
        rowKey={(row) => JSON.stringify(row)}
        loading={loading && !data}
        error={error}
        onRetry={() => void load()}
        total={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        search={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={config.searchPlaceholder}
        sortBy={data?.sort ?? sort}
        sortOrder={data?.order ?? order}
        onSort={(key) => {
          const numeric = data?.columns.find((column) => column.key === key)?.type;
          const nextOrder = (data?.sort ?? sort) === key ? ((data?.order ?? order) === "asc" ? "desc" : "asc") : numeric === "text" || numeric === "lead" ? "asc" : "desc";
          setSort(key);
          setOrder(nextOrder);
          setPage(1);
        }}
        emptyTitle="Nothing to show"
        emptyMessage={hasFilters ? config.emptyMessage : "There is no data for this report yet."}
        minWidthClass={minWidthFor(data?.columns.length ?? 6)}
        totalsRow={totalsRow}
      />
      {data?.totals && !loading && data.rows.length > 0 && (
        <p className="mt-2 text-xs text-muted">The bottom row adds up every row of the report, not just this page.</p>
      )}

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Report filters"
        activeCount={activeFilters}
        onApply={() => {
          setApplied(draft);
          setPage(1);
        }}
        onReset={() => setDraft(emptyApplied)}
      >
        {has("user") && (
          <Select
            label={config.userLabel ?? "User"}
            value={draft.user_id}
            onChange={(event) => setDraft({ ...draft, user_id: event.target.value })}
            options={userOptions(users, "Everyone")}
          />
        )}
        {has("team") && (
          <Select
            label="Team"
            value={draft.team_id}
            onChange={(event) => setDraft({ ...draft, team_id: event.target.value })}
            options={[{ value: "", label: "Any team" }, ...teams.map((team) => ({ value: team.id, label: team.name }))]}
          />
        )}
        {has("source") && (
          <Select
            label="Lead source"
            value={draft.source_id}
            onChange={(event) => setDraft({ ...draft, source_id: event.target.value })}
            options={toOptions(lookups["lead-sources"], "Any source")}
          />
        )}
        {has("stage") && (
          <Select
            label="Lead stage"
            value={draft.stage_id}
            onChange={(event) => setDraft({ ...draft, stage_id: event.target.value })}
            options={toOptions(lookups["lead-stages"], "Any stage")}
            helper="Uses the stage the lead is in now."
          />
        )}
        {has("project") && (
          <Select
            label="Interested project"
            value={draft.project_id}
            onChange={(event) => setDraft({ ...draft, project_id: event.target.value })}
            options={toOptions(lookups.projects, "Any project")}
          />
        )}
        {has("property_type") && (
          <Select
            label="Property type"
            value={draft.property_type}
            onChange={(event) => setDraft({ ...draft, property_type: event.target.value })}
            options={[{ value: "", label: "Any type" }, ...PROPERTY_TYPE_OPTIONS.map((value) => ({ value, label: value }))]}
          />
        )}
        {has("status") && config.statusOptions && (
          <Select
            label="Approval status"
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value })}
            options={[{ value: "", label: "Any status" }, ...config.statusOptions]}
          />
        )}
        {has("group") && config.groupOptions && (
          <Select
            label={config.groupLabel ?? "Group by"}
            value={draft.group}
            onChange={(event) => setDraft({ ...draft, group: event.target.value })}
            options={config.groupOptions}
          />
        )}
        {config.junkToggle && (
          <Checkbox
            label="Include junk leads"
            helper="Junk leads are left out unless you tick this."
            checked={draft.include_junk}
            onChange={(event) => setDraft({ ...draft, include_junk: event.target.checked })}
          />
        )}
      </FilterDrawer>
    </>
  );
}
