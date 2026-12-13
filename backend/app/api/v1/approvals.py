from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_permission
from app.api.utils import commit_or_conflict, count_query, get_or_404, page_dict, sort_statement
from app.core.audit import record_audit
from app.core.database import get_db
from app.core.errors import AppError
from app.core.permissions import can_view_all
from app.models import ApprovalRequest, ApprovalWorkflow, ApprovalWorkflowStep, Role, User
from app.schemas.common import Page
from app.schemas.core import (
    ApprovalActionOut,
    ApprovalActionPayload,
    ApprovalRequestOut,
    ApprovalStepOut,
    ApprovalSubmit,
    ApprovalWorkflowOut,
    ApprovalWorkflowPayload,
    MessageResponse,
)
from app.services.approval_service import act_on_request, can_act, submit_document

router = APIRouter(prefix="/approvals", tags=["Approvals"])
GROUP = "approvals"


def _validate_steps(db: Session, payload: ApprovalWorkflowPayload) -> None:
    layers: set[int] = set()
    for step in payload.steps:
        if step.layer in layers:
            raise AppError(422, "Each approval layer number can only be used once.", "duplicate_layer")
        layers.add(step.layer)
        if not step.approver_user_id and not step.approver_role_id:
            raise AppError(422, "Each layer needs an approver user or approver role.", "approver_required")
        if step.approver_user_id and db.get(User, step.approver_user_id) is None:
            raise AppError(422, "Please choose a valid approver user.", "invalid_approver_user")
        if step.approver_role_id and db.get(Role, step.approver_role_id) is None:
            raise AppError(422, "Please choose a valid approver role.", "invalid_approver_role")


def _workflow_out(workflow: ApprovalWorkflow) -> ApprovalWorkflowOut:
    return ApprovalWorkflowOut(
        id=workflow.id,
        name=workflow.name,
        document_type=workflow.document_type,
        description=workflow.description,
        is_active=workflow.is_active,
        steps=[ApprovalStepOut.model_validate(step) for step in sorted(workflow.steps, key=lambda item: item.layer)],
        created_at=workflow.created_at,
    )


def _request_out(request: ApprovalRequest) -> ApprovalRequestOut:
    return ApprovalRequestOut(
        id=request.id,
        workflow_id=request.workflow_id,
        document_type=request.document_type,
        document_id=request.document_id,
        document_number=request.document_number,
        status=request.status,
        current_layer=request.current_layer,
        total_layers=request.total_layers,
        submitted_by=request.submitted_by,
        submitter_name=request.submitter.name if request.submitter else None,
        submitted_at=request.submitted_at,
        completed_at=request.completed_at,
        notes=request.notes,
        actions=[
            ApprovalActionOut(
                id=action.id,
                layer=action.layer,
                action=action.action,
                acted_by=action.acted_by,
                actor_name=action.actor.name if action.actor else None,
                comment=action.comment,
                created_at=action.created_at,
            )
            for action in sorted(request.actions, key=lambda item: item.created_at)
        ],
    )


