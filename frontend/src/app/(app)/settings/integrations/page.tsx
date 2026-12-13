"use client";

import {
  Check,
  Facebook,
  Info,
  KeyRound,
  Mail,
  MessageSquare,
  PlugZap,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormModal } from "@/components/ui/FormModal";
import { PasswordInput } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { IntegrationCredential } from "@/lib/types";

type ProviderKey = "sms" | "facebook" | "email";

interface CredentialField {
  key: string;
  label: string;
  helper: string;
}

interface ProviderConfig {
  provider: ProviderKey;
  name: string;
  description: string;
  icon: typeof MessageSquare;
  fields: CredentialField[];
}

const PROVIDERS: ProviderConfig[] = [
  {
    provider: "sms",
    name: "SMS gateway",
    description: "Used later for booking, payment and reminder messages.",
    icon: MessageSquare,
    fields: [
      { key: "api_key", label: "API key", helper: "Provided by your SMS gateway." },
      { key: "sender_id", label: "Sender ID", helper: "The masked name customers see." },
    ],
  },
  {
    provider: "facebook",
    name: "Facebook Lead Ads",
    description: "Used later to pull new leads from Facebook forms.",
    icon: Facebook,
    fields: [
      { key: "app_id", label: "App ID", helper: "From your Meta app settings." },
      { key: "app_secret", label: "App secret", helper: "Kept encrypted on the server." },
      { key: "page_access_token", label: "Page access token", helper: "Token for the company page." },
    ],
  },
  {
    provider: "email",
    name: "Email (SMTP)",
    description: "Used later for password reset and document emails.",
    icon: Mail,
    fields: [
      { key: "smtp_host", label: "SMTP host", helper: "For example smtp.example.com." },
      { key: "smtp_user", label: "SMTP username", helper: "Usually the sending email address." },
      { key: "smtp_password", label: "SMTP password", helper: "Kept encrypted on the server." },
      { key: "from_email", label: "From email", helper: "The address shown to recipients." },
    ],
  },
];

interface EditingField {
  provider: ProviderKey;
  field: CredentialField;
}

