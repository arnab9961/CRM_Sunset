"use client";

import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAssignableUsers } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";

interface Score {
  user_id: string;
  name: string;
  score: number;
  conversion_rate: number;
  follow_up_completion: number;
  open_leads: number;
}

interface Performance {
  enabled: boolean;
  weights: { conversion: number; follow_up: number; load: number };
  eligible_user_ids: string[];
  scores: Score[];
}

const pct = (value: number) => `${Math.round(value * 100)}%`;

export default function AutoAssignPage() {
  return (
    <PermissionGate group="crm_config">
      <AutoAssign />
    </PermissionGate>
  );
}

function AutoAssign() {
  const toast = useToast();
  const { can } = useAuth();
  const canEdit = can("crm_config", "edit");
  const { users } = useAssignableUsers();
  const [data, setData] = useState<Performance | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [weights, setWeights] = useState({ conversion: "0.5", follow_up: "0.3", load: "0.2" });
  const [eligible, setEligible] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await api.get<Performance>("/crm/facebook/performance");
      setData(result);
      setEnabled(result.enabled);
      setWeights({
        conversion: String(result.weights.conversion),
        follow_up: String(result.weights.follow_up),
        load: String(result.weights.load),
      });
      setEligible(result.eligible_user_ids);
      setError(null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The settings could not be loaded.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    try {
      const numbers = {
        conversion: Number(weights.conversion),
        follow_up: Number(weights.follow_up),
        load: Number(weights.load),
      };
      await api.put("/crm/settings/facebook_auto_assign_weights", { value: numbers });
      await api.put("/crm/settings/facebook_eligible_user_ids", { value: eligible });
      await api.put("/crm/settings/facebook_auto_assign_enabled", { value: enabled });
      toast.success("Auto-assign settings saved.");
      await load();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "The settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Facebook auto-assign"
        description="Choose whether new Facebook leads can be given to the best-performing salesperson automatically."
        breadcrumb={[{ label: "CRM", href: "/crm" }, { label: "Settings", href: "/crm/settings" }, { label: "Auto-assign" }]}
        actions={
          canEdit && (
            <Button loading={saving} onClick={() => void save()}>
              Save settings
            </Button>
          )
        }
      />
      {error && (
        <p className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Turn it on" description="It is off by default. When off, you pick the owner yourself when converting." />
          <CardBody className="space-y-4">
            <div className="flex items-center gap-3">
              <Switch checked={enabled} onChange={setEnabled} label="Auto-assign Facebook leads" disabled={!canEdit} />
              <span className="text-sm font-semibold text-ink">{enabled ? "On" : "Off"}</span>
            </div>
            <p className="text-sm text-muted">
              When on, converting an inbox lead without choosing a person picks the best-scoring eligible person. If nobody is eligible, the lead stays
              unassigned and CRM admins get a notification. Each choice is saved in the lead&apos;s assignment history with the score.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Conversion weight" type="number" min="0" step="0.1" value={weights.conversion} disabled={!canEdit} onChange={(event) => setWeights({ ...weights, conversion: event.target.value })} />
              <Input label="Follow-up weight" type="number" min="0" step="0.1" value={weights.follow_up} disabled={!canEdit} onChange={(event) => setWeights({ ...weights, follow_up: event.target.value })} />
              <Input label="Workload weight" type="number" min="0" step="0.1" value={weights.load} disabled={!canEdit} onChange={(event) => setWeights({ ...weights, load: event.target.value })} />
            </div>
            <p className="text-sm text-muted">
              The score looks at the last 30 days: how many assigned leads were converted or sold, how many follow-ups were done on time, and how few open
              leads the person already has. Bigger weight means that part matters more.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Who can receive leads" description="Only ticked people are considered. If none are ticked, nobody is eligible." />
          <CardBody>
            <div className="max-h-72 overflow-y-auto rounded-lg border border-border p-2">
              {users.map((person) => (
                <Checkbox
                  key={person.id}
                  label={person.team_name ? `${person.name} (${person.team_name})` : person.name}
                  checked={eligible.includes(person.id)}
                  disabled={!canEdit}
                  onChange={() =>
                    setEligible((current) => (current.includes(person.id) ? current.filter((id) => id !== person.id) : [...current, person.id]))
                  }
                />
              ))}
            </div>
          </CardBody>
        </Card>
      </div>

      <h2 className="mb-3 mt-6 text-base font-semibold text-ink">Current scores (saved settings)</h2>
      {data && data.scores.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-background text-muted">
              <tr>
                <th className="px-3 py-2">Person</th>
                <th className="px-3 py-2">Score</th>
                <th className="px-3 py-2">Conversion</th>
                <th className="px-3 py-2">Follow-ups on time</th>
                <th className="px-3 py-2">Open leads</th>
              </tr>
            </thead>
            <tbody>
              {data.scores.map((row) => (
                <tr key={row.user_id} className="border-t border-border">
                  <td className="px-3 py-2 font-semibold text-ink">{row.name}</td>
                  <td className="px-3 py-2">{row.score.toFixed(2)}</td>
                  <td className="px-3 py-2">{pct(row.conversion_rate)}</td>
                  <td className="px-3 py-2">{pct(row.follow_up_completion)}</td>
                  <td className="px-3 py-2">{row.open_leads}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No eligible people yet" message="Tick people above and save to see their scores." />
      )}
    </>
  );
}
