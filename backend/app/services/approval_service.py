from collections.abc import Callable
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import now_utc
from app.core.errors import AppError
from app.models import (
    ApprovalAction,
    ApprovalRequest,
    ApprovalWorkflow,
    ApprovalWorkflowStep,
    Notification,
    User,
)


# Modules register a callback per document type. It runs whenever a request reaches a final
# state (approved, rejected or auto-approved), in the same transaction (the caller commits).
DECISION_HOOKS: dict[str, Callable[[Session, ApprovalRequest], None]] = {}


def _run_decision_hook(db: Session, request: ApprovalRequest) -> None:
    hook = DECISION_HOOKS.get(request.document_type)
    if hook is not None:
        hook(db, request)


def _notify(db: Session, user_id: str, title: str, message: str, request: ApprovalRequest) -> None:
    db.add(
        Notification(
            user_id=user_id,
            title=title,
            message=message,
            notification_type="approval",
            entity_type="approval_request",
            entity_id=request.id,
        )
    )


def submit_document(
    db: Session,
    user: User,
    document_type: str,
    document_id: str,
    document_number: str | None = None,
    notes: str | None = None,
) -> ApprovalRequest:
    workflow = db.scalar(
        select(ApprovalWorkflow).where(
            ApprovalWorkflow.document_type == document_type,
            ApprovalWorkflow.is_active.is_(True),
        )
    )
    steps = list(workflow.steps) if workflow else []
    steps.sort(key=lambda step: step.layer)

    request = ApprovalRequest(
        workflow_id=workflow.id if workflow else None,
        document_type=document_type,
        document_id=document_id,
        document_number=document_number,
        status="pending",
        current_layer=1,
        total_layers=len(steps),
        submitted_by=user.id,
        submitted_at=now_utc(),
        notes=notes,
    )
    db.add(request)
    db.flush()

    if not steps:
        request.status = "approved"
        request.current_layer = 0
        request.completed_at = now_utc()
        db.add(
            ApprovalAction(
                request_id=request.id,
                layer=0,
                action="auto_approved",
                acted_by=None,
                comment="Auto-approved: no approval steps are configured.",
            )
        )
        _notify(
            db,
            request.submitted_by,
            "Request auto-approved",
            f"{document_type.replace('_', ' ').title()} {document_number or document_id} was approved automatically.",
            request,
        )
        _run_decision_hook(db, request)
    return request


def _current_step(db: Session, request: ApprovalRequest) -> ApprovalWorkflowStep | None:
    if not request.workflow_id:
        return None
    return db.scalar(
        select(ApprovalWorkflowStep).where(
            ApprovalWorkflowStep.workflow_id == request.workflow_id,
            ApprovalWorkflowStep.layer == request.current_layer,
        )
    )


def can_act(db: Session, user: User, request: ApprovalRequest) -> bool:
    if request.status != "pending":
        return False
    step = _current_step(db, request)
    if step is None:
        return False
    if user.role and user.role.slug == "super_admin":
        return True
    return (step.approver_user_id == user.id) or (
        step.approver_role_id is not None and step.approver_role_id == user.role_id
    )


def act_on_request(
    db: Session,
    user: User,
    request: ApprovalRequest,
    action: str,
    comment: str | None = None,
) -> ApprovalRequest:
    if action not in {"approve", "reject"}:
        raise AppError(422, "Choose Approve or Reject.", "invalid_action")
    if request.status != "pending":
        raise AppError(409, "This request has already been completed.", "request_completed")
    if not can_act(db, user, request):
        raise AppError(403, "You are not the approver for this layer.", "not_current_approver")

    step = _current_step(db, request)
    layer = step.layer if step else request.current_layer
    db.add(
        ApprovalAction(
            request_id=request.id,
            layer=layer,
            action="approved" if action == "approve" else "rejected",
            acted_by=user.id,
            comment=comment,
        )
    )

    if action == "reject":
        request.status = "rejected"
        request.completed_at = now_utc()
        _notify(
            db,
            request.submitted_by,
            "Request rejected",
            f"{request.document_type.replace('_', ' ').title()} {request.document_number or request.document_id} was rejected.",
            request,
        )
        _run_decision_hook(db, request)
        return request

    next_step = db.scalar(
        select(ApprovalWorkflowStep)
        .where(
            ApprovalWorkflowStep.workflow_id == request.workflow_id,
            ApprovalWorkflowStep.layer > layer,
        )
        .order_by(ApprovalWorkflowStep.layer)
    )
    if next_step is None:
        request.status = "approved"
        request.completed_at = now_utc()
        _notify(
            db,
            request.submitted_by,
            "Request approved",
            f"{request.document_type.replace('_', ' ').title()} {request.document_number or request.document_id} passed all approval layers.",
            request,
        )
        _run_decision_hook(db, request)
    else:
        request.current_layer = next_step.layer
        recipients: list[str] = []
        if next_step.approver_user_id:
            recipients.append(next_step.approver_user_id)
        if next_step.approver_role_id:
            role_users = db.scalars(
                select(User).where(User.role_id == next_step.approver_role_id, User.status == "active")
            ).all()
            recipients.extend(user.id for user in role_users)
        for recipient in dict.fromkeys(recipients):
            _notify(
                db,
                recipient,
                "Approval needed",
                f"{request.document_type.replace('_', ' ').title()} {request.document_number or request.document_id} is waiting for your approval.",
                request,
            )
    return request
