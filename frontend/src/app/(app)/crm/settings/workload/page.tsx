"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";

interface SettingRow {
  key: string;
  value: unknown;
}

interface Thresholds {
  amber?: number;
  red?: number;
}

interface Rules {
  upcoming_guard_hours?: number;
  min_age_days?: number;
  recent_move_days?: number;
}

export default function WorkloadSettingsPage() {
  return (
    <PermissionGate group="crm_config">
      <WorkloadSettings />
    </PermissionGate>
  );
}

function WorkloadSettings() {
  const toast = useToast();
  const { can } = useAuth();
  const canEdit = can("crm_config", "edit");

  const [thresholds, setThresholds] = useState({ amber: "15", red: "25" });
  const [upcomingDays, setUpcomingDays] = useState("7");
  const [rules, setRules] = useState({
    upcoming_guard_hours: "48",
    min_age_days: "7",
    recent_move_days: "14",
  });
  const [loadAuto, setLoadAuto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await api.get<SettingRow[]>("/crm/settings");
      const byKey = new Map(rows.map((row) => [row.key, row.value]));
      const thresholdValue = byKey.get("workload_thresholds") as Thresholds | undefined;
      if (thresholdValue) {
        setThresholds({
          amber: String(thresholdValue.amber ?? 15),
          red: String(thresholdValue.red ?? 25),
        });
      }
      const daysValue = byKey.get("workload_upcoming_days");
      if (typeof daysValue === "number") setUpcomingDays(String(daysValue));
      const rulesValue = byKey.get("workload_rebalance_rules") as Rules | undefined;
      if (rulesValue) {
        setRules({
          upcoming_guard_hours: String(rulesValue.upcoming_guard_hours ?? 48),
          min_age_days: String(rulesValue.min_age_days ?? 7),
          recent_move_days: String(rulesValue.recent_move_days ?? 14),
        });
      }
      setLoadAuto(Boolean(byKey.get("workload_auto_assign_enabled")));
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The workload settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    try {
      await api.put("/crm/settings/workload_thresholds", {
        value: { amber: Number(thresholds.amber), red: Number(thresholds.red) },
      });
      await api.put("/crm/settings/workload_upcoming_days", { value: Number(upcomingDays) });
      await api.put("/crm/settings/workload_rebalance_rules", {
        value: {
          upcoming_guard_hours: Number(rules.upcoming_guard_hours),
          min_age_days: Number(rules.min_age_days),
          recent_move_days: Number(rules.recent_move_days),
        },
      });
      await api.put("/crm/settings/workload_auto_assign_enabled", { value: loadAuto });
      toast.success("Workload settings saved.");
      await load();
    } catch (caught) {
      toast.error("Could not save", caught instanceof ApiError ? caught.message : "Please check the values and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Workload rules"
        description="Limits for the Team Workload screen, rebalancing guardrails and load-aware assignment."
        breadcrumb={[{ label: "CRM Setup", href: "/crm/settings" }, { label: "Workload rules" }]}
        actions={
          canEdit && (
            <Button loading={saving} disabled={loading} onClick={() => void save()}>
              Save settings
            </Button>
          )
        }
      />

      {error && (
        <p className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="skeleton h-56 rounded-xl" />
          <div className="skeleton h-56 rounded-xl" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Workload limits" description="Colour bands on the Team Workload screen. Load is upcoming follow-ups plus overdue leads." />
            <CardBody className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Amber from"
                type="number"
                min="1"
                step="1"
                value={thresholds.amber}
                disabled={!canEdit}
                onChange={(event) => setThresholds({ ...thresholds, amber: event.target.value })}
              />
              <Input
                label="Red from"
                type="number"
                min="2"
                step="1"
                value={thresholds.red}
                disabled={!canEdit}
                onChange={(event) => setThresholds({ ...thresholds, red: event.target.value })}
              />
              <Input
                label="Upcoming days"
                type="number"
                min="1"
                max="90"
                step="1"
                helper="Follow-ups due within this many days."
                value={upcomingDays}
                disabled={!canEdit}
                onChange={(event) => setUpcomingDays(event.target.value)}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Rebalance guardrails" description="Leads outside these limits are never moved by a rebalance." />
            <CardBody className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Upcoming guard (hours)"
                type="number"
                min="0"
                max="720"
                step="1"
                helper="Keep leads with a follow-up sooner than this."
                value={rules.upcoming_guard_hours}
                disabled={!canEdit}
                onChange={(event) => setRules({ ...rules, upcoming_guard_hours: event.target.value })}
              />
              <Input
                label="Minimum lead age (days)"
                type="number"
                min="0"
                max="365"
                step="1"
                helper="Only move leads older than this."
                value={rules.min_age_days}
                disabled={!canEdit}
                onChange={(event) => setRules({ ...rules, min_age_days: event.target.value })}
              />
              <Input
                label="Recent move window (days)"
                type="number"
                min="0"
                max="365"
                step="1"
                helper="Skip leads moved within this many days."
                value={rules.recent_move_days}
                disabled={!canEdit}
                onChange={(event) => setRules({ ...rules, recent_move_days: event.target.value })}
              />
            </CardBody>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader title="Load-aware assignment" />
            <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <Switch
                    checked={loadAuto}
                    onChange={setLoadAuto}
                    label="Pick the person with the fewest upcoming follow-ups"
                    disabled={!canEdit}
                  />
                  <span className="text-sm font-semibold text-ink">{loadAuto ? "On" : "Off"}</span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  When Facebook auto-assign is on, new leads go to the eligible person with the fewest upcoming
                  follow-ups and overdue leads instead of the highest performance score.
                </p>
              </div>
              <Link
                href="/crm/settings/auto-assign"
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border px-3.5 text-sm font-semibold text-primary hover:border-accent hover:text-accent"
              >
                Facebook auto-assign
              </Link>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
