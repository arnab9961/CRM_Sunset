"use client";

import { AlertTriangle, ArrowRightLeft, Pencil, Settings2, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { toOptions, useAssignableUsers, useCrmLookups, userOptions } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { FormModal } from "@/components/ui/FormModal";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { formatUtcDateTime } from "@/lib/format";
import type { Page } from "@/lib/types";

interface FbRow {
  id: string;
  name: string;
  mobile: string | null;
  email: string | null;
  project_name: string | null;
  campaign_name: string | null;
  form_id: string | null;
  remarks: string | null;
  received_at: string;
  duplicate_flag: boolean;
  converted: boolean;
  converted_lead_id: string | null;
  assigned_user_name: string | null;
  assignment_note: string | null;
  is_test: boolean;
  needs_mobile: boolean;
}

interface FbStatus {
  connected: boolean;
  has_verify_token: boolean;
  has_app_secret: boolean;
  webhook_path: string;
  message: string;
}

export default function FacebookPage() {
  return (
    <PermissionGate group="crm_facebook">
      <FacebookInbox />
    </PermissionGate>
  );
}

function FacebookInbox() {
  const toast = useToast();
  const { can } = useAuth();
  const canEdit = can("crm_facebook", "edit");
  const canDelete = can("crm_facebook", "delete");
  const { users } = useAssignableUsers();
  const { lookups } = useCrmLookups();
  const [status, setStatus] = useState<FbStatus | null>(null);
  const [tab, setTab] = useState("waiting");
  const [campaignId, setCampaignId] = useState("");
  const [rows, setRows] = useState<FbRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [convertRow, setConvertRow] = useState<FbRow | null>(null);
  const [editRow, setEditRow] = useState<FbRow | null>(null);
  const [transferRow, setTransferRow] = useState<FbRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<FbRow | null>(null);
  const [testOpen, setTestOpen] = useState(false);

  useEffect(() => {
    api
      .get<FbStatus>("/crm/facebook/status")
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query: Record<string, string | number | boolean> = { page, page_size: pageSize };
      if (tab === "waiting") query.converted = false;
      if (tab === "converted") query.converted = true;
      if (tab === "duplicates") {
        query.duplicate = true;
        query.converted = false;
      }
      if (campaignId) query.campaign_id = campaignId;
      if (search.trim()) query.search = search.trim();
      const data = await api.get<Page<FbRow>>("/crm/facebook/inbox", query);
      setRows(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The Facebook inbox could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [campaignId, page, pageSize, search, tab]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  const columns: DataColumn<FbRow>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">
            {row.name} {row.is_test && <StatusBadge tone="info">TEST</StatusBadge>}
          </p>
          <p className="text-xs text-muted">{row.email ?? "No email"}</p>
        </div>
      ),
    },
    {
      key: "mobile",
      header: "Mobile",
      render: (row) =>
        row.mobile ? <span className="text-sm">{row.mobile}</span> : <StatusBadge tone="danger">Mobile missing</StatusBadge>,
    },
    { key: "project", header: "Project", render: (row) => <span className="text-sm">{row.project_name ?? "-"}</span> },
    {
      key: "campaign",
      header: "Campaign / form",
      render: (row) => (
        <div className="text-sm">
          <p>{row.campaign_name ?? "No campaign matched"}</p>
          <p className="text-xs text-muted">{row.form_id ? `Form ${row.form_id}` : "No form id"}</p>
        </div>
      ),
    },
    {
      key: "remarks",
      header: "Remarks",
      render: (row) => <p className="max-w-xs whitespace-pre-wrap text-sm text-muted">{row.remarks ?? "-"}</p>,
    },
    { key: "received", header: "Received", render: (row) => <span className="whitespace-nowrap text-sm">{formatUtcDateTime(row.received_at)}</span> },
    {
      key: "flags",
      header: "Review",
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.duplicate_flag && <StatusBadge tone="warning">Possible duplicate</StatusBadge>}
          {row.converted ? (
            row.converted_lead_id ? (
              <Link href={`/crm/leads/${row.converted_lead_id}`}>
                <StatusBadge tone="success">Converted</StatusBadge>
              </Link>
            ) : (
              <StatusBadge tone="success">Converted</StatusBadge>
            )
          ) : (
            <StatusBadge tone="neutral">Waiting</StatusBadge>
          )}
          {row.assigned_user_name && !row.converted && <StatusBadge tone="info">{`For ${row.assigned_user_name}`}</StatusBadge>}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) =>
        row.converted || !canEdit ? null : (
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />} onClick={() => setConvertRow(row)}>
              Convert
            </Button>
            <Button size="sm" variant="secondary" aria-label={`Edit ${row.name}`} onClick={() => setEditRow(row)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="sm" variant="secondary" aria-label={`Transfer ${row.name} to a reviewer`} onClick={() => setTransferRow(row)}>
              <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            {canDelete && (
              <Button size="sm" variant="secondary" aria-label={`Delete ${row.name}`} onClick={() => setDeleteRow(row)}>
                <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
              </Button>
            )}
          </div>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Facebook inbox"
        description="Leads from Facebook wait here for a person to check them before they become CRM leads."
        breadcrumb={[{ label: "CRM", href: "/crm" }, { label: "Facebook inbox" }]}
        actions={
          <>
            <Link href="/crm/settings/auto-assign">
              <Button variant="secondary" leftIcon={<Settings2 className="h-4 w-4" aria-hidden="true" />}>
                Auto-assign settings
              </Button>
            </Link>
            {canEdit && (
              <Button variant="secondary" onClick={() => setTestOpen(true)}>
                Add TEST lead
              </Button>
            )}
          </>
        }
      />

      <div
        className={`mb-4 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${status?.connected ? "border-info/30 bg-info-soft text-info" : "border-warning/30 bg-warning-soft text-warning"}`}
        role="note"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">{status?.connected ? "Credentials saved" : "Not connected yet"}</p>
          <p>
            {status?.message ??
              "Not connected yet. New Facebook leads will not arrive until Facebook is set up in Settings > Integrations."}
          </p>
          {status && (
            <p className="mt-1 text-xs">
              Verify token: {status.has_verify_token ? "saved" : "missing"} · App secret: {status.has_app_secret ? "saved" : "missing"} · Webhook address:{" "}
              <code>{status.webhook_path}</code>
            </p>
          )}
          <p className="mt-1 text-xs">
            Leads are never created from unsigned requests. Rows marked TEST were added by a person to practise and did not come from Facebook.
          </p>
        </div>
      </div>

      <Tabs
        ariaLabel="Inbox views"
        value={tab}
        onChange={(key) => {
          setTab(key);
          setPage(1);
        }}
        className="mb-3"
        items={[
          { key: "waiting", label: "Waiting for review" },
          { key: "duplicates", label: "Possible duplicates" },
          { key: "converted", label: "Converted" },
          { key: "all", label: "All" },
        ]}
      />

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
        search={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search name, mobile, email, project or form"
        toolbarExtra={
          <Select
            aria-label="Campaign"
            value={campaignId}
            onChange={(event) => {
              setCampaignId(event.target.value);
              setPage(1);
            }}
            options={toOptions(lookups["campaigns"], "All campaigns")}
          />
        }
        emptyTitle="Nothing to review"
        emptyMessage={
          status?.connected
            ? "New Facebook leads will appear here as soon as they arrive."
            : "Facebook is not connected yet, so no leads can arrive. Once it is connected, new leads will wait here for review."
        }
        minWidthClass="min-w-[1100px]"
      />

      <ConvertDialog
        row={convertRow}
        users={users}
        onClose={() => setConvertRow(null)}
        onDone={(message) => {
          toast.success(message);
          setConvertRow(null);
          void load();
        }}
      />
      <EditDialog
        row={editRow}
        onClose={() => setEditRow(null)}
        onDone={() => {
          toast.success("Facebook lead updated.");
          setEditRow(null);
          void load();
        }}
      />
      <TransferDialog
        row={transferRow}
        users={users}
        onClose={() => setTransferRow(null)}
        onDone={(message) => {
          toast.success(message);
          setTransferRow(null);
          void load();
        }}
      />
      <TestDialog
        open={testOpen}
        onClose={() => setTestOpen(false)}
        onDone={() => {
          toast.info("A TEST lead was added. It did not come from Facebook.");
          setTestOpen(false);
          void load();
        }}
      />
      <ConfirmDialog
        open={deleteRow !== null}
        title="Remove this Facebook lead?"
        message={`${deleteRow?.name ?? "This lead"} will be removed from the inbox. This does not touch any CRM lead.`}
        confirmLabel="Remove"
        onClose={() => setDeleteRow(null)}
        onConfirm={() => {
          const target = deleteRow;
          if (!target) return;
          api
            .delete<{ message: string }>(`/crm/facebook/inbox/${target.id}`)
            .then((result) => {
              toast.success(result.message);
              setDeleteRow(null);
              void load();
            })
            .catch((caught) => toast.error(caught instanceof ApiError ? caught.message : "The lead could not be removed."));
        }}
      />
    </>
  );
}

function ConvertDialog({
  row,
  users,
  onClose,
  onDone,
}: {
  row: FbRow | null;
  users: ReturnType<typeof useAssignableUsers>["users"];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [mode, setMode] = useState("user");
  const [userId, setUserId] = useState("");
  const [mobile, setMobile] = useState("");
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode("user");
    setUserId("");
    setMobile("");
    setAllowDuplicate(false);
    setDuplicateWarning(null);
    setError(null);
  }, [row?.id]);

  if (!row) return null;
  const needsMobile = row.needs_mobile;

  async function submit() {
    if (!row) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ message: string; lead_code: string }>(`/crm/facebook/inbox/${row.id}/convert`, {
        mode,
        assigned_user_id: mode === "user" ? userId : null,
        allow_duplicate: allowDuplicate,
        mobile: needsMobile ? mobile : null,
      });
      onDone(`${result.message} (${result.lead_code})`);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "duplicate_mobile") {
        setDuplicateWarning(caught.message);
        setAllowDuplicate(false);
      } else {
        setError(caught instanceof ApiError ? caught.message : "The lead could not be converted.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      open
      title="Convert to CRM lead"
      description={`${row.name} will become a lead with source Facebook${row.campaign_name ? ` and campaign ${row.campaign_name}` : ""}.`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={(mode === "user" && !userId) || (needsMobile && !mobile.trim()) || (duplicateWarning !== null && !allowDuplicate)}
            onClick={() => void submit()}
          >
            Convert
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {needsMobile && (
          <Input
            label="Mobile number"
            required
            value={mobile}
            onChange={(event) => setMobile(event.target.value)}
            placeholder="01XXXXXXXXX"
            helper="This lead came without a usable mobile number. Ask for one before converting. A made-up number is never used."
          />
        )}
        <Select
          label="Who should get this lead?"
          value={mode}
          onChange={(event) => setMode(event.target.value)}
          options={[
            { value: "user", label: "Choose a person" },
            { value: "auto", label: "Pick automatically by performance" },
            { value: "unassigned", label: "Leave unassigned for now" },
          ]}
          helper={
            mode === "auto"
              ? "Uses the last 30 days of conversion, follow-up completion and open workload for the eligible people in Auto-assign settings. If nobody is eligible, the lead stays unassigned and CRM admins are notified."
              : undefined
          }
        />
        {mode === "user" && (
          <Select label="Assign to" value={userId} onChange={(event) => setUserId(event.target.value)} options={userOptions(users, "Choose a user")} />
        )}
        {duplicateWarning && (
          <div className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning" role="alert">
            <p>{duplicateWarning}</p>
            <Checkbox label="Convert anyway" checked={allowDuplicate} onChange={() => setAllowDuplicate((value) => !value)} />
          </div>
        )}
        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </FormModal>
  );
}

function EditDialog({ row, onClose, onDone }: { row: FbRow | null; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ name: "", mobile: "", email: "", project_name: "", remarks: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (row) {
      setForm({ name: row.name, mobile: row.mobile ?? "", email: row.email ?? "", project_name: row.project_name ?? "", remarks: row.remarks ?? "" });
      setError(null);
    }
  }, [row]);

  if (!row) return null;

  async function submit() {
    if (!row) return;
    setBusy(true);
    setError(null);
    try {
      await api.put(`/crm/facebook/inbox/${row.id}`, form);
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The changes could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      open
      title="Fix Facebook lead details"
      description="Correct the details before converting. Duplicates are checked again when you save."
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => void submit()}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <Input label="Mobile" value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} placeholder="01XXXXXXXXX" />
        <Input label="Email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        <Input label="Project" value={form.project_name} onChange={(event) => setForm({ ...form, project_name: event.target.value })} helper="If it matches a project name in CRM Settings it is linked automatically." />
        <Textarea label="Remarks" rows={3} value={form.remarks} onChange={(event) => setForm({ ...form, remarks: event.target.value })} />
        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </FormModal>
  );
}

