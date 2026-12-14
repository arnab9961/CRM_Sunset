"""Job IDs: every user signs in with the code of the employee record linked to it."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import local_today
from app.models import Employee, User


def next_employee_code(db: Session) -> str:
    """Next free Job ID in the YYYYNNNN style (20260001, 20260002, ...)."""
    year = str(local_today(db).year)
    codes = db.scalars(select(Employee.employee_code).where(Employee.employee_code.like(f"{year}%"))).all()
    numbers = [int(code[4:]) for code in codes if len(code) == 8 and code[4:].isdigit()]
    return f"{year}{(max(numbers, default=0) + 1):04d}"


def find_employee_by_code(db: Session, code: str) -> Employee | None:
    """Job IDs are matched without regard to case or surrounding spaces."""
    value = (code or "").strip().upper()
    if not value:
        return None
    return db.scalar(select(Employee).where(func.upper(Employee.employee_code) == value))


def create_employee_for_user(db: Session, user: User, code: str | None = None, actor_id: str | None = None) -> Employee:
    """Create the employee record (and so the Job ID) for a user that has none, and link it."""
    employee = Employee(
        employee_code=code or next_employee_code(db),
        full_name=user.name,
        email=user.email,
        branch_id=user.branch_id,
        status=user.status,
        created_by=actor_id,
        updated_by=actor_id,
    )
    db.add(employee)
    db.flush()
    user.employee_id = employee.id
    return employee
