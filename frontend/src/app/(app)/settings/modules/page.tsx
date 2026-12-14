"use client";

import { Blocks, Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import type { AppModule } from "@/lib/types";

function ModulesContent() {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const [modules, setModules] = useState<AppModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingCode, setSavingCode] = useState<string | null>(null);

  const canEdit = can("settings", "edit");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<AppModule[]>("/modules");
      setModules(data);
    } catch (caught) {
      setLoadError(caught instanceof ApiError ? caught.message : "Could not load modules. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(module: AppModule, next: boolean) {
    if (!canEdit) return;
    const previous = modules;
    setSavingCode(module.code);
    setModules((current) =>
      current.map((row) => (row.code === module.code ? { ...row, is_enabled: next } : row)),
    );
    try {
      const updated = await api.patch<AppModule>(`/modules/${module.code}`, { is_enabled: next });
      setModules((current) =>
        current.map((row) => (row.code === module.code ? updated : row)),
      );
      success(`${module.name} ${next ? "enabled" : "disabled"}`);
    } catch (caught) {
      setModules(previous);
      toastError("Could not update module", caught instanceof ApiError ? caught.message : "Please try again.");
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Modules"
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Modules" }]}
        actions={
          <Button variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />} onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {loadError ? (
        <Card>
          <CardBody className="flex flex-col items-start gap-3">
            <p className="text-sm font-semibold text-danger">Could not load modules.</p>
            <p className="text-sm text-muted">{loadError}</p>
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              Try again
            </Button>
          </CardBody>
        </Card>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading modules">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index}>
              <CardBody className="space-y-3">
                <div className="skeleton h-5 w-1/2" />
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-7 w-14" />
              </CardBody>
            </Card>
          ))}
        </div>
      ) : modules.length === 0 ? (
        <Card>
          <CardBody className="flex flex-col items-center py-10 text-center">
            <Blocks className="h-8 w-8 text-muted" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-ink">No modules configured</p>
                      </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => (
            <Card key={module.code} className="flex flex-col">
              <CardBody className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-card font-semibold text-ink">{module.name}</h2>
                      <StatusBadge tone={module.is_enabled ? "success" : "neutral"}>
                        {module.is_enabled ? "Enabled" : "Disabled"}
                      </StatusBadge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">Code: {module.code}</p>
                  </div>
                  {savingCode === module.code ? (
                    <Loader2 className="h-5 w-5 shrink-0 animate-spin text-accent" aria-label="Saving" />
                  ) : (
                    <Switch
                      checked={module.is_enabled}
                      label={`${module.is_enabled ? "Disable" : "Enable"} ${module.name}`}
                      disabled={!canEdit || savingCode !== null}
                      onChange={(next) => void toggle(module, next)}
                    />
                  )}
                </div>
                {module.description && <p className="mt-2 text-sm text-muted">{module.description}</p>}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

export default function ModulesPage() {
  return (
    <PermissionGate group="settings">
      <ModulesContent />
    </PermissionGate>
  );
}