function TransferDialog({
  row,
  users,
  onClose,
  onDone,
}: {
  row: FbRow | null;
  users: ReturnType<typeof useAssignableUsers>["users"];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [userId, setUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setUserId("");
    setError(null);
  }, [row?.id]);

  if (!row) return null;

  async function submit() {
    if (!row) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ message: string }>(`/crm/facebook/inbox/${row.id}/transfer`, { assigned_user_id: userId });
      onDone(result.message);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The lead could not be transferred.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      open
      title="Send to a reviewer"
      description={`Choose who should review and convert ${row.name}. They become the suggested owner when the lead is converted.`}
      onClose={onClose}
      busy={busy}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} disabled={!userId} onClick={() => void submit()}>
            Transfer
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select label="Reviewer" value={userId} onChange={(event) => setUserId(event.target.value)} options={userOptions(users, "Choose a user")} />
        {error && (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </FormModal>
  );
}

function TestDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ name: "", mobile: "", form_id: "", project: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm({ name: "", mobile: "", form_id: "", project: "" });
      setError(null);
    }
  }, [open]);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api.post("/crm/facebook/inbox/test", {
        name: form.name,
        mobile: form.mobile || null,
        form_id: form.form_id || null,
        project: form.project || null,
      });
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The test lead could not be added.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      open={open}
      title="Add a TEST lead"
      description="For practising only. This row is marked TEST, is not from Facebook and sends no notification."
      onClose={onClose}
      busy={busy}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} disabled={form.name.trim().length < 2} onClick={() => void submit()}>
            Add TEST lead
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <Input label="Mobile" value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} placeholder="01XXXXXXXXX" />
        <Input label="Facebook form id" value={form.form_id} onChange={(event) => setForm({ ...form, form_id: event.target.value })} helper="Matches the campaign that has this Form ID." />
        <Input label="Project" value={form.project} onChange={(event) => setForm({ ...form, project: event.target.value })} />
        {error && (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </FormModal>
  );
}
