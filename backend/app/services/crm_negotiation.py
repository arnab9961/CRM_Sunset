"""Keeps a deal negotiation's status in step with its approval request."""

from sqlalchemy.orm import Session

from app.core.database import now_utc
from app.models import ApprovalRequest, CrmDealNegotiation, CrmLeadNote
from app.services.approval_service import DECISION_HOOKS

DOCUMENT_TYPE = "deal_negotiation"


def sync_negotiation_status(db: Session, request: ApprovalRequest) -> None:
    row = db.get(CrmDealNegotiation, request.document_id)
    if row is None or request.status not in {"approved", "rejected"}:
        return
    row.status = request.status
    row.decided_at = now_utc()
    row.approval_request_id = row.approval_request_id or request.id
    if request.status == "approved" and row.final_price is not None:
        db.add(
            CrmLeadNote(
                lead_id=row.lead_id,
                note=f"Negotiation round {row.round_number} approved. Final price: {float(row.final_price):,.2f}.",
                created_by=request.submitted_by,
            )
        )


DECISION_HOOKS[DOCUMENT_TYPE] = sync_negotiation_status
