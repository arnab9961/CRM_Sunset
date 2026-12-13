"""SMS composer and queue (gateway disabled).

Nothing here ever marks a message as sent. Confirming creates ``MessageLog`` rows with status
``disabled`` so they are ready for the day a gateway is connected.
"""

from datetime import date

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.api.utils import count_query, page_dict
from app.api.v1.crm.common import (
    apply_lead_filters,
    get_lead,
    lead_filters_dep,
    lead_scope,
    month_day_clause,
    user_names,
    named_map,
)
from app.core.audit import record_audit
from app.core.clock import local_today, utc_bounds_for_local_dates
from app.core.database import get_db
from app.core.errors import AppError
from app.models import CrmLead, CrmProjectLookup, MessageLog, Setting, SmsTemplate, User
from app.schemas.crm import LeadFilters, SmsPayload
from app.services.sms_utils import render_template, sms_segments, unknown_placeholders

router = APIRouter()
GROUP = "crm"

DISABLED_MESSAGE = "SMS gateway is not connected yet. Messages are saved in the queue and will not be sent."
MAX_RECIPIENTS = 5000
KNOWN_PLACEHOLDERS = {"customer_name", "name", "lead_code", "project_name", "company_name", "date"}


def _company_name(db: Session) -> str:
    value = db.scalar(select(Setting.value).where(Setting.key == "company_name"))
    return value if isinstance(value, str) and value else "Sunset ERP"


def _placeholder_values(db: Session, lead: CrmLead, projects: dict[str, str], company: str, today: date) -> dict:
    return {
        "customer_name": lead.name,
        "name": lead.name,
        "lead_code": lead.lead_code,
        "project_name": projects.get(lead.project_id or "") or "our project",
        "company_name": company,
        "date": today.strftime("%d %b %Y"),
    }


def resolve_recipients(
    db: Session,
    user: User,
    *,
    lead_ids: list[str],
    filters: LeadFilters | None,
    wish_type: str,
    wish_from: date | None,
    wish_to: date | None,
) -> list[CrmLead]:
    """Leads the user may message. Visibility is enforced here, not in the browser."""
    wishing = wish_type in {"birthday", "anniversary"}
    if not lead_ids and filters is None and not wishing:
        raise AppError(422, "Choose some leads first, or use the filters to pick an audience.", "no_recipients")
    stmt = lead_scope(select(CrmLead).where(CrmLead.is_deleted.is_(False)), db, user)
    ids = list(dict.fromkeys(lead_ids))
    if ids:
        if len(ids) > MAX_RECIPIENTS:
            raise AppError(422, f"Please select no more than {MAX_RECIPIENTS} leads.", "too_many_leads")
        stmt = stmt.where(CrmLead.id.in_(ids))
    elif filters is not None:
        if wishing and filters.occasion:
            # In the lead list an occasion filter uses the date boxes as the occasion window.
            wish_from = wish_from or filters.date_from
            wish_to = wish_to or filters.date_to
            filters = filters.model_copy(update={"occasion": None, "date_from": None, "date_to": None})
        stmt = apply_lead_filters(stmt, filters, db)
    else:
        stmt = stmt.where(CrmLead.status != "junk")
    if wishing:
        today = local_today(db)
        column = CrmLead.birth_date if wish_type == "birthday" else CrmLead.anniversary_date
        start = wish_from or today
        stmt = month_day_clause(stmt, column, start, wish_to or start, today)
    rows = list(db.scalars(stmt.order_by(CrmLead.id).limit(MAX_RECIPIENTS + 1)).all())
    if len(rows) > MAX_RECIPIENTS:
        raise AppError(
            422, f"That is more than {MAX_RECIPIENTS} leads. Narrow the filters and try again.", "too_many_leads"
        )
    return rows


def _build_preview(db: Session, user: User, payload: SmsPayload) -> tuple[list[CrmLead], dict]:
    leads = resolve_recipients(
        db,
        user,
        lead_ids=payload.lead_ids,
        filters=payload.filters,
        wish_type=payload.wish_type,
        wish_from=payload.wish_date_from,
        wish_to=payload.wish_date_to,
    )
    with_mobile = [lead for lead in leads if lead.mobile]
    counts = sms_segments(payload.body)
    today = local_today(db)
    company = _company_name(db)
    sample_lead = with_mobile[0] if with_mobile else None
    projects = named_map(db, CrmProjectLookup, [sample_lead.project_id]) if sample_lead else {}
    sample = (
        render_template(payload.body, _placeholder_values(db, sample_lead, projects, company, today))
        if sample_lead
        else payload.body
    )
    sample_counts = sms_segments(sample)
    return with_mobile, {
        "recipients": len(with_mobile),
        "without_mobile": len(leads) - len(with_mobile),
        "characters": counts["characters"],
        "encoding": counts["encoding"],
        "segments": counts["segments"],
        "per_segment": counts["per_segment"],
        "sample_body": sample,
        "sample_characters": sample_counts["characters"],
        "sample_segments": sample_counts["segments"],
        "unknown_placeholders": unknown_placeholders(payload.body, KNOWN_PLACEHOLDERS),
        "status": "disabled",
        "message": DISABLED_MESSAGE,
    }


@router.get("/sms/templates")
def sms_templates(db: Session = Depends(get_db), _user: User = Depends(require_permission(GROUP, "view"))):
    rows = db.scalars(select(SmsTemplate).where(SmsTemplate.is_active.is_(True)).order_by(SmsTemplate.name)).all()
    return [{"id": row.id, "name": row.name, "trigger_key": row.trigger_key, "body": row.body} for row in rows]


