"""Sales funnel maths shared by the dashboard and the Funnel report.

Definition
----------
* The funnel is the active lead stages that have a ``funnel_order`` (explicit, editable
  in CRM settings). Stages without one are *outside the funnel*.
* A lead has *reached* funnel stage k when the highest ``funnel_order`` among its
  current stage and every stage it has ever entered (stage history) is ``>= k``.
* ``reached(k)`` is therefore non-increasing in k, so the step conversion
  ``reached(k) / reached(k-1)`` can never be above 100% - by construction, with no capping.
* ``recorded`` = leads that were actually recorded in stage k (current stage or history).
  ``inferred = reached - recorded`` are leads that skipped k (jumped over it).
"""

from typing import Any

from sqlalchemy import func, select, union_all
from sqlalchemy.orm import Session

from app.models import CrmLead, CrmLeadStage, CrmLeadStageHistory


def _pct(numerator: int, denominator: int) -> float | None:
    if denominator <= 0:
        return None
    return round(numerator / denominator * 100, 1)


def build_funnel(db: Session, lead_clauses: list[Any]) -> dict:
    """``lead_clauses`` are filters on ``CrmLead`` (scope, dates, junk ...)."""
    stages = list(
        db.scalars(
            select(CrmLeadStage)
            .where(CrmLeadStage.funnel_order.is_not(None), CrmLeadStage.is_active.is_(True))
            .order_by(CrmLeadStage.funnel_order, CrmLeadStage.sort_order, CrmLeadStage.name)
        ).all()
    )
    funnel_ids = [stage.id for stage in stages]

    # One row per (lead, stage the lead is in now or has ever entered).
    current = (
        select(CrmLead.id.label("lead_id"), CrmLead.stage_id.label("stage_id"))
        .where(*lead_clauses, CrmLead.stage_id.is_not(None))
    )
    history = (
        select(CrmLeadStageHistory.lead_id.label("lead_id"), CrmLeadStageHistory.to_stage_id.label("stage_id"))
        .join(CrmLead, CrmLead.id == CrmLeadStageHistory.lead_id)
        .where(*lead_clauses, CrmLeadStageHistory.to_stage_id.is_not(None))
    )
    touched = union_all(current, history).subquery("touched")

    max_order = (
        select(touched.c.lead_id.label("lead_id"), func.max(CrmLeadStage.funnel_order).label("mx"))
        .join(CrmLeadStage, CrmLeadStage.id == touched.c.stage_id)
        .where(CrmLeadStage.funnel_order.is_not(None), CrmLeadStage.is_active.is_(True))
        .group_by(touched.c.lead_id)
        .subquery("max_order")
    )
    reached_by_max = {
        order: int(count)
        for order, count in db.execute(
            select(max_order.c.mx, func.count()).group_by(max_order.c.mx)
        ).all()
    }
    in_funnel_leads = sum(reached_by_max.values())

    recorded_by_stage = {
        stage_id: int(count)
        for stage_id, count in db.execute(
            select(touched.c.stage_id, func.count(func.distinct(touched.c.lead_id)))
            .where(touched.c.stage_id.in_(funnel_ids or [""]))
            .group_by(touched.c.stage_id)
        ).all()
    }
    current_by_stage = {
        stage_id: int(count)
        for stage_id, count in db.execute(
            select(CrmLead.stage_id, func.count(CrmLead.id)).where(*lead_clauses).group_by(CrmLead.stage_id)
        ).all()
    }
    total_leads = sum(current_by_stage.values())

    rows: list[dict] = []
    previous_reached: int | None = None
    first_reached: int | None = None
    for stage in stages:
        reached = sum(count for order, count in reached_by_max.items() if order >= (stage.funnel_order or 0))
        if first_reached is None:
            first_reached = reached
        recorded = recorded_by_stage.get(stage.id, 0)
        rows.append(
            {
                "stage_id": stage.id,
                "stage": stage.name,
                "funnel_order": stage.funnel_order,
                "probability": stage.probability,
                "reached": reached,
                "recorded": recorded,
                "inferred": max(reached - recorded, 0),
                "current": current_by_stage.get(stage.id, 0),
                "step_pct": None if previous_reached is None else _pct(reached, previous_reached),
                "overall_pct": _pct(reached, first_reached or 0),
            }
        )
        previous_reached = reached

    out_stages = list(
        db.scalars(
            select(CrmLeadStage)
            .where(CrmLeadStage.id.not_in(funnel_ids or [""]))
            .order_by(CrmLeadStage.sort_order, CrmLeadStage.name)
        ).all()
    )
    outside = [
        {"stage_id": stage.id, "stage": stage.name, "current": current_by_stage.get(stage.id, 0)}
        for stage in out_stages
        if current_by_stage.get(stage.id, 0) > 0
    ]
    no_stage = current_by_stage.get(None, 0)
    if no_stage:
        outside.append({"stage_id": None, "stage": "No stage", "current": no_stage})
    return {
        "stages": rows,
        "outside": outside,
        "total_leads": total_leads,
        "in_funnel_leads": in_funnel_leads,
        "never_in_funnel": max(total_leads - in_funnel_leads, 0),
    }
