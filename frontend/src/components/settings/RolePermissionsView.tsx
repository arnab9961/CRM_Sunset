"use client";

import { ArrowLeft, Info, Loader2, RefreshCw, Save, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { PermissionCheckbox } from "@/components/ui/Checkbox";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { PermissionMatrix, PermissionRow, Role } from "@/lib/types";

type RowState = PermissionRow;

export function RolePermissionsView({ roleId }: { roleId: string }) {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const [role, setRole] = useState<Role | null>(null);
  const [matrix, setMatrix] = useState<PermissionMatrix | null>(null);
  const [rows, setRows] = useState<RowState[]>([]);
  const [initialRows, setInitialRows] = useState<RowState[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const canEdit = can("roles_permissions", "edit");
  const isSuperAdmin = role?.slug === "super_admin";
  const locked = !canEdit || isSuperAdmin;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [matrixData, roles] = await Promise.all([
        api.get<PermissionMatrix>(`/roles/${roleId}/permissions`),
        api.get<Role[]>("/roles").catch(() => [] as Role[]),
      ]);
      setMatrix(matrixData);
      setRole(roles.find((item) => item.id === roleId) ?? null);
      setRows(matrixData.permissions);
      setInitialRows(matrixData.permissions);
    } catch (caught) {
      setLoadError(caught instanceof ApiError ? caught.message : "Could not load permissions. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [roleId]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const groupsById = useMemo(() => {
    const map = new Map<string, PermissionMatrix["groups"][number]>();
    for (const group of matrix?.groups ?? []) map.set(group.id, group);
    return map;
  }, [matrix]);

  function toggle(groupId: string, action: keyof Omit<RowState, "group_id">, checked: boolean) {
    if (locked) return;
    setRows((current) =>
      current.map((row) => {
        if (row.group_id !== groupId) return row;
        const next = { ...row, [action]: checked };
        if (action === "view_all" && checked) next.view = true;
        if (action === "view" && !checked) {
          next.view_all = false;
          next.edit = false;
          next.delete = false;
        }
        if ((action === "edit" || action === "delete") && checked) next.view = true;
        return next;
      }),
    );
  }

  const dirty = useMemo(
    () => JSON.stringify(rows) !== JSON.stringify(initialRows),
    [rows, initialRows],
  );

  async function save() {
    setSaving(true);
    try {
      const updated = await api.put<PermissionMatrix>(`/roles/${roleId}/permissions`, {
        permissions: rows.map((row) => ({
          group_id: row.group_id,
          view_all: row.view_all,
          view: row.view,
          edit: row.edit,
          delete: row.delete,
        })),
      });
      setMatrix(updated);
      setRows(updated.permissions);
      setInitialRows(updated.permissions);
      success("Permissions saved", "The new access rules apply to this role immediately.");
    } catch (caught) {
      toastError("Could not save permissions", caught instanceof ApiError ? caught.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const title = role?.name ? `${role.name} permissions` : "Role permissions";

  return (
    <>
      <PageHeader
        title={title}
        description="Choose what this role can do in each module. View All means the person can see every record, not only their own."
        badge={
          role?.is_system ? <StatusBadge tone="info">Built-in role</StatusBadge> : undefined
        }
        breadcrumb={[
          { label: "Settings", href: "/settings" },
          { label: "Roles & Permissions", href: "/settings/roles" },
          { label: role?.name ?? "Permissions" },
        ]}
        actions={
          <>
            <Link
              href="/settings/roles"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-semibold text-ink hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to roles
            </Link>
            <Button
              variant="secondary"
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setReloadKey((current) => current + 1)}
            >
              Reload
            </Button>
            {!locked && (
              <Button
                leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}
                loading={saving}
                disabled={!dirty}
                onClick={() => void save()}
              >
                Save permissions
              </Button>
            )}
          </>
        }
      />

      {isSuperAdmin && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-info/25 bg-info-soft px-4 py-3 text-sm text-info">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <span className="font-semibold">Super Admin always has full access.</span>{" "}
            This matrix is shown for reference and cannot be restricted.
          </p>
        </div>
      )}

      {!canEdit && !isSuperAdmin && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>You can view this matrix but you do not have permission to change it.</p>
        </div>
      )}

      {loadError ? (
        <Card>
          <CardBody className="flex flex-col items-start gap-3">
            <p className="text-sm font-semibold text-danger">We could not load this permission matrix.</p>
            <p className="text-sm text-muted">{loadError}</p>
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((current) => current + 1)}>
              Try again
            </Button>
          </CardBody>
        </Card>
      ) : loading ? (
        <Card>
          <CardBody className="space-y-3" aria-busy="true" aria-label="Loading permissions">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-6 w-6" />
                <div className="skeleton h-6 w-6" />
                <div className="skeleton h-6 w-6" />
                <div className="skeleton h-6 w-6" />
              </div>
            ))}
          </CardBody>
        </Card>
      ) : matrix ? (
        <Card className="overflow-hidden">
          <CardHeader
            title="Permission matrix"
            description="Checked boxes allow the action. Unchecked boxes deny it."
            action={
              dirty ? (
                <span className="rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning">
                  Unsaved changes
                </span>
              ) : undefined
            }
          />
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <caption className="sr-only">Permissions for {role?.name ?? "this role"}</caption>
              <thead>
                <tr className="border-b border-border bg-background/60">
                  <th scope="col" className="px-4 py-3 text-left text-table font-semibold text-muted">Module area</th>
                  <th scope="col" className="w-24 px-2 py-3 text-center text-table font-semibold text-muted">
                    View All
                  </th>
                  <th scope="col" className="w-20 px-2 py-3 text-center text-table font-semibold text-muted">
                    View
                  </th>
                  <th scope="col" className="w-20 px-2 py-3 text-center text-table font-semibold text-muted">
                    Edit
                  </th>
                  <th scope="col" className="w-20 px-2 py-3 text-center text-table font-semibold text-muted">
                    Delete
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const group = groupsById.get(row.group_id);
                  return (
                    <tr key={row.group_id} className="border-b border-border last:border-0 hover:bg-background/50">
                      <td className="px-4 py-2">
                        <p className="text-sm font-semibold text-ink">{group?.name ?? "Unknown group"}</p>
                        <p className="text-xs text-muted">
                          {group?.module ? group.module.replace(/_/g, " ") : "—"} · {group?.code}
                        </p>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <PermissionCheckbox
                          checked={row.view_all}
                          disabled={locked}
                          label={`${group?.name ?? "Group"}: View All`}
                          onChange={(checked) => toggle(row.group_id, "view_all", checked)}
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <PermissionCheckbox
                          checked={row.view}
                          disabled={locked}
                          label={`${group?.name ?? "Group"}: View`}
                          onChange={(checked) => toggle(row.group_id, "view", checked)}
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <PermissionCheckbox
                          checked={row.edit}
                          disabled={locked}
                          label={`${group?.name ?? "Group"}: Edit`}
                          onChange={(checked) => toggle(row.group_id, "edit", checked)}
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <PermissionCheckbox
                          checked={row.delete}
                          disabled={locked}
                          label={`${group?.name ?? "Group"}: Delete`}
                          onChange={(checked) => toggle(row.group_id, "delete", checked)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-2 border-t border-border bg-background/50 px-4 py-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-muted" aria-hidden="true" />
              Edit and Delete automatically include View. Removing View clears the row.
            </p>
            {saving && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Saving…
              </span>
            )}
          </div>
        </Card>
      ) : null}
    </>
  );
}
