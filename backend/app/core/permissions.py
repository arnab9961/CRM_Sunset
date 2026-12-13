from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import permission_denied
from app.models import PermissionGroup, Role, RolePermission, User

PermissionFlags = dict[str, bool]


def _all_true() -> PermissionFlags:
    return {"view_all": True, "view": True, "edit": True, "delete": True}


def get_permissions(db: Session, role_id: str) -> dict[str, PermissionFlags]:
    """Return every permission group, including groups with no row (all false)."""
    groups = db.scalars(select(PermissionGroup).order_by(PermissionGroup.sort_order)).all()
    role = db.get(Role, role_id)
    if role and role.slug == "super_admin":
        return {group.code: _all_true() for group in groups}

    rows = db.scalars(select(RolePermission).where(RolePermission.role_id == role_id)).all()
    by_group = {row.permission_group_id: row for row in rows}
    result: dict[str, PermissionFlags] = {}
    for group in groups:
        row = by_group.get(group.id)
        if row:
            result[group.code] = {
                "view_all": row.view_all,
                "view": row.view,
                "edit": row.edit,
                "delete": row.delete,
            }
        else:
            result[group.code] = {"view_all": False, "view": False, "edit": False, "delete": False}
    return result


def has_permission(db: Session, user: User, group: str, action: str) -> bool:
    flags = get_permissions(db, user.role_id).get(group)
    if not flags:
        return False
    if action == "view":
        return bool(flags["view"] or flags["view_all"])
    if action == "view_all":
        return bool(flags["view_all"])
    return bool(flags.get(action))


def can_view_all(db: Session, user: User, group: str) -> bool:
    return has_permission(db, user, group, "view_all")


def ensure_permission(db: Session, user: User, group: str, action: str) -> None:
    if not has_permission(db, user, group, action):
        raise permission_denied()


def scoped_query(stmt: Any, model: Any, db: Session, user: User, group: str, owner_column: str = "created_by") -> Any:
    """Apply 'view' (own) vs 'view_all' row scoping to a select statement."""
    if can_view_all(db, user, group):
        return stmt
    owner = getattr(model, owner_column, None)
    if owner is None:
        return stmt
    return stmt.where(owner == user.id)
