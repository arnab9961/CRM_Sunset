"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, formatPhone } from "@/lib/format";
import type { CrmLead, Page } from "@/lib/types";

export default function JunkPage() {
  return (
    <PermissionGate group="crm">
      <JunkWorkspace />
    </PermissionGate>
  );
}

function JunkWorkspace() {
  const toast = useToast();
  const { can } = useAuth();
  const [rows, setRows] = useState<CrmLead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CrmLead | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<Page<CrmLead>>("/crm/leads", {
        status: "junk",
        include_junk: true,
        page,
        page_size: pageSize,
        search: search || undefined,
        sort: "junked_at",
        order: "desc",
      });
      setRows(data.items);
      setTotal(data.total);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Junk leads could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => {
    void load();
  }, [load]);

  async function restore(lead: CrmLead) {
    try {
      await api.post(`/crm/leads/${lead.id}/restore`, {});
      toast.success(`${lead.name} restored to the active list.`);
      void load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The lead could not be restored.");
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/crm/leads/${deleteTarget.id}`);
      toast.success("Lead deleted.");
      setDeleteTarget(null);
      void load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The lead could not be deleted.");
    } finally {
      setDeleting(false);
    }
  }

  const columns: DataColumn<CrmLead>[] = [
    {
      key: "name",
      header: "Lead",
      render: (row) => (
        <div>
          <Link href={`/crm/leads/${row.id}`} className="font-semibold text-primary hover:text-accent">
            {row.name}
          </Link>
          <p className="text-xs text-muted">
            {row.lead_code} · {formatPhone(row.mobile)}
          </p>
        </div>
      ),
    },
    {
      key: "junk_reason",
      header: "Junk reason",
      render: (row) => <span className="text-sm text-ink">{row.junk_reason ?? "No reason recorded"}</span>,
    },
    {
      key: "stage_name",
      header: "Last stage",
      render: (row) => <StatusBadge tone="accent">{row.stage_name ?? "No stage"}</StatusBadge>,
    },
    {
      key: "assigned_sr_name",
      header: "Owner",
      render: (row) => <span className="text-sm text-ink">{row.assigned_sr_name ?? "Unassigned"}</span>,
    },
    {
      key: "junked_at",
      header: "Moved to junk",
      render: (row) => (
        <div className="text-sm">
          <p className="text-ink">{row.junked_at ? formatDateTime(row.junked_at) : "Not recorded"}</p>
          <p className="text-xs text-muted">{row.junked_by_name ? `by ${row.junked_by_name}` : ""}</p>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (row) => (
        <div className="flex justify-end gap-1">
          {can("crm", "edit") && (
            <Button size="sm" variant="secondary" leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />} onClick={() => void restore(row)}>
              Restore
            </Button>
          )}
          {can("crm", "delete") && (
            <Button size="sm" variant="danger" leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />} onClick={() => setDeleteTarget(row)}>
              Delete
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Junk leads"
        description="Leads moved out of the active pipeline, with the reason, who moved them and when. Restoring returns the lead to the active list with its full history. Junk leads are hidden from normal lead lists, queues and visits."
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
        searchPlaceholder="Search junk leads…"
        emptyTitle="Junk list is empty"
        emptyMessage="Nothing here is a good sign. Leads you move to junk will appear here so you can restore them."
        minWidthClass="min-w-[820px]"
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this junk lead?"
        message={deleteTarget ? `${deleteTarget.name} will be soft-deleted. Audit history is kept.` : ""}
        confirmLabel="Delete lead"
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void remove()}
      />
    </>
  );
}