@router.get("/sms/placeholders")
def sms_placeholders(_user: User = Depends(require_permission(GROUP, "view"))):
    return [
        {"token": "{customer_name}", "meaning": "The lead's name"},
        {"token": "{name}", "meaning": "The lead's name"},
        {"token": "{lead_code}", "meaning": "The lead code, for example L000123"},
        {"token": "{project_name}", "meaning": "The lead's interested project"},
        {"token": "{company_name}", "meaning": "Your company name"},
        {"token": "{date}", "meaning": "Today's date"},
    ]


@router.post("/sms/preview")
def preview_sms(
    payload: SmsPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    """Recipient count plus character and part counts. Writes nothing."""
    _leads, preview = _build_preview(db, user, payload)
    return preview


@router.get("/sms/recipients")
def sms_recipients(
    body: str = Query(default=" ", max_length=2000),
    ids: str | None = Query(default=None, description="Comma separated lead ids."),
    wish_type: str = "none",
    wish_date_from: date | None = None,
    wish_date_to: date | None = None,
    filters: LeadFilters = Depends(lead_filters_dep),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    """Same preview as the POST endpoint, driven by query-string filters."""
    if wish_type not in {"none", "birthday", "anniversary"}:
        raise AppError(422, "Wish type must be none, birthday or anniversary.", "invalid_wish_type")
    selected = [value for value in (ids or "").split(",") if value.strip()]
    payload = SmsPayload(
        lead_ids=selected,
        filters=None if selected else filters,
        body=body or " ",
        wish_type=wish_type,  # type: ignore[arg-type]
        wish_date_from=wish_date_from,
        wish_date_to=wish_date_to,
    )
    _leads, preview = _build_preview(db, user, payload)
    return preview


@router.post("/sms/send")
def send_sms(
    payload: SmsPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    """Save one queue row per recipient. Status is always ``disabled``: nothing is sent."""
    template = None
    if payload.template_id:
        template = db.get(SmsTemplate, payload.template_id)
        if template is None:
            raise AppError(422, "Please choose a valid SMS template.", "invalid_template")
    leads, preview = _build_preview(db, user, payload)
    today = local_today(db)
    company = _company_name(db)
    projects = named_map(db, CrmProjectLookup, [lead.project_id for lead in leads])
    for lead in leads:
        db.add(
            MessageLog(
                channel="sms",
                template_id=template.id if template else None,
                recipient=lead.mobile,
                body=render_template(payload.body, _placeholder_values(db, lead, projects, company, today)),
                status="disabled",
                entity_type="crm_lead",
                entity_id=lead.id,
                created_by=user.id,
            )
        )
    record_audit(
        db,
        user.id,
        "sms_queue",
        "crm_lead",
        leads[0].id if leads else None,
        new_values={
            "count": len(leads),
            "wish_type": payload.wish_type,
            "template_id": payload.template_id,
            "segments_per_message": preview["segments"],
            "used_filters": bool(payload.filters and not payload.lead_ids),
            "status": "disabled",
        },
        request=request,
    )
    db.commit()
    return {
        "queued": len(leads),
        "without_mobile": preview["without_mobile"],
        "segments": preview["segments"],
        "status": "disabled",
        "message": DISABLED_MESSAGE,
    }


@router.get("/sms/logs")
def sms_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    lead_id: str | None = None,
    status: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = select(MessageLog).where(MessageLog.channel == "sms")
    if lead_id:
        get_lead(db, user, lead_id)
        stmt = stmt.where(MessageLog.entity_type == "crm_lead", MessageLog.entity_id == lead_id)
    else:
        visible_ids = lead_scope(select(CrmLead.id), db, user)
        stmt = stmt.where(MessageLog.entity_type == "crm_lead", MessageLog.entity_id.in_(visible_ids))
    if status:
        stmt = stmt.where(MessageLog.status == status)
    start, end = utc_bounds_for_local_dates(db, date_from, date_to)
    if start:
        stmt = stmt.where(MessageLog.created_at >= start)
    if end:
        stmt = stmt.where(MessageLog.created_at < end)
    if search and search.strip():
        like = f"%{search.strip()}%"
        name_match = select(CrmLead.id).where(CrmLead.name.ilike(like))
        stmt = stmt.where(
            or_(MessageLog.recipient.ilike(like), MessageLog.body.ilike(like), MessageLog.entity_id.in_(name_match))
        )
    total = count_query(db, stmt)
    rows = db.scalars(stmt.order_by(MessageLog.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    lead_map = (
        {
            row.id: row
            for row in db.scalars(select(CrmLead).where(CrmLead.id.in_([row.entity_id for row in rows if row.entity_id]))).all()
        }
        if rows
        else {}
    )
    creators = user_names(db, [row.created_by for row in rows])
    template_names = named_map(db, SmsTemplate, [row.template_id for row in rows])
    items = []
    for row in rows:
        lead = lead_map.get(row.entity_id or "")
        items.append(
            {
                "id": row.id,
                "lead_id": row.entity_id,
                "lead_name": lead.name if lead else None,
                "lead_code": lead.lead_code if lead else None,
                "recipient": row.recipient,
                "body": row.body,
                "status": row.status,
                "segments": sms_segments(row.body)["segments"],
                "template_name": template_names.get(row.template_id or ""),
                "created_by_name": creators.get(row.created_by or ""),
                "created_at": row.created_at.isoformat(),
            }
        )
    return page_dict(items, total, page, page_size)
