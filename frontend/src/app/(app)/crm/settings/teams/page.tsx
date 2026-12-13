"use client";

import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAssignableUsers } from "@/components/crm/useCrmData";
import { Button, IconButton } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { FormModal } from "@/components/ui/FormModal";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Select } from "@/components/ui/Select";
import { booleanBadge } from "@/components/ui/StatusBadge";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import type { CrmTeam, Page } from "@/lib/types";

interface TeamForm {
  name: string;
  description: string;
  leader_user_id: string;
  member_ids: string[];
  is_active: boolean;
  sort_order: string;
}

const emptyForm: TeamForm = {
  name: "",
  description: "",
  leader_user_id: "",
  member_ids: [],
  is_active: true,
  sort_order: "0",
};

export default function CrmTeamsPage() {
  const router = useRouter();
  const { can } = useAuth();
  const { success, error: toastError, info } = useToast();
  const { users, loading: usersLoading } = useAssignableUsers();

  const [items, setItems] = useState<CrmTeam[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput, 350);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmTeam | null>(null);
  const [form, setForm] = useState<TeamForm>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CrmTeam | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canEdit = can("crm_config", "edit");
  const canDelete = can("crm_config", "delete");

  const load = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const data = await api.get<Page<CrmTeam>>("/crm/teams", {
        page,
        page_size: pageSize,
        search: search || undefined,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (caught) {
      setListError(caught instanceof ApiError ? caught.message : "Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(team: CrmTeam) {
    setEditing(team);
    setForm({
      name: team.name,
      description: team.description ?? "",
      leader_user_id: team.leader_user_id ?? "",
      member_ids: team.member_ids.filter((id) => id !== team.leader_user_id),
      is_active: team.is_active,
      sort_order: String(team.sort_order ?? 0),
    });
    setErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function toggleMember(userId: string) {
    setForm((current) => ({
      ...current,
      member_ids: current.member_ids.includes(userId)
        ? current.member_ids.filter((id) => id !== userId)
        : [...current.member_ids, userId],
    }));
  }

  async function save() {
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (form.name.trim().length < 2) nextErrors.name = "Team name must be at least 2 characters.";
    if (Number.isNaN(Number(form.sort_order))) nextErrors.sort_order = "Please enter a valid number.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      leader_user_id: form.leader_user_id || null,
      member_ids: form.member_ids.filter((id) => id !== form.leader_user_id),
      is_active: form.is_active,
      sort_order: Number(form.sort_order) || 0,
    };
    setSaving(true);
    try {
      const saved = editing
        ? await api.put<CrmTeam>(`/crm/teams/${editing.id}`, payload)
        : await api.post<CrmTeam>("/crm/teams", payload);
      success(editing ? "Team updated" : "Team added", "Your changes have been saved.");
      if (saved.warnings && saved.warnings.length > 0) {
        info("Some people were moved", saved.warnings.join(" "));
      }
      setModalOpen(false);
      setReloadKey((current) => current + 1);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setFormError(caught.message);
        setErrors(caught.fieldErrors);
      } else {
        setFormError("Could not save. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/crm/teams/${deleteTarget.id}`);
      success("Team deleted", "The team has been removed.");
      setDeleteTarget(null);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((current) => current + 1);
    } catch (caught) {
      toastError("Could not delete the team", caught instanceof ApiError ? caught.message : "Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const columns: DataColumn<CrmTeam>[] = [
    {
      key: "name",
      header: "Team",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.name}</p>
          {row.description && <p className="text-xs text-muted">{row.description}</p>}
        </div>
      ),
    },
    { key: "leader", header: "Team leader", render: (row) => row.leader_name ?? <span className="text-muted">No leader</span> },
    {
      key: "members",
      header: "Members",
      render: (row) =>
        row.member_names.length === 0 ? (
          <span className="text-muted">No members</span>
        ) : (
          <span title={row.member_names.join(", ")}>
            {row.member_names.length} · {row.member_names.slice(0, 3).join(", ")}
            {row.member_names.length > 3 ? "…" : ""}
          </span>
        ),
    },
    { key: "is_active", header: "Status", render: (row) => booleanBadge(row.is_active) },
    ...(canEdit || canDelete
      ? [
          {
            key: "__actions",
            header: "Actions",
            className: "w-24",
            render: (row: CrmTeam) => (
              <div className="flex items-center justify-end gap-1">
                {canEdit && (
                  <IconButton label="Edit team" onClick={() => openEdit(row)}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                )}
                {canDelete && (
                  <IconButton label="Delete team" variant="danger" onClick={() => setDeleteTarget(row)}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const leaderOptions = [
    { value: "", label: "No leader" },
    ...users.map((user) => ({ value: user.id, label: user.name })),
  ];

  return (
    <PermissionGate group="crm_config">
      <PageHeader
        title="Teams"
        description="Group sales people into teams. The team leader can see all of the team's leads. A person can be in one team at a time."
        breadcrumb={[
          { label: "CRM", href: "/crm" },
          { label: "Settings", href: "/crm/settings" },
          { label: "Teams" },
        ]}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
              onClick={() => router.push("/crm/settings")}
            >
              All settings
            </Button>
            {canEdit && (
              <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={openCreate}>
                Add Team
              </Button>
            )}
          </>
        }
      />

      <DataTable
        data={items}
        columns={columns}
        rowKey={(row) => row.id}
        loading={loading}
        error={listError}
        onRetry={() => setReloadKey((current) => current + 1)}
        total={total}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        search={searchInput}
        onSearch={(value) => {
          setSearchInput(value);
          setPage(1);
        }}
        searchPlaceholder="Search teams…"
        emptyTitle="No teams yet"
        emptyMessage="Add a team, choose its leader and pick the sales people who belong to it."
        emptyAction={
          canEdit ? (
            <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={openCreate}>
              Add Team
            </Button>
          ) : undefined
        }
        minWidthClass="min-w-[34rem]"
      />

      <FormModal
        open={modalOpen}
        title={editing ? "Edit Team" : "Add Team"}
        description="Fields marked * are required."
        onClose={() => setModalOpen(false)}
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        {formError && (
          <div role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger">
            {formError}
          </div>
        )}
        <div className="space-y-4">
          <Input
            label="Team name"
            required
            value={form.name}
            error={errors.name}
            placeholder="Sales Team Alpha"
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Textarea
            label="Description"
            value={form.description}
            helper="Optional."
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
          <Select
            label="Team leader"
            options={leaderOptions}
            value={form.leader_user_id}
            helper="The leader sees every lead of the team. They are added to the team automatically."
            onChange={(event) => setForm({ ...form, leader_user_id: event.target.value })}
          />
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-ink">Team members</legend>
            <p className="mb-2 text-sm text-muted">
              Only people who can use the CRM are listed. Choosing someone who is already in another team moves them here.
            </p>
            <div className="max-h-60 overflow-y-auto rounded-lg border border-border p-1.5">
              {usersLoading ? (
                <p className="p-3 text-sm text-muted">Loading people…</p>
              ) : users.length === 0 ? (
                <p className="p-3 text-sm text-muted">No CRM users found. Add users with CRM access first.</p>
              ) : (
                users
                  .filter((user) => user.id !== form.leader_user_id)
                  .map((user) => {
                    const inOther = user.team_id && user.team_id !== editing?.id;
                    return (
                      <div key={user.id} className="flex flex-wrap items-center gap-x-3 rounded px-2 hover:bg-background">
                        <Checkbox
                          label={user.name}
                          checked={form.member_ids.includes(user.id)}
                          onChange={() => toggleMember(user.id)}
                        />
                        <span className="text-xs text-muted">
                          {user.role_name}
                          {inOther ? ` · currently in ${user.team_name}` : ""}
                        </span>
                      </div>
                    );
                  })
              )}
            </div>
          </fieldset>
          <Input
            label="Display order"
            type="number"
            min={0}
            value={form.sort_order}
            error={errors.sort_order}
            helper="Smaller numbers appear first."
            onChange={(event) => setForm({ ...form, sort_order: event.target.value })}
          />
          <Checkbox
            label="Active"
            helper="Inactive teams stay in history, but their leader no longer gets team access."
            checked={form.is_active}
            onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
          />
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete team?"
        message={
          deleteTarget
            ? `This removes the team "${deleteTarget.name}" and its member list. Teams that have leads cannot be deleted; make them inactive instead.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </PermissionGate>
  );
}
