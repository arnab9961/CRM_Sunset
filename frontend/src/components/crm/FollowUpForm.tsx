"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";

import { toOptions, userOptions } from "@/components/crm/useCrmData";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { datetimeLocalValue } from "@/lib/format";
import type { CrmAssignableUser, CrmLead, CrmLookupOption, CrmLookups } from "@/lib/types";

export const FOLLOW_UP_FORM_ID = "follow-up-form";

const ACTIVITY_TYPES = [
  { value: "follow_up", label: "Follow-up" },
  { value: "call", label: "Phone call" },
  { value: "task", label: "Task" },
  { value: "visit", label: "Visit" },
];

const NEXT_TYPES = [
  { value: "follow_up", label: "Follow-up" },
  { value: "call", label: "Phone call" },
  { value: "task", label: "Task" },
  { value: "visit", label: "Visit" },
  { value: "stop", label: "Stop - nothing more is planned" },
];

export const PROPERTY_TYPES = ["Used", "Ready", "Ongoing", "Land Share", "Land"];

export interface FollowUpResult {
  message: string;
  stage_changed_to: string | null;
  visit_id: string | null;
}

export interface FollowUpFormProps {
  lead: CrmLead;
  lookups: CrmLookups;
  users: CrmAssignableUser[];
  onSaved: (result: FollowUpResult) => void;
  onCancel?: () => void;
  /** Render Save / Cancel inside the form (full-page workspace). The modal supplies its own footer. */
  showActions?: boolean;
  onBusyChange?: (busy: boolean) => void;
}

function nextDay(days: number, hour = 10) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return datetimeLocalValue(date);
}

