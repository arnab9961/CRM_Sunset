from typing import Any

from fastapi import Query
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, not_found


def pagination_params(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=200),
) -> tuple[int, int]:
    return page, page_size


def count_query(db: Session, stmt: Select) -> int:
    return int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)


def sort_statement(stmt: Select, model: Any, sort: str | None, order: str | None, allowed: set[str] | None = None) -> Select:
    column_name = sort or "created_at"
    if allowed is not None and column_name not in allowed:
        column_name = "created_at"
    column = getattr(model, column_name, None)
    if column is None:
        column = getattr(model, "id")
    return stmt.order_by(column.desc() if (order or "desc").lower() != "asc" else column.asc())


def search_clause(columns: list[Any], search: str | None):
    if not search or not search.strip():
        return None
    term = f"%{search.strip()}%"
    return or_(*(column.ilike(term) for column in columns))


def page_dict(items: list[Any], total: int, page: int, page_size: int) -> dict:
    return {"items": items, "total": total, "page": page, "page_size": page_size}


def get_or_404(db: Session, model: Any, record_id: str, label: str):
    obj = db.get(model, record_id)
    if obj is None:
        raise not_found(label)
    return obj


def commit_or_conflict(db: Session, detail: str = "This record already exists.", code: str = "duplicate_record") -> None:
    from sqlalchemy.exc import IntegrityError

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(409, detail, code) from exc
