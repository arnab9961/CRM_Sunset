"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DateInput } from "@/components/ui/DateInput";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { api, ApiError } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { smsSegments } from "@/lib/sms";

export const SMS_DISABLED_MESSAGE =
  "SMS gateway is not connected yet. Messages are saved in the queue and will not be sent.";

export type WishType = "none" | "birthday" | "anniversary";

export interface SmsTarget {
  /** Ticked rows. */
  lead_ids?: string[];
  /** Or "everyone matching these filters". */
  filters?: Record<string, unknown>;
}

interface SmsTemplate {
  id: string;
  name: string;
  trigger_key: string;
  body: string;
}

interface SmsPreview {
  recipients: number;
  without_mobile: number;
  characters: number;
  encoding: "GSM" | "Unicode";
  segments: number;
  sample_body: string;
  unknown_placeholders: string[];
}

interface SendResult {
  queued: number;
  message: string;
}

/**
 * Message editor for the SMS queue. Nothing is ever sent: confirming saves rows
 * with status "disabled" until a gateway is connected.
 */
export function SmsComposer({
  target,
  initialWish = "none",
  wishChoices = true,
  confirmFirst = false,
  onQueued,
  onError,
}: {
  target: SmsTarget;
  initialWish?: WishType;
  /** Show the birthday / anniversary picker. */
  wishChoices?: boolean;
  /** Ask "Are you sure?" before saving (used on the full SMS screen). */
  confirmFirst?: boolean;
  onQueued: (message: string, queued: number) => void;
  onError: (message: string) => void;
}) {
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [body, setBody] = useState("");
  const [wish, setWish] = useState<WishType>(initialWish);
  const [wishFrom, setWishFrom] = useState("");
  const [wishTo, setWishTo] = useState("");
  const [preview, setPreview] = useState<SmsPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const counter = useMemo(() => smsSegments(body), [body]);
  const targetKey = JSON.stringify(target);

  useEffect(() => {
    let cancelled = false;
    api
      .get<SmsTemplate[]>("/crm/sms/templates")
      .then((rows) => {
        if (!cancelled) setTemplates(rows);
      })
      .catch(() => {
        if (!cancelled) setTemplates([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function choose(id: string, list = templates) {
    setTemplateId(id);
    const found = list.find((item) => item.id === id);
    if (found) setBody(found.body);
  }

  // Picking a wish type suggests the matching template when nothing was written yet.
  useEffect(() => {
    if (wish === "none" || body.trim() || templates.length === 0) return;
    const match = templates.find((item) => item.trigger_key === wish);
    if (match) choose(match.id, templates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wish, templates]);

  const payload = useMemo(
    () => ({
      lead_ids: target.lead_ids ?? [],
      filters: target.lead_ids && target.lead_ids.length > 0 ? null : (target.filters ?? null),
      template_id: templateId || null,
      body: body.trim() || " ",
      wish_type: wish,
      wish_date_from: wish !== "none" && wishFrom ? wishFrom : null,
      wish_date_to: wish !== "none" && wishTo ? wishTo : null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [targetKey, templateId, body, wish, wishFrom, wishTo],
  );

  // Ask the server who would receive this, after the person stops typing.
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .post<SmsPreview>("/crm/sms/preview", payload)
        .then((result) => {
          if (cancelled) return;
          setPreview(result);
          setPreviewError(null);
        })
        .catch((caught) => {
          if (cancelled) return;
          setPreview(null);
          setPreviewError(caught instanceof ApiError ? caught.message : "The recipient count could not be loaded.");
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [payload]);

  async function save() {
    setBusy(true);
    try {
      const result = await api.post<SendResult>("/crm/sms/send", { ...payload, body: body.trim() });
      setConfirmOpen(false);
      onQueued(
        result.queued === 0
          ? `No SMS was saved because no lead matches. ${result.message}`
          : `${formatNumber(result.queued)} SMS saved in the queue. ${result.message}`,
        result.queued,
      );
    } catch (caught) {
      setConfirmOpen(false);
      onError(caught instanceof ApiError ? caught.message : "The SMS could not be saved to the queue.");
    } finally {
      setBusy(false);
    }
  }

  const recipients = preview?.recipients ?? 0;
  const canSave = body.trim().length > 0 && recipients > 0 && !previewError;

  return (
    <div className="space-y-3">
      <p
        className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning"
        role="note"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        Not connected yet. {SMS_DISABLED_MESSAGE}
      </p>

      {wishChoices && (
        <>
          <Select
            label="Occasion wish"
            value={wish}
            onChange={(event) => setWish(event.target.value as WishType)}
            options={[
              { value: "none", label: "No - send to everyone chosen" },
              { value: "birthday", label: "Birthday wish" },
              { value: "anniversary", label: "Anniversary wish" },
            ]}
            helper="A wish only reaches leads whose birthday or anniversary falls in the dates below (the year is ignored)."
          />
          {wish !== "none" && (
            <div className="grid grid-cols-2 gap-2">
              <DateInput
                label="From date"
                value={wishFrom}
                onChange={(event) => setWishFrom(event.target.value)}
                helper="Leave empty for today."
              />
              <DateInput
                label="To date"
                value={wishTo}
                onChange={(event) => setWishTo(event.target.value)}
                helper="Leave empty for the same day."
              />
            </div>
          )}
        </>
      )}

      <Select
        label="Template"
        value={templateId}
        onChange={(event) => (event.target.value ? choose(event.target.value) : setTemplateId(""))}
        options={[{ value: "", label: "Write my own message" }, ...templates.map((item) => ({ value: item.id, label: item.name }))]}
        helper="Picking a template fills the message. You can still edit it."
      />
      <Textarea
        label="Message"
        rows={4}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        helper="Placeholders such as {customer_name}, {project_name}, {lead_code}, {company_name} and {date} are filled in for each person."
      />
      <p className="text-sm text-muted" aria-live="polite">
        {counter.length} characters · {counter.segments} SMS part(s) · {counter.unicode ? "Unicode (Bangla) text: 70 per part, 67 when split" : "Standard text: 160 per part, 153 when split"}
      </p>
      {preview && preview.unknown_placeholders.length > 0 && (
        <p className="text-sm text-warning">
          These placeholders are not recognised and will be sent as written: {preview.unknown_placeholders.map((token) => `{${token}}`).join(", ")}
        </p>
      )}

      <div className="rounded-lg border border-border bg-background p-3" aria-live="polite">
        {previewError ? (
          <p className="text-sm text-danger">{previewError}</p>
        ) : preview ? (
          <>
            <p className="text-sm font-semibold text-ink">
              {formatNumber(preview.recipients)} recipient{preview.recipients === 1 ? "" : "s"}
              {preview.without_mobile > 0 && ` (${preview.without_mobile} without a mobile number are left out)`}
            </p>
            {preview.recipients > 0 && body.trim() && (
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted">Example: {preview.sample_body}</p>
            )}
            {preview.recipients === 0 && (
              <p className="mt-1 text-sm text-muted">
                {wish === "none" ? "No leads match yet." : "No lead has a matching birthday or anniversary in these dates."}
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">Counting recipients…</p>
        )}
      </div>

      <div className="flex justify-end">
        <Button
          loading={busy}
          disabled={!canSave}
          onClick={() => (confirmFirst ? setConfirmOpen(true) : void save())}
          leftIcon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        >
          Save to SMS queue
        </Button>
      </div>

      {confirmFirst && (
        <ConfirmDialog
          open={confirmOpen}
          title="Save these messages to the queue?"
          message={`${formatNumber(recipients)} message(s) will be saved with status Disabled. ${SMS_DISABLED_MESSAGE}`}
          confirmLabel="Save to queue"
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => void save()}
          loading={busy}
        />
      )}
    </div>
  );
}