@router.get("/workflows", response_model=Page[ApprovalWorkflowOut])
def list_workflows(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = select(ApprovalWorkflow).options(selectinload(ApprovalWorkflow.steps))
    if search:
        stmt = stmt.where(
            or_(
                ApprovalWorkflow.name.ilike(f"%{search}%"),
                ApprovalWorkflow.document_type.ilike(f"%{search}%"),
            )
        )
    total = count_query(db, stmt)
    workflows = db.scalars(
        stmt.order_by(ApprovalWorkflow.name).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return page_dict([_workflow_out(workflow) for workflow in workflows], total, page, page_size)


@router.post("/workflows", response_model=ApprovalWorkflowOut, status_code=201)
def create_workflow(
    payload: ApprovalWorkflowPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    _validate_steps(db, payload)
    workflow = ApprovalWorkflow(
        name=payload.name,
        document_type=payload.document_type,
        description=payload.description,
        is_active=payload.is_active,
        created_by=user.id,
        updated_by=user.id,
    )
    db.add(workflow)
    db.flush()
    for step in payload.steps:
        db.add(
            ApprovalWorkflowStep(
                workflow_id=workflow.id,
                layer=step.layer,
                name=step.name,
                approver_user_id=step.approver_user_id,
                approver_role_id=step.approver_role_id,
            )
        )
    record_audit(
        db, user.id, "create", "approval_workflow", workflow.id,
        new_values=payload.model_dump(), request=request,
    )
    commit_or_conflict(db, "An approval workflow for this document type already exists.")
    db.refresh(workflow)
    return _workflow_out(workflow)


@router.put("/workflows/{workflow_id}", response_model=ApprovalWorkflowOut)
def update_workflow(
    workflow_id: str,
    payload: ApprovalWorkflowPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    _validate_steps(db, payload)
    workflow = get_or_404(db, ApprovalWorkflow, workflow_id, "Approval workflow")
    workflow.name = payload.name
    workflow.document_type = payload.document_type
    workflow.description = payload.description
    workflow.is_active = payload.is_active
    workflow.updated_by = user.id
    db.query(ApprovalWorkflowStep).filter(ApprovalWorkflowStep.workflow_id == workflow.id).delete(
        synchronize_session=False
    )
    db.flush()
    for step in payload.steps:
        db.add(
            ApprovalWorkflowStep(
                workflow_id=workflow.id,
                layer=step.layer,
                name=step.name,
                approver_user_id=step.approver_user_id,
                approver_role_id=step.approver_role_id,
            )
        )
    record_audit(
        db, user.id, "update", "approval_workflow", workflow.id,
        new_values=payload.model_dump(), request=request,
    )
    commit_or_conflict(db, "Another workflow already uses this document type.")
    db.expire(workflow)
    workflow = db.scalar(
        select(ApprovalWorkflow)
        .options(selectinload(ApprovalWorkflow.steps))
        .where(ApprovalWorkflow.id == workflow.id)
    )
    return _workflow_out(workflow)


@router.delete("/workflows/{workflow_id}", response_model=MessageResponse)
def delete_workflow(
    workflow_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "delete")),
):
    workflow = get_or_404(db, ApprovalWorkflow, workflow_id, "Approval workflow")
    record_audit(
        db, user.id, "delete", "approval_workflow", workflow_id,
        old_values={"name": workflow.name, "document_type": workflow.document_type}, request=request,
    )
    db.delete(workflow)
    commit_or_conflict(db, "This workflow is in use and cannot be deleted.")
    return MessageResponse(message="Approval workflow deleted.")


@router.get("/requests", response_model=Page[ApprovalRequestOut])
def list_requests(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    status: str | None = None,
    document_type: str | None = None,
    search: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = select(ApprovalRequest).options(
        selectinload(ApprovalRequest.actions), selectinload(ApprovalRequest.submitter)
    )
    if not can_view_all(db, user, GROUP):
        assigned_to_me = (
            select(ApprovalWorkflowStep.id)
            .where(
                ApprovalWorkflowStep.workflow_id == ApprovalRequest.workflow_id,
                ApprovalWorkflowStep.layer == ApprovalRequest.current_layer,
                or_(
                    ApprovalWorkflowStep.approver_user_id == user.id,
                    ApprovalWorkflowStep.approver_role_id == user.role_id,
                ),
            )
            .exists()
        )
        stmt = stmt.where(or_(ApprovalRequest.submitted_by == user.id, assigned_to_me))
    if status:
        stmt = stmt.where(ApprovalRequest.status == status)
    if document_type:
        stmt = stmt.where(ApprovalRequest.document_type == document_type)
    if search:
        stmt = stmt.where(
            or_(
                ApprovalRequest.document_number.ilike(f"%{search}%"),
                ApprovalRequest.document_id.ilike(f"%{search}%"),
            )
        )
    total = count_query(db, stmt)
    stmt = sort_statement(stmt, ApprovalRequest, "submitted_at", "desc", {"submitted_at", "status", "document_type"})
    requests = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return page_dict([_request_out(item) for item in requests], total, page, page_size)


@router.get("/requests/{request_id}", response_model=ApprovalRequestOut)
def get_request(
    request_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    approval = db.scalar(
        select(ApprovalRequest)
        .options(selectinload(ApprovalRequest.actions), selectinload(ApprovalRequest.submitter))
        .where(ApprovalRequest.id == request_id)
    )
    if approval is None:
        from app.core.errors import not_found

        raise not_found("Approval request")
    if not can_view_all(db, user, GROUP) and approval.submitted_by != user.id and not can_act(db, user, approval):
        raise AppError(403, "You do not have permission to view this request.", "permission_denied")
    return _request_out(approval)


@router.post("/requests", response_model=ApprovalRequestOut, status_code=201)
def submit(
    payload: ApprovalSubmit,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    existing = db.scalar(
        select(ApprovalRequest).where(
            ApprovalRequest.document_type == payload.document_type,
            ApprovalRequest.document_id == payload.document_id,
            ApprovalRequest.status == "pending",
        )
    )
    if existing:
        raise AppError(409, "This document is already waiting for approval.", "already_submitted")
    approval = submit_document(
        db,
        user,
        document_type=payload.document_type,
        document_id=payload.document_id,
        document_number=payload.document_number,
        notes=payload.notes,
    )
    record_audit(
        db, user.id, "submit", "approval_request", approval.id,
        new_values=payload.model_dump(), request=request,
    )
    db.commit()
    db.refresh(approval, ["actions"])
    return _request_out(approval)


@router.post("/requests/{request_id}/action", response_model=ApprovalRequestOut)
def act(
    request_id: str,
    payload: ApprovalActionPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    approval = db.scalar(
        select(ApprovalRequest)
        .options(selectinload(ApprovalRequest.actions), selectinload(ApprovalRequest.submitter))
        .where(ApprovalRequest.id == request_id)
    )
    if approval is None:
        from app.core.errors import not_found

        raise not_found("Approval request")
    act_on_request(db, user, approval, payload.action, payload.comment)
    record_audit(
        db, user.id, payload.action, "approval_request", approval.id,
        new_values={"action": payload.action, "comment": payload.comment, "layer": approval.current_layer},
        request=request,
    )
    db.commit()
    db.refresh(approval, ["actions"])
    return _request_out(approval)
