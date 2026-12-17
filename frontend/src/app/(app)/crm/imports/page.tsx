"use client";

import { Download, FileSpreadsheet, FileText, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { toOptions, useAssignableUsers, useCrmLookups, userOptions } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { api, apiDownload, ApiError, saveBlob } from "@/lib/api";
import { formatNumber, formatUtcDateTime } from "@/lib/format";
import type { Page } from "@/lib/types";

interface UnknownLookup {
  column: string;
  value: string;
  rows: number;
}

interface PreviewResult {
  filename: string;
  rows: number;
  would_import: number;
  would_fail: number;
  would_skip: number;
  duplicate_in_file: number;
  duplicate_existing: number;
  unknown_lookups: UnknownLookup[];
  sample_errors: { row_number: number; message: string }[];
  // Lead fair only
  executive_code?: string;
  executive_name?: string;
  user_name?: string;
  category_name?: string | null;
  category_from_file_name?: boolean;
}

interface ImportResult {
  job_id: string;
  message: string;
  total: number;
  success: number;
  failed: number;
  skipped: number;
}

interface ImportJobRow {
  id: string;
  import_type: string;
  filename: string;
  status: string;
  total_rows: number;
  success_rows: number;
  failed_rows: number;
  skipped_rows: number;
  created_by_name: string | null;
  created_at: string | null;
}

const DUPLICATE_OPTIONS = [
  { value: "skip", label: "Skip duplicates (keep going)" },
  { value: "error", label: "Report duplicates as errors" },
];

const STATUS_TONES: Record<string, StatusTone> = {
  completed: "success",
  completed_with_errors: "warning",
  failed: "danger",
  processing: "info",
};

const STATUS_LABELS: Record<string, string> = {
  completed: "Completed",
  completed_with_errors: "Completed with errors",
  failed: "Failed",
  processing: "Running",
};

export default function ImportsPage() {
  return (
    <PermissionGate group="crm_import">
      <ImportsWorkspace />
    </PermissionGate>
  );
}

function ImportsWorkspace() {
  const { can } = useAuth();
  const canImport = can("crm_import", "edit");
  const [tab, setTab] = useState(canImport ? "excel" : "history");
  const [historyKey, setHistoryKey] = useState(0);

  return (
    <>
      <PageHeader
        title="Import leads"
        breadcrumb={[{ label: "Import" }]}
      />
      <Tabs
        ariaLabel="Import types"
        value={tab}
        onChange={setTab}
        className="mb-5"
        items={[
          ...(canImport
            ? [
                { key: "excel", label: "Excel import" },
                { key: "fair", label: "Lead fair CSV" },
              ]
            : []),
          { key: "history", label: "Import history" },
        ]}
      />
      {tab === "excel" && canImport && <ExcelImport onDone={() => setHistoryKey((value) => value + 1)} />}
      {tab === "fair" && canImport && <FairImport onDone={() => setHistoryKey((value) => value + 1)} />}
      {tab === "history" && <ImportHistory reloadKey={historyKey} />}
    </>
  );
}

function FileField({
  file,
  onChange,
  accept,
  label,
  helper,
  inputKey,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  accept: string;
  label: string;
  helper: string;
  inputKey: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label htmlFor={`file-${inputKey}-${accept}`} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={`file-${inputKey}-${accept}`}
        key={inputKey}
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        className="block min-h-11 w-full rounded-lg border border-border bg-surface text-sm text-ink file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-neutralsoft file:px-4 file:text-sm file:font-semibold file:text-ink"
      />
      <p className="mt-1.5 text-sm text-muted">{file ? `Chosen: ${file.name}` : helper}</p>
    </div>
  );
}

function PreviewCard({ preview, fair }: { preview: PreviewResult; fair?: boolean }) {
  return (
    <div className="rounded-lg border border-info/30 bg-info-soft p-3 text-sm" role="status">
      <p className="font-semibold text-info">Preview</p>
      <ul className="mt-1 space-y-0.5 text-ink">
        <li>File: {preview.filename}</li>
        {fair && (
          <li>
            Executive: <strong>{preview.executive_name}</strong> (Job ID {preview.executive_code})
          </li>
        )}
        {fair && (
          <li>
            Lead category: <strong>{preview.category_name ?? "None"}</strong>
            {preview.category_from_file_name ? " (from the file name)" : ""}
          </li>
        )}
        <li>Rows in the file: {formatNumber(preview.rows)}</li>
        <li>Ready to import: {formatNumber(preview.would_import)}</li>
        <li>
          Duplicate mobile numbers: {formatNumber(preview.duplicate_existing)} already in the CRM,{" "}
          {formatNumber(preview.duplicate_in_file)} repeated inside the file
        </li>
        <li>Rows with problems: {formatNumber(preview.would_fail)}</li>
        <li>Rows that will be skipped: {formatNumber(preview.would_skip)}</li>
      </ul>
      {preview.unknown_lookups.length > 0 && (
        <div className="mt-2">
          <p className="font-semibold text-warning">Names not found in CRM settings</p>
          <ul className="list-disc pl-5 text-ink">
            {preview.unknown_lookups.slice(0, 12).map((item) => (
              <li key={`${item.column}-${item.value}`}>
                {item.column}: {item.value} ({item.rows} row{item.rows === 1 ? "" : "s"})
              </li>
            ))}
          </ul>
        </div>
      )}
      {preview.sample_errors.length > 0 && (
        <div className="mt-2">
          <p className="font-semibold text-danger">First problems found</p>
          <ul className="list-disc pl-5 text-ink">
            {preview.sample_errors.slice(0, 8).map((item) => (
              <li key={item.row_number}>
                Row {item.row_number}: {item.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ResultCard({ result }: { result: ImportResult }) {
  const toast = useToast();
  async function download() {
    try {
      saveBlob(await apiDownload(`/crm/imports/${result.job_id}/errors.xlsx`), "import-errors.xlsx");
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The error list could not be downloaded.");
    }
  }
  return (
    <div className="rounded-lg border border-success/30 bg-success-soft p-3 text-sm" role="status">
      <p className="font-semibold text-success">{result.message}</p>
      <p className="mt-1 text-ink">
        {formatNumber(result.success)} added · {formatNumber(result.failed)} with errors · {formatNumber(result.skipped)} skipped
      </p>
      {result.failed + result.skipped > 0 && (
        <Button size="sm" variant="secondary" className="mt-2" leftIcon={<Download className="h-4 w-4" aria-hidden="true" />} onClick={() => void download()}>
          Download error list
        </Button>
      )}
    </div>
  );
}

function ExcelImport({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const { lookups } = useCrmLookups();
  const { users } = useAssignableUsers();
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [defaults, setDefaults] = useState({ source_id: "", category_id: "", campaign_id: "", stage_id: "", assign_user_id: "" });
  const [duplicateMode, setDuplicateMode] = useState("skip");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "import" | "template" | null>(null);

  function form() {
    const data = new FormData();
    if (file) data.append("file", file);
    for (const [key, value] of Object.entries(defaults)) if (value) data.append(key, value);
    data.append("duplicate_mode", duplicateMode);
    return data;
  }

  async function downloadTemplate() {
    setBusy("template");
    try {
      saveBlob(await apiDownload("/crm/imports/template"), "crm-lead-import-template.xlsx");
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The template could not be downloaded.");
    } finally {
      setBusy(null);
    }
  }

  async function run(kind: "preview" | "import") {
    if (!file) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === "preview") {
        setResult(null);
        setPreview(await api.upload<PreviewResult>("/crm/imports/leads/preview", form()));
      } else {
        const done = await api.upload<ImportResult>("/crm/imports/leads", form());
        setResult(done);
        setPreview(null);
        setFile(null);
        setInputKey((value) => value + 1);
        toast.success(done.message);
        onDone();
      }
    } catch (caught) {
      setPreview(null);
      setError(caught instanceof ApiError ? caught.message : "The file could not be processed.");
    } finally {
      setBusy(null);
    }
  }

  const change = (key: keyof typeof defaults) => (event: React.ChangeEvent<HTMLSelectElement>) => {
    setDefaults((current) => ({ ...current, [key]: event.target.value }));
    setPreview(null);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
      <Card>
        <CardHeader title="1. Get the template" />
        <CardBody className="space-y-3">
          <Button
            variant="secondary"
            loading={busy === "template"}
            leftIcon={<FileSpreadsheet className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void downloadTemplate()}
          >
            Download Excel template
          </Button>
          <p className="text-sm text-muted">Required: name and 11-digit mobile number.</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="2. Upload and check" />
        <CardBody className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Default source" value={defaults.source_id} onChange={change("source_id")} options={toOptions(lookups["lead-sources"], "No default")} />
            <Select label="Default category" value={defaults.category_id} onChange={change("category_id")} options={toOptions(lookups["lead-categories"], "No default")} />
            <Select label="Default campaign" value={defaults.campaign_id} onChange={change("campaign_id")} options={toOptions(lookups["campaigns"], "No default")} />
            <Select
              label="Default stage"
              value={defaults.stage_id}
              onChange={change("stage_id")}
              options={toOptions(lookups["lead-stages"], "New Lead")}
            />
            <Select
              label="Assign to"
              value={defaults.assign_user_id}
              onChange={change("assign_user_id")}
              options={userOptions(users, "Leave unassigned")}
            />
            <Select
              label="If a mobile number already exists"
              value={duplicateMode}
              onChange={(event) => {
                setDuplicateMode(event.target.value);
                setPreview(null);
              }}
              options={DUPLICATE_OPTIONS}
            />
          </div>
          <FileField
            file={file}
            onChange={(next) => {
              setFile(next);
              setPreview(null);
              setResult(null);
              setError(null);
            }}
            accept=".xlsx,.xlsm,.csv"
            label="Excel file"
            helper=".xlsx file"
            inputKey={inputKey}
          />
          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          {preview && <PreviewCard preview={preview} />}
          {result && <ResultCard result={result} />}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" disabled={!file} loading={busy === "preview"} onClick={() => void run("preview")}>
              Check file
            </Button>
            <Button
              disabled={!file || (preview !== null && preview.would_import === 0)}
              loading={busy === "import"}
              leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void run("import")}
            >
              Import leads
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function FairImport({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const { lookups } = useCrmLookups();
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [defaults, setDefaults] = useState({ category_id: "", campaign_id: "", stage_id: "" });
  const [duplicateMode, setDuplicateMode] = useState("skip");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "import" | null>(null);

  function form() {
    const data = new FormData();
    if (file) data.append("file", file);
    for (const [key, value] of Object.entries(defaults)) if (value) data.append(key, value);
    data.append("duplicate_mode", duplicateMode);
    return data;
  }

  async function run(kind: "preview" | "import") {
    if (!file) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === "preview") {
        setResult(null);
        setPreview(await api.upload<PreviewResult>("/crm/imports/fair/preview", form()));
      } else {
        const done = await api.upload<ImportResult>("/crm/imports/fair", form());
        setResult(done);
        setPreview(null);
        setFile(null);
        setInputKey((value) => value + 1);
        toast.success(done.message);
        onDone();
      }
    } catch (caught) {
      setPreview(null);
      setError(caught instanceof ApiError ? caught.message : "The file could not be processed.");
    } finally {
      setBusy(null);
    }
  }

  const change = (key: keyof typeof defaults) => (event: React.ChangeEvent<HTMLSelectElement>) => {
    setDefaults((current) => ({ ...current, [key]: event.target.value }));
    setPreview(null);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
      <Card>
        <CardHeader title="How the file name works" />
        <CardBody className="space-y-3 text-sm text-muted">
          <p>
            File name: <strong className="text-ink">JobID_Category.csv</strong>, for example{" "}
            <strong className="text-ink">20260001_High Potential.csv</strong>. All leads go to that Job ID with that category.
          </p>
          <p>The category is optional. A Category column in the file wins for its rows.</p>
          <p>
            Required columns: <strong className="text-ink">Name</strong> and <strong className="text-ink">Mobile</strong>.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Upload and check" />
        <CardBody className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Default category" value={defaults.category_id} onChange={change("category_id")} options={toOptions(lookups["lead-categories"], "No default")} />
            <Select label="Default campaign" value={defaults.campaign_id} onChange={change("campaign_id")} options={toOptions(lookups["campaigns"], "No default")} />
            <Select label="Default stage" value={defaults.stage_id} onChange={change("stage_id")} options={toOptions(lookups["lead-stages"], "New Lead")} />
            <Select
              label="If a mobile number already exists"
              value={duplicateMode}
              onChange={(event) => {
                setDuplicateMode(event.target.value);
                setPreview(null);
              }}
              options={DUPLICATE_OPTIONS}
            />
          </div>
          <FileField
            file={file}
            onChange={(next) => {
              setFile(next);
              setPreview(null);
              setResult(null);
              setError(null);
            }}
            accept=".csv"
            label="Lead fair CSV file"
            helper=".csv file"
            inputKey={inputKey}
          />
          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          {preview && <PreviewCard preview={preview} fair />}
          {result && <ResultCard result={result} />}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" disabled={!file} loading={busy === "preview"} onClick={() => void run("preview")} leftIcon={<FileText className="h-4 w-4" aria-hidden="true" />}>
              Check file
            </Button>
            <Button disabled={!file || !preview || preview.would_import === 0} loading={busy === "import"} leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />} onClick={() => void run("import")}>
              Import leads
            </Button>
          </div>
          {!preview && file && <p className="text-right text-xs text-muted">Check the file before importing.</p>}
        </CardBody>
      </Card>
    </div>
  );
}

function ImportHistory({ reloadKey }: { reloadKey: number }) {
  const toast = useToast();
  const [rows, setRows] = useState<ImportJobRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Page<ImportJobRow>>("/crm/imports/history", { page, page_size: pageSize });
      setRows(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The import history could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  async function download(row: ImportJobRow) {
    try {
      saveBlob(await apiDownload(`/crm/imports/${row.id}/errors.xlsx`), `import-errors-${row.filename.replace(/\.[^.]+$/, "")}.xlsx`);
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The error list could not be downloaded.");
    }
  }

  const columns: DataColumn<ImportJobRow>[] = [
    {
      key: "file",
      header: "File",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.filename}</p>
          <p className="text-xs text-muted">{row.import_type === "crm_leads_fair_csv" ? "Lead fair CSV" : "Excel import"}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge tone={STATUS_TONES[row.status] ?? "neutral"}>{STATUS_LABELS[row.status] ?? row.status}</StatusBadge>,
    },
    { key: "total", header: "Rows", render: (row) => formatNumber(row.total_rows) },
    { key: "success", header: "Added", render: (row) => <span className="font-semibold text-success">{formatNumber(row.success_rows)}</span> },
    { key: "failed", header: "Errors", render: (row) => <span className={row.failed_rows ? "font-semibold text-danger" : ""}>{formatNumber(row.failed_rows)}</span> },
    { key: "skipped", header: "Skipped", render: (row) => formatNumber(row.skipped_rows) },
    { key: "by", header: "By", render: (row) => <span className="text-sm">{row.created_by_name ?? "-"}</span> },
    { key: "at", header: "When", render: (row) => <span className="whitespace-nowrap text-sm">{formatUtcDateTime(row.created_at)}</span> },
    {
      key: "errors",
      header: "Problem rows",
      render: (row) =>
        row.failed_rows + row.skipped_rows > 0 ? (
          <Button size="sm" variant="secondary" leftIcon={<Download className="h-4 w-4" aria-hidden="true" />} onClick={() => void download(row)}>
            Download
          </Button>
        ) : (
          <span className="text-sm text-muted">None</span>
        ),
    },
  ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      rowKey={(row) => row.id}
      loading={loading}
      error={error}
      onRetry={() => void load()}
      total={total}
      page={page}
      pageSize={pageSize}
      onPageChange={setPage}
      onPageSizeChange={(size) => {
        setPageSize(size);
        setPage(1);
      }}
      emptyTitle="No imports found"
      minWidthClass="min-w-[900px]"
    />
  );
}
