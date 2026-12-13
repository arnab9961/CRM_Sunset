"use client";

import { useMemo, useState } from "react";

import { toOptions, useCrmLookups } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { FormModal } from "@/components/ui/FormModal";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import type { StatusTone } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { datetimeLocalValue, formatDate } from "@/lib/format";
import type { CrmVisit } from "@/lib/types";

export function visitStatus(visit: CrmVisit): "Scheduled" | "Visited" | "Cancelled" | "Missed" {
  return visit.status ?? (visit.visit_status_name as "Scheduled" | "Visited" | "Cancelled" | "Missed") ?? "Scheduled";
}

export function visitTone(visit: CrmVisit): StatusTone {
  switch (visitStatus(visit)) {
    case "Visited":
      return "success";
    case "Missed":
      return "danger";
    case "Cancelled":
      return "neutral";
    default:
      return "warning";
  }
}

export function visitIsOpen(visit: CrmVisit): boolean {
  const status = visitStatus(visit);
  return status === "Scheduled" || status === "Missed";
}

export function visitWhen(visit: CrmVisit): string {
  return `${formatDate(visit.visit_date)}${visit.visit_time ? ` at ${visit.visit_time}` : ""}`;
}

type DialogProps = {
  visit: CrmVisit;
  onClose: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
};

export function CompleteVisitModal({ visit, onClose, onSaved, onError }: DialogProps) {
  const { lookups } = useCrmLookups();
  const [outcome, setOutcome] = useState("");
  const [statusId, setStatusId] = useState("");
  const [nextType, setNextType] = useState("follow_up");
  const [nextAt, setNextAt] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 3);
    return datetimeLocalValue(date);
  });
  const [nextNote, setNextNote] = useState("");
  const [busy, setBusy] = useState(false);

  const defaultStatus = useMemo(
    () => lookups["communication-statuses"]?.find((item) => item.name === "Visit Done")?.id ?? "",
    [lookups],
  );

  async function submit() {
    setBusy(true);
    try {
      const result = await api.post<{ message: string }>(`/crm/visits/${visit.id}/complete`, {
        outcome: outcome.trim(),
        communication_status_id: statusId || defaultStatus || null,
        next_activity_type: nextType,
        next_activity_at: nextType === "stop" ? null : nextAt,
        next_note: nextType === "stop" ? null : nextNote.trim() || null,
      });
      onSaved(result.message);
    } catch (caught) {
      onError(caught instanceof ApiError ? caught.message : "The visit could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      open
      title="Complete visit"
      description={`${visit.lead_name ?? "Lead"} · ${visitWhen(visit)}`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => void submit()} disabled={outcome.trim().length < 2}>
            Mark as visited
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Textarea
          label="What happened?"
          helper="This is saved in the lead's follow-up history."
          rows={3}
          value={outcome}
          onChange={(event) => setOutcome(event.target.value)}
          placeholder="Example: Client liked the flat and asked for a payment plan."
          autoFocus
        />
        <Select
          label="Communication status"
          helper="If this status is linked to a stage, the lead moves to that stage."
          value={statusId || defaultStatus}
          onChange={(event) => setStatusId(event.target.value)}
          options={toOptions(lookups["communication-statuses"], "Choose a status")}
        />
        <Select
          label="Next activity"
          value={nextType}
          onChange={(event) => setNextType(event.target.value)}
          options={[
            { value: "follow_up", label: "Follow-up" },
            { value: "call", label: "Phone call" },
            { value: "task", label: "Task" },
            { value: "visit", label: "Another visit" },
            { value: "stop", label: "Stop: nothing more planned" },
          ]}
        />
        {nextType !== "stop" && (
          <>
            <Input label="Next date and time" type="datetime-local" value={nextAt} onChange={(event) => setNextAt(event.target.value)} />
            <Input label="Note for the next activity" value={nextNote} onChange={(event) => setNextNote(event.target.value)} />
          </>
        )}
      </div>
    </FormModal>
  );
}

export function CancelVisitModal({ visit, onClose, onSaved, onError }: DialogProps) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await api.post(`/crm/visits/${visit.id}/cancel`, { reason: reason.trim() });
      onSaved("Visit cancelled.");
    } catch (caught) {
      onError(caught instanceof ApiError ? caught.message : "The visit could not be cancelled.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormModal
      open
      title="Cancel visit"
      description={`${visit.lead_name ?? "Lead"} · ${visitWhen(visit)}`}
      onClose={onClose}
      busy={busy}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Keep visit
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void submit()} disabled={reason.trim().length < 2}>
            Cancel visit
          </Button>
        </>
      }
    >
      <Textarea
        label="Reason"
        helper="If this visit is the lead's next activity, the reminder is removed."
        rows={3}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Why is the visit cancelled?"
        autoFocus
      />
    </FormModal>
  );
}
