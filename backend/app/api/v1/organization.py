from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.api.utils import (
    commit_or_conflict,
    count_query,
    get_or_404,
    page_dict,
    search_clause,
    sort_statement,
)
from app.core.audit import model_to_dict, record_audit
from app.core.database import get_db
from app.models import Branch, Department, Designation, Employee, User
from app.schemas.common import Page
from app.schemas.core import (
    BranchOut,
    BranchPayload,
    DepartmentOut,
    DepartmentPayload,
    DesignationOut,
    DesignationPayload,
    MessageResponse,
)

router = APIRouter(tags=["Organization"])
GROUP = "settings"


# --------------------------------------------------------------------------- #
# Branches
# --------------------------------------------------------------------------- #
@router.get("/branches", response_model=Page[BranchOut])
def list_branches(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    sort: str | None = None,
    order: str = "asc",
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = select(Branch)
    clause = search_clause([Branch.name, Branch.code, Branch.phone, Branch.email], search)
    if clause is not None:
        stmt = stmt.where(clause)
    total = count_query(db, stmt)
    stmt = sort_statement(stmt, Branch, sort, order, {"name", "code", "created_at"})
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return page_dict(items, total, page, page_size)


@router.post("/branches", response_model=BranchOut, status_code=201)
def create_branch(
    payload: BranchPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    branch = Branch(**payload.model_dump(), created_by=user.id, updated_by=user.id)
    db.add(branch)
    try:
        db.flush()
    except Exception:
        db.rollback()
        raise
    record_audit(db, user.id, "create", "branch", branch.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "A branch with this name or code already exists.")
    db.refresh(branch)
    return branch


@router.put("/branches/{branch_id}", response_model=BranchOut)
def update_branch(
    branch_id: str,
    payload: BranchPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    branch = get_or_404(db, Branch, branch_id, "Branch")
    old = model_to_dict(branch)
    for field, value in payload.model_dump().items():
        setattr(branch, field, value)
    branch.updated_by = user.id
    record_audit(db, user.id, "update", "branch", branch.id, old_values=old, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "Another branch already uses this name or code.")
    db.refresh(branch)
    return branch


@router.delete("/branches/{branch_id}", response_model=MessageResponse)
def delete_branch(
    branch_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "delete")),
):
    branch = get_or_404(db, Branch, branch_id, "Branch")
    old = model_to_dict(branch)
    db.delete(branch)
    record_audit(db, user.id, "delete", "branch", branch_id, old_values=old, request=request)
    commit_or_conflict(db, "This branch cannot be deleted because it is in use.")
    return MessageResponse(message="Branch deleted.")


# --------------------------------------------------------------------------- #
# Departments
# --------------------------------------------------------------------------- #
@router.get("/departments", response_model=Page[DepartmentOut])
def list_departments(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    sort: str | None = None,
    order: str = "asc",
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = select(Department)
    clause = search_clause([Department.name, Department.code], search)
    if clause is not None:
        stmt = stmt.where(clause)
    total = count_query(db, stmt)
    stmt = sort_statement(stmt, Department, sort, order, {"name", "code", "created_at"})
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return page_dict(items, total, page, page_size)


@router.post("/departments", response_model=DepartmentOut, status_code=201)
def create_department(
    payload: DepartmentPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    department = Department(**payload.model_dump(), created_by=user.id, updated_by=user.id)
    db.add(department)
    db.flush()
    record_audit(db, user.id, "create", "department", department.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "A department with this name or code already exists.")
    db.refresh(department)
    return department


@router.put("/departments/{department_id}", response_model=DepartmentOut)
def update_department(
    department_id: str,
    payload: DepartmentPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    department = get_or_404(db, Department, department_id, "Department")
    old = model_to_dict(department)
    for field, value in payload.model_dump().items():
        setattr(department, field, value)
    department.updated_by = user.id
    record_audit(db, user.id, "update", "department", department.id, old_values=old, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "Another department already uses this name or code.")
    db.refresh(department)
    return department


@router.delete("/departments/{department_id}", response_model=MessageResponse)
def delete_department(
    department_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "delete")),
):
    department = get_or_404(db, Department, department_id, "Department")
    old = model_to_dict(department)
    db.delete(department)
    record_audit(db, user.id, "delete", "department", department_id, old_values=old, request=request)
    commit_or_conflict(db, "This department is in use and cannot be deleted.")
    return MessageResponse(message="Department deleted.")


# --------------------------------------------------------------------------- #
# Designations
# --------------------------------------------------------------------------- #
@router.get("/designations", response_model=Page[DesignationOut])
def list_designations(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    department_id: str | None = None,
    sort: str | None = None,
    order: str = "asc",
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = select(Designation)
    clause = search_clause([Designation.name, Designation.code], search)
    if clause is not None:
        stmt = stmt.where(clause)
    if department_id:
        stmt = stmt.where(Designation.department_id == department_id)
    total = count_query(db, stmt)
    stmt = sort_statement(stmt, Designation, sort, order, {"name", "code", "created_at"})
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return page_dict(items, total, page, page_size)


@router.post("/designations", response_model=DesignationOut, status_code=201)
def create_designation(
    payload: DesignationPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    if payload.department_id and db.get(Department, payload.department_id) is None:
        from app.core.errors import AppError

        raise AppError(422, "Please choose a valid department.", "invalid_department")
    designation = Designation(**payload.model_dump(), created_by=user.id, updated_by=user.id)
    db.add(designation)
    db.flush()
    record_audit(db, user.id, "create", "designation", designation.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "A designation with this name or code already exists.")
    db.refresh(designation)
    return designation


@router.put("/designations/{designation_id}", response_model=DesignationOut)
def update_designation(
    designation_id: str,
    payload: DesignationPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    from app.core.errors import AppError

    if payload.department_id and db.get(Department, payload.department_id) is None:
        raise AppError(422, "Please choose a valid department.", "invalid_department")
    designation = get_or_404(db, Designation, designation_id, "Designation")
    old = model_to_dict(designation)
    for field, value in payload.model_dump().items():
        setattr(designation, field, value)
    designation.updated_by = user.id
    record_audit(db, user.id, "update", "designation", designation.id, old_values=old, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "Another designation already uses this name or code.")
    db.refresh(designation)
    return designation


@router.delete("/designations/{designation_id}", response_model=MessageResponse)
def delete_designation(
    designation_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "delete")),
):
    designation = get_or_404(db, Designation, designation_id, "Designation")
    old = model_to_dict(designation)
    db.delete(designation)
    record_audit(db, user.id, "delete", "designation", designation_id, old_values=old, request=request)
    commit_or_conflict(db, "This designation is in use and cannot be deleted.")
    return MessageResponse(message="Designation deleted.")
