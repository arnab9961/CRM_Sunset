"""Team workload, lead patterns and guarded rebalancing endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.core.database import get_db
from app.models import User
from app.schemas.crm import RebalancePayload
from app.services.crm_workload import (
    build_patterns,
    build_workload,
    rebalance_apply,
    rebalance_preview,
)

router = APIRouter()
GROUP = "crm"


@router.get("/workload")
def workload(
    days: int | None = Query(None, ge=1, le=90),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    """Workload per employee: open leads, upcoming and overdue work, conversion."""
    return build_workload(db, user, days)


@router.get("/workload/patterns")
def workload_patterns(
    date_from: date | None = None,
    date_to: date | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    """Conversion patterns by source, category and area, plus lead aging."""
    return build_patterns(db, user, date_from, date_to)


@router.post("/workload/rebalance/preview")
def workload_rebalance_preview(
    payload: RebalancePayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    """Plan a rebalance without changing anything."""
    return rebalance_preview(db, user, payload)


@router.post("/workload/rebalance")
def workload_rebalance(
    payload: RebalancePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    """Move the planned stale leads. CRM Admins and team leaders only."""
    return rebalance_apply(db, user, payload, request)
