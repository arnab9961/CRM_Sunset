"use client";

import { Pencil, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormModal } from "@/components/ui/FormModal";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Role } from "@/lib/types";

function RolesContent() {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canEdit = can("roles_permissions", "edit");
  const canDelete = can("roles_permissions", "delete");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<Role[]>("/roles");
      setRoles(data);
    } catch (caught) {
      setLoadError(caught instanceof ApiError ? caught.message : "Could not load roles. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  function openCreate() {
    setEditing(null);
    setName("");
    setSlug("");
    setDescription("");
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(role: Role) {
    setEditing(role);
    setName(role.name);
    setSlug(role.slug);
    setDescription(role.description ?? "");
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function validate() {
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = "Role name must be at least 2 characters.";
    if (!/^[a-z0-9_]+$/.test(slug.trim())) {
      errors.slug = "Use lowercase letters, numbers and underscores only.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function save() {
    setFormError(null);
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim() || null,
      };
      if (editing) {
        await api.put<Role>(`/roles/${editing.id}`, payload);
        success("Role updated", "The role details have been saved.");
      } else {
        await api.post<Role>("/roles", payload);
        success("Role added", "Now choose the permissions for this role.");
      }
      setModalOpen(false);
      setReloadKey((current) => current + 1);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setFormError(caught.message);
        setFieldErrors(caught.fieldErrors);
      } else {
        setFormError("Could not save the role. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/roles/${deleteTarget.id}`);
      success("Role deleted", "The role has been removed.");
      setDeleteTarget(null);
      setReloadKey((current) => current + 1);
    } catch (caught) {
      toastError("Could not delete role", caught instanceof ApiError ? caught.message : "Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Roles & Permissions"
        description="Roles decide what each person can see and change. Open a role to set View All, View, Edit and Delete for every module."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Roles & Permissions" }]}
        actions={
          <>
            <Button variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />} onClick={() => setReloadKey((current) => current + 1)}>
              Refresh
            </Button>
            {canEdit && (
              <Button leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={openCreate}>
                Add role
              </Button>
            )}
          </>
        }
      />

      {loadError ? (
        <Card>
          <CardBody className="flex flex-col items-start gap-3">
            <p className="text-sm font-semibold text-danger">We could not load roles.</p>
            <p className="text-sm text-muted">{loadError}</p>
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((current) => current + 1)}>
              Try again
            </Button>
          </CardBody>
        </Card>
      ) : loading ? (
        <Card>
          <CardBody className="space-y-3" aria-busy="true" aria-label="Loading roles">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <div className="skeleton h-4 w-1/4" />
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-4 w-20" />
              </div>
            ))}
          </CardBody>
        </Card>
      ) : roles.length === 0 ? (
        <Card>
          <EmptyState
            title="No roles yet"
            message="Add a role and choose its permissions."
            icon={<ShieldCheck className="h-7 w-7" aria-hidden="true" />}
            action={canEdit ? <Button onClick={openCreate}>Add role</Button> : undefined}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <caption className="sr-only">Roles list</caption>
              <thead>
                <tr className="border-b border-border bg-background/60">
                  <th scope="col" className="px-4 py-3 text-left text-table font-semibold text-muted">Role</th>
                  <th scope="col" className="px-4 py-3 text-left text-table font-semibold text-muted">Key</th>
                  <th scope="col" className="px-4 py-3 text-left text-table font-semibold text-muted">Description</th>
                  <th scope="col" className="px-4 py-3 text-left text-table font-semibold text-muted">Type</th>
                  <th scope="col" className="px-4 py-3 text-left text-table font-semibold text-muted">Added</th>
                  <th scope="col" className="px-4 py-3 text-right text-table font-semibold text-muted">Actions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => (
                  <tr key={role.id} className="border-b border-border last:border-0 hover:bg-background/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{role.name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-neutralsoft px-1.5 py-0.5 text-xs text-muted">{role.slug}</code>
                    </td>
                    <td className="max-w-[280px] px-4 py-3 text-sm text-muted">{role.description ?? "—"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={role.is_system ? "info" : "neutral"}>
                        {role.is_system ? "Built-in" : "Custom"}
                      </StatusBadge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-muted">{formatDate(role.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/settings/roles/${role.id}`}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          Permissions
                        </Link>
                        {canEdit && (
                          <IconButton label={`Edit ${role.name}`} onClick={() => openEdit(role)}>
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </IconButton>
                        )}
                        {canDelete && !role.is_system && (
                          <IconButton label={`Delete ${role.name}`} variant="danger" onClick={() => setDeleteTarget(role)}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </IconButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <FormModal
        open={modalOpen}
        title={editing ? "Edit role" : "Add role"}
        description={
          editing
            ? "Update the role name or description. The permission matrix is changed from the Permissions screen."
            : "Create a role first, then open its permission matrix."
        }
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
            label="Role name"
            required
            value={name}
            error={fieldErrors.name}
            placeholder="Sales Manager"
            onChange={(event) => setName(event.target.value)}
          />
          <Input
            label="Role key"
            required
            value={slug}
            error={fieldErrors.slug}
            helper="Lowercase letters, numbers and underscores. For example sales_manager."
            placeholder="sales_manager"
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
          />
          <Textarea
            label="Description"
            value={description}
            placeholder="What this role is responsible for."
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete role?"
        message={
          deleteTarget
            ? `This will permanently remove the role “${deleteTarget.name}”. Roles assigned to users cannot be deleted.`
            : ""
        }
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}

export default function RolesPage() {
  return (
    <PermissionGate group="roles_permissions">
      <RolesContent />
    </PermissionGate>
  );
}
