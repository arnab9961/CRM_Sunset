"""Call-log sync for the Sunset CRM phone app.

The app reads the phone's own call log (calls go out on the SIM) and sends the
calls made to leads. Each call is saved once on the lead, as source "app".

* ``POST /crm/call-sync/match``: which of these numbers are leads I can see?
  The app sends only those calls, so personal calls never leave the phone.
* ``POST /crm/call-sync``: save a batch of calls. Numbers that are not a lead
  the user can see are ignored and not stored.
"""

from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.api.v1.crm.common import scoped_lead_ids, try_clean_mobile
from app.core.audit import record_audit
from app.core.database import get_db, now_utc
from app.models import CrmCallLog, CrmLead, User

router = APIRouter()
GROUP = "crm"
MAX_BATCH = 500


class CallMatchRequest(BaseModel):
    phones: list[str] = Field(min_length=1, max_length=MAX_BATCH)


class SyncedCall(BaseModel):
    call_id: str = Field(min_length=1, max_length=50, description="The phone's own id for the call.")
    phone: str = Field(min_length=3, max_length=30)
    call_type: Literal["outgoing", "incoming", "missed"]
    started_at: datetime = Field(description="When the call started. Without a timezone it is read as UTC.")
    duration_seconds: int = Field(default=0, ge=0, le=86_400)
    lead_code: str | None = Field(default=None, max_length=30)

    @field_validator("call_id", "lead_code")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        return value.strip() if value else value


class CallSyncRequest(BaseModel):
    device_id: str = Field(min_length=4, max_length=60)
    calls: list[SyncedCall] = Field(min_length=1, max_length=MAX_BATCH)

    @field_validator("device_id")
    @classmethod
    def _strip_device(cls, value: str) -> str:
        return value.strip()


def is_connected(call_type: str, duration_seconds: int) -> bool:
    """A call counts as connected when it was not missed and lasted at least a second."""
    return call_type != "missed" and duration_seconds > 0


def _as_utc_naive(value: datetime) -> datetime:
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value.replace(microsecond=0)


def _leads_by_phone(db: Session, user: User, phones: set[str]) -> dict[str, CrmLead]:
    """Visible, non-deleted leads keyed by mobile and secondary phone (newest lead wins)."""
    if not phones:
        return {}
    rows = db.scalars(
        select(CrmLead)
        .where(
            CrmLead.id.in_(scoped_lead_ids(db, user)),
            or_(CrmLead.mobile.in_(phones), CrmLead.secondary_phone.in_(phones)),
        )
        .order_by(CrmLead.created_at.asc())
    ).all()
    found: dict[str, CrmLead] = {}
    for lead in rows:
        for number in (lead.secondary_phone, lead.mobile):
            if number in phones:
                found[number] = lead
    return found


@router.post("/call-sync/match")
def match_phones(
    payload: CallMatchRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    cleaned = {raw: try_clean_mobile(raw) for raw in payload.phones}
    leads = _leads_by_phone(db, user, {number for number in cleaned.values() if number})
    matches = []
    for raw, number in cleaned.items():
        lead = leads.get(number or "")
        if lead:
            matches.append({"phone": raw, "mobile": number, "lead_id": lead.id, "lead_code": lead.lead_code, "name": lead.name})
    return {"matches": matches}


@router.post("/call-sync")
def sync_calls(
    payload: CallSyncRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    device_ids = {call.call_id: f"{payload.device_id}:{call.call_id}" for call in payload.calls}
    already = set(
        db.scalars(select(CrmCallLog.device_call_id).where(CrmCallLog.device_call_id.in_(device_ids.values()))).all()
    )
    cleaned = {call.call_id: try_clean_mobile(call.phone) for call in payload.calls}
    by_phone = _leads_by_phone(db, user, {number for number in cleaned.values() if number})
    codes = {call.lead_code.upper() for call in payload.calls if call.lead_code}
    by_code = (
        {
            lead.lead_code.upper(): lead
            for lead in db.scalars(
                select(CrmLead).where(CrmLead.id.in_(scoped_lead_ids(db, user)), CrmLead.lead_code.in_(codes))
            ).all()
        }
        if codes
        else {}
    )

    synced_at = now_utc()
    results = []
    counts = {"saved": 0, "duplicate": 0, "not_a_lead": 0}
    for call in payload.calls:
        device_call_id = device_ids[call.call_id]
        number = cleaned[call.call_id]
        lead = None
        coded = by_code.get(call.lead_code.upper()) if call.lead_code else None
        # The app's "current lead" wins only when the number dialled is that lead's.
        if coded and number and number in (coded.mobile, coded.secondary_phone):
            lead = coded
        elif number:
            lead = by_phone.get(number)

        if device_call_id in already:
            status = "duplicate"
        elif lead is None:
            status = "not_a_lead"
        else:
            status = "saved"
            already.add(device_call_id)
            db.add(
                CrmCallLog(
                    lead_id=lead.id,
                    user_id=user.id,
                    phone=number,
                    call_type=call.call_type,
                    duration_seconds=call.duration_seconds,
                    call_time=_as_utc_naive(call.started_at),
                    source="app",
                    device_call_id=device_call_id,
                    synced_at=synced_at,
                )
            )
        counts[status] += 1
        results.append(
            {
                "call_id": call.call_id,
                "status": status,
                "lead_code": lead.lead_code if lead else None,
                "connected": is_connected(call.call_type, call.duration_seconds),
            }
        )

    if counts["saved"]:
        record_audit(
            db, user.id, "call_sync", "crm_call_log", None,
            new_values={"device_id": payload.device_id, **counts}, request=request,
        )
    db.commit()
    return {**counts, "results": results}
