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
from app.core.errors import AppError
from app.core.permissions import scoped_query
from app.models import Branch, Department, Designation, Employee, User
from app.schemas.common import Page
from app.schemas.core import EmployeeOut, EmployeePayload, MessageResponse

router = APIRouter(prefix="/employees", tags=["Employees"])
GROUP = "hrm"


def _validate_refs(db: Session, payload: EmployeePayload) -> None:
    checks = [
        (payload.department_id, Department, "Please choose a valid department."),
        (payload.designation_id, Designation, "Please choose a valid designation."),
        (payload.branch_id, Branch, "Please choose a valid branch."),
    ]
    for value, model, message in checks:
        if value and db.get(model, value) is None:
            raise AppError(422, message, "invalid_reference")


@router.get("", response_model=Page[EmployeeOut])
def list_employees(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    department_id: str | None = None,
    designation_id: str | None = None,
    branch_id: str | None = None,
    status: str | None = None,
    sort: str | None = None,
    order: str = "asc",
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    stmt = scoped_query(select(Employee), Employee, db, user, GROUP)
    clause = search_clause([Employee.full_name, Employee.employee_code, Employee.phone, Employee.email], search)
    if clause is not None:
        stmt = stmt.where(clause)
    if department_id:
        stmt = stmt.where(Employee.department_id == department_id)
    if designation_id:
        stmt = stmt.where(Employee.designation_id == designation_id)
    if branch_id:
        stmt = stmt.where(Employee.branch_id == branch_id)
    if status:
        stmt = stmt.where(Employee.status == status)
    total = count_query(db, stmt)
    stmt = sort_statement(stmt, Employee, sort, order, {"full_name", "employee_code", "created_at"})
    items = db.scalars(stmt.offset((page - 1) * page_size).limit(page_size)).all()
    return page_dict(items, total, page, page_size)


@router.post("", response_model=EmployeeOut, status_code=201)
def create_employee(
    payload: EmployeePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    _validate_refs(db, payload)
    employee = Employee(**payload.model_dump(), created_by=user.id, updated_by=user.id)
    db.add(employee)
    try:
        db.flush()
    except Exception as exc:
        db.rollback()
        from sqlalchemy.exc import IntegrityError

        if isinstance(exc, IntegrityError):
            raise AppError(409, "An employee with this employee ID already exists.", "duplicate_record") from exc
        raise
    record_audit(db, user.id, "create", "employee", employee.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "An employee with this employee ID already exists.")
    db.refresh(employee)
    return employee


@router.put("/{employee_id}", response_model=EmployeeOut)
def update_employee(
    employee_id: str,
    payload: EmployeePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    _validate_refs(db, payload)
    employee = get_or_404(db, Employee, employee_id, "Employee")
    old = model_to_dict(employee)
    for field, value in payload.model_dump().items():
        setattr(employee, field, value)
    employee.updated_by = user.id
    record_audit(db, user.id, "update", "employee", employee.id, old_values=old, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "Another employee already uses this employee ID.")
    db.refresh(employee)
    return employee


@router.delete("/{employee_id}", response_model=MessageResponse)
def delete_employee(
    employee_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "delete")),
):
    employee = get_or_404(db, Employee, employee_id, "Employee")
    old = model_to_dict(employee)
    db.delete(employee)
    record_audit(db, user.id, "delete", "employee", employee_id, old_values=old, request=request)
    commit_or_conflict(db, "This employee is linked to other records and cannot be deleted.")
    return MessageResponse(message="Employee deleted.")