function IntegrationsContent() {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const [credentials, setCredentials] = useState<IntegrationCredential[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState<EditingField | null>(null);
  const [value, setValue] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ provider: ProviderKey; field: CredentialField } | null>(null);
  const [removing, setRemoving] = useState(false);

  const canEdit = can("integrations", "edit");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get<IntegrationCredential[]>("/integrations");
      setCredentials(data);
    } catch (caught) {
      setLoadError(caught instanceof ApiError ? caught.message : "Could not load integrations. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const credentialMap = useMemo(() => {
    const map = new Map<string, IntegrationCredential>();
    for (const row of credentials) map.set(`${row.provider}:${row.key_name}`, row);
    return map;
  }, [credentials]);

  function openConnect(provider: ProviderKey, field: CredentialField, existing?: IntegrationCredential) {
    setEditing({ provider, field });
    setValue("");
    setIsActive(existing?.is_active ?? true);
    setFormError(null);
  }

  async function saveCredential() {
    if (!editing) return;
    setFormError(null);
    if (!value.trim()) {
      setFormError("Enter a value to save. Existing values are never shown again.");
      return;
    }
    setSaving(true);
    try {
      await api.put<IntegrationCredential>(
        `/integrations/${editing.provider}/${editing.field.key}`,
        { value: value.trim(), is_active: isActive },
      );
      success("Credential saved", "The value is encrypted. Only a masked hint is shown from now on.");
      setEditing(null);
      setValue("");
      setReloadKey((current) => current + 1);
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : "Could not save the credential. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await api.delete(`/integrations/${removeTarget.provider}/${removeTarget.field.key}`);
      success("Credential removed", "The stored value has been deleted.");
      setRemoveTarget(null);
      setReloadKey((current) => current + 1);
    } catch (caught) {
      toastError("Could not remove credential", caught instanceof ApiError ? caught.message : "Please try again.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Integrations"
        description="SMS, Facebook and email connections. Values are encrypted and shown only as masked hints."
        breadcrumb={[{ label: "Settings", href: "/settings" }, { label: "Integrations" }]}
        actions={
          <Button variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />} onClick={() => setReloadKey((current) => current + 1)}>
            Refresh
          </Button>
        }
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-warning">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <span className="font-semibold">Nothing is connected yet.</span> You can save
          credentials now, but live SMS, Facebook lead sync and email delivery are out of
          scope for this phase. Stored values are never returned to the browser.
        </p>
      </div>

      {loadError ? (
        <Card>
          <CardBody className="flex flex-col items-start gap-3">
            <p className="text-sm font-semibold text-danger">We could not load integrations.</p>
            <p className="text-sm text-muted">{loadError}</p>
            <Button variant="secondary" size="sm" onClick={() => setReloadKey((current) => current + 1)}>
              Try again
            </Button>
          </CardBody>
        </Card>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3" aria-busy="true" aria-label="Loading integrations">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index}>
              <CardBody className="space-y-3">
                <div className="skeleton h-6 w-1/2" />
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-12 w-full" />
                <div className="skeleton h-12 w-full" />
              </CardBody>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {PROVIDERS.map((provider) => {
            const Icon = provider.icon;
            const savedCount = credentials.filter((row) => row.provider === provider.provider).length;
            return (
              <Card key={provider.provider} className="flex flex-col">
                <CardHeader
                  title={provider.name}
                  description={provider.description}
                  action={<StatusBadge tone="warning">Not connected yet</StatusBadge>}
                />
                <CardBody className="flex flex-1 flex-col">
                  <div className="mb-3 flex items-center gap-2 text-sm text-muted">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span>
                      {savedCount} of {provider.fields.length} keys saved securely
                    </span>
                  </div>

                  <ul className="space-y-2">
                    {provider.fields.map((field) => {
                      const existing = credentialMap.get(`${provider.provider}:${field.key}`);
                      return (
                        <li key={field.key} className="rounded-lg border border-border bg-background/40 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                                <KeyRound className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                                {field.label}
                              </p>
                              <p className="mt-0.5 text-xs text-muted">{field.helper}</p>
                            </div>
                            {existing ? (
                              <StatusBadge tone={existing.is_active ? "success" : "neutral"}>
                                {existing.is_active ? "Saved" : "Inactive"}
                              </StatusBadge>
                            ) : null}
                          </div>

                          {existing ? (
                            <div className="mt-2">
                              <div className="flex items-center gap-2 rounded-md bg-neutralsoft px-2.5 py-1.5">
                                <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                                <code className="truncate text-xs font-medium text-ink">{existing.masked_hint}</code>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[11px] text-muted">Updated {formatDateTime(existing.updated_at)}</p>
                                {canEdit && (
                                  <div className="flex items-center gap-1">
                                    <Button variant="secondary" size="sm" onClick={() => openConnect(provider.provider, field, existing)}>
                                      Replace
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-danger hover:bg-danger-soft"
                                      leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                                      onClick={() => setRemoveTarget({ provider: provider.provider, field })}
                                    >
                                      Remove
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <p className="text-xs font-medium text-warning">Not connected yet</p>
                              {canEdit && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<PlugZap className="h-4 w-4" aria-hidden="true" />}
                                  onClick={() => openConnect(provider.provider, field)}
                                >
                                  Connect
                                </Button>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {!canEdit && (
                    <p className="mt-3 rounded bg-neutralsoft px-2.5 py-1.5 text-xs text-muted">
                      You can view this page but cannot change credentials.
                    </p>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <FormModal
        open={Boolean(editing)}
        title={
          editing
            ? `${credentialMap.has(`${editing.provider}:${editing.field.key}`) ? "Replace" : "Connect"} ${editing.field.label}`
            : "Connect credential"
        }
        description="The value is encrypted before it is stored. You will only see a masked hint afterwards."
        onClose={() => setEditing(null)}
        size="sm"
        busy={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void saveCredential()} loading={saving}>
              Save securely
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
          <PasswordInput
            label={editing?.field.label ?? "Value"}
            helper={editing?.field.helper}
            autoComplete="off"
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <Checkbox
            label="Active credential"
            helper="Inactive credentials are kept but should not be used by a connection."
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
        </div>
      </FormModal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove credential?"
        message={
          removeTarget
            ? `This permanently deletes the saved ${removeTarget.field.label.toLowerCase()} for ${removeTarget.provider}. You cannot undo this.`
            : ""
        }
        confirmLabel="Remove"
        loading={removing}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => void confirmRemove()}
      />
    </>
  );
}

export default function IntegrationsPage() {
  return (
    <PermissionGate group="integrations">
      <IntegrationsContent />
    </PermissionGate>
  );
}