export function FollowUpForm({
  lead,
  lookups,
  users,
  onSaved,
  onCancel,
  showActions = false,
  onBusyChange,
}: FollowUpFormProps) {
  const toast = useToast();
  const [statusId, setStatusId] = useState("");
  const [comment, setComment] = useState("");
  const [activityType, setActivityType] = useState("follow_up");
  const [possibility, setPossibility] = useState("");
  const [projectId, setProjectId] = useState(lead.project_id ?? "");
  const [propertyType, setPropertyType] = useState("");
  const [propertyDescription, setPropertyDescription] = useState("");
  const [listedPrice, setListedPrice] = useState("");
  const [offeredPrice, setOfferedPrice] = useState("");
  const [pricingNotes, setPricingNotes] = useState("");
  const [nextType, setNextType] = useState("follow_up");
  const [nextAt, setNextAt] = useState(() => nextDay(1));
  const [nextAssignee, setNextAssignee] = useState(lead.assigned_sr_id ?? "");
  const [nextNote, setNextNote] = useState("");
  const [visitPlace, setVisitPlace] = useState("");
  const [callType, setCallType] = useState("outgoing");
  const [duration, setDuration] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  const closed = lead.status === "junk" || lead.status === "converted";
  const statuses = lookups["communication-statuses"] ?? [];
  const stageNames = new Map((lookups["lead-stages"] ?? []).map((item) => [item.id, item.name]));
  const selectedStatus: CrmLookupOption | undefined = statuses.find((item) => item.id === statusId);
  const mappedStageName = selectedStatus?.mapped_stage_id
    ? stageNames.get(selectedStatus.mapped_stage_id)
    : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (closed) return;
    const next: Record<string, string> = {};
    if (!statusId) next.communication_status_id = "Choose a communication status.";
    if (comment.trim().length < 2) next.comment = "Add a short comment about the conversation.";
    if (activityType === "call" && duration && Number(duration) < 0) next.duration_seconds = "Duration cannot be negative.";
    if (nextType !== "stop" && !nextAt) next.next_activity_at = "Choose the next date and time, or choose Stop.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = await api.post<FollowUpResult>(`/crm/leads/${lead.id}/follow-ups`, {
        communication_status_id: statusId,
        comment: comment.trim(),
        activity_type: activityType,
        sales_possibility: possibility === "" ? null : Number(possibility),
        property_project_id: projectId || null,
        property_type: propertyType || null,
        property_description: propertyDescription.trim() || null,
        listed_price: listedPrice === "" ? null : Number(listedPrice),
        offered_price: offeredPrice === "" ? null : Number(offeredPrice),
        pricing_notes: pricingNotes.trim() || null,
        next_activity_type: nextType,
        next_activity_at: nextType === "stop" ? null : nextAt,
        next_assignee_id: nextType === "stop" ? null : nextAssignee || null,
        next_note: nextNote.trim() || null,
        visit_place_id: nextType === "visit" ? visitPlace || null : null,
        call_type: activityType === "call" ? callType : null,
        duration_seconds: activityType === "call" && duration ? Number(duration) : null,
      });
      toast.success(result.message);
      onSaved(result);
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (Object.keys(caught.fieldErrors).length > 0) setErrors(caught.fieldErrors);
        toast.error(caught.message);
      } else {
        toast.error("The follow-up could not be saved.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id={FOLLOW_UP_FORM_ID} onSubmit={submit} className="space-y-5">
      {closed && (
        <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {lead.status === "junk"
            ? "This lead is in the junk list. Restore the lead first, then add a follow-up."
            : "This lead is already a customer, so new follow-ups are closed."}
        </p>
      )}

      <fieldset disabled={closed} className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Communication status"
            required
            value={statusId}
            onChange={(event) => setStatusId(event.target.value)}
            options={toOptions(statuses, "Choose a status")}
            error={errors.communication_status_id}
            helper="What happened on this contact?"
          />
          <Select
            label="This activity was a"
            value={activityType}
            onChange={(event) => setActivityType(event.target.value)}
            options={ACTIVITY_TYPES}
          />
        </div>
        {mappedStageName && (
          <p className="rounded-lg border border-info/30 bg-info-soft px-3 py-2 text-sm text-info">
            Saving this status will automatically move the lead to <strong>{mappedStageName}</strong>.
          </p>
        )}
        <Textarea
          label="Comment"
          required
          rows={3}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          error={errors.comment}
          placeholder="What did the customer say?"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Sales possibility (%)"
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={possibility}
            onChange={(event) => setPossibility(event.target.value)}
            placeholder="Optional"
            helper="Your own estimate from 0 to 100."
          />
          {activityType === "call" && (
            <>
              <Select
                label="Call direction"
                value={callType}
                onChange={(event) => setCallType(event.target.value)}
                options={[
                  { value: "outgoing", label: "Outgoing" },
                  { value: "incoming", label: "Incoming" },
                  { value: "missed", label: "Missed" },
                ]}
              />
              <Input
                label="Duration (seconds)"
                type="number"
                inputMode="numeric"
                min={0}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                error={errors.duration_seconds}
                placeholder="Optional"
              />
            </>
          )}
        </div>

        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-bold text-ink">Property and pricing discussed</legend>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Interested project"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              options={toOptions(lookups.projects, "No specific project")}
            />
            <Select
              label="Property type"
              value={propertyType}
              onChange={(event) => setPropertyType(event.target.value)}
              options={[{ value: "", label: "Not discussed" }, ...PROPERTY_TYPES.map((value) => ({ value, label: value }))]}
              error={errors.property_type}
            />
            <Input
              label="Unit description"
              className="sm:col-span-2"
              value={propertyDescription}
              onChange={(event) => setPropertyDescription(event.target.value)}
              placeholder="Size, floor, block, plot number…"
            />
            <Input
              label="Listed price"
              type="number"
              inputMode="decimal"
              min={0}
              value={listedPrice}
              onChange={(event) => setListedPrice(event.target.value)}
              placeholder="BDT"
            />
            <Input
              label="Offered price"
              type="number"
              inputMode="decimal"
              min={0}
              value={offeredPrice}
              onChange={(event) => setOfferedPrice(event.target.value)}
              placeholder="BDT"
              helper="What the customer offered."
            />
            <Input
              label="Pricing notes"
              className="sm:col-span-2"
              value={pricingNotes}
              onChange={(event) => setPricingNotes(event.target.value)}
              placeholder="Discount, payment plan, terms…"
            />
          </div>
          <p className="mt-2 text-xs text-muted">
            Property inventory arrives in a later phase, so this is recorded as notes for now.
          </p>
        </fieldset>

        <fieldset className="rounded-lg border border-border p-3">
          <legend className="px-1 text-sm font-bold text-ink">Next activity</legend>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Next step"
              value={nextType}
              onChange={(event) => setNextType(event.target.value)}
              options={NEXT_TYPES}
              helper={
                nextType === "stop"
                  ? "No reminder will be scheduled."
                  : nextType === "visit"
                    ? "A visit will be scheduled for you automatically."
                    : "A reminder will appear in the follow-up queue."
              }
            />
            <div>
              <Input
                label="Next date and time"
                type="datetime-local"
                value={nextAt}
                onChange={(event) => setNextAt(event.target.value)}
                disabled={nextType === "stop"}
                error={errors.next_activity_at}
                required={nextType !== "stop"}
              />
              {nextType !== "stop" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    { label: "Tomorrow", days: 1 },
                    { label: "In 3 days", days: 3 },
                    { label: "Next week", days: 7 },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setNextAt(nextDay(chip.days))}
                      className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-xs font-semibold text-muted hover:border-accent hover:text-accent"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {nextType === "visit" && (
              <Select
                label="Visit place"
                value={visitPlace}
                onChange={(event) => setVisitPlace(event.target.value)}
                options={toOptions(lookups["visit-places"], "Choose a place")}
              />
            )}
            <Select
              label="Assign next activity to"
              value={nextAssignee}
              onChange={(event) => setNextAssignee(event.target.value)}
              options={userOptions(users, "Current owner")}
              disabled={nextType === "stop"}
            />
            <Input
              label="Note for the next activity"
              value={nextNote}
              onChange={(event) => setNextNote(event.target.value)}
              placeholder="Optional reminder"
              disabled={nextType === "stop"}
            />
          </div>
        </fieldset>
      </fieldset>

      {showActions && (
        <div className="safe-bottom sticky bottom-0 -mx-4 flex gap-2 border-t border-border bg-surface px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0">
          {onCancel && (
            <Button type="button" variant="secondary" className="flex-1 md:flex-none" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
          )}
          <Button type="submit" className="flex-1 md:flex-none" loading={busy} disabled={closed}>
            Save follow-up
          </Button>
        </div>
      )}
    </form>
  );
}
