"use client";

import { useState } from "react";

import { FOLLOW_UP_FORM_ID, FollowUpForm, type FollowUpResult } from "@/components/crm/FollowUpForm";
import { Button } from "@/components/ui/Button";
import { FormModal } from "@/components/ui/FormModal";
import type { CrmAssignableUser, CrmLead, CrmLookups } from "@/lib/types";

export interface FollowUpModalProps {
  open: boolean;
  lead: CrmLead;
  lookups: CrmLookups;
  users: CrmAssignableUser[];
  onClose: () => void;
  onSaved: (result: FollowUpResult) => void;
}

/** Quick follow-up from a list. The full-page workspace lives at /crm/leads/[leadId]/follow-up. */
export function FollowUpModal({ open, lead, lookups, users, onClose, onSaved }: FollowUpModalProps) {
  const [busy, setBusy] = useState(false);
  const closed = lead.status === "junk" || lead.status === "converted";

  return (
    <FormModal
      open={open}
      title="Add follow-up"
      description={`${lead.lead_code} · ${lead.name}`}
      onClose={onClose}
      size="lg"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form={FOLLOW_UP_FORM_ID} loading={busy} disabled={closed}>
            Save follow-up
          </Button>
        </>
      }
    >
      <FollowUpForm lead={lead} lookups={lookups} users={users} onSaved={onSaved} onBusyChange={setBusy} />
    </FormModal>
  );
}
