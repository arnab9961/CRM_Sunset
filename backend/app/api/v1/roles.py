from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.api.utils import commit_or_conflict, get_or_404
from app.core.audit import record_audit
from app.core.database import get_db
from app.core.errors import AppError
from app.models import PermissionGroup, Role, RolePermission, User
from app.schemas.core import (
    MessageResponse,
    PermissionGroupOut,
    PermissionMatrixOut,
    PermissionMatrixUpdate,
    PermissionRow,
    RoleOut,
    RolePayload,
)

router = APIRouter(tags=["Roles and permissions"])
GROUP = "roles_permissions"


@router.get("/roles", response_model=list[RoleOut])
def list_roles(
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(GROUP, "view")),
):
    return db.scalars(select(Role).order_by(Role.name)).all()


@router.post("/roles", response_model=RoleOut, status_code=201)
def create_role(
    payload: RolePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    role = Role(**payload.model_dump(), is_system=False, created_by=user.id, updated_by=user.id)
    db.add(role)
    db.flush()
    record_audit(db, user.id, "create", "role", role.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "A role with this name or key already exists.")
    db.refresh(role)
    return role


@router.put("/roles/{role_id}", response_model=RoleOut)
def update_role(
    role_id: str,
    payload: RolePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    role = get_or_404(db, Role, role_id, "Role")
    if role.slug == "super_admin":
        raise AppError(422, "The Super Admin role cannot be renamed.", "protected_role")
    old = {"name": role.name, "slug": role.slug, "description": role.description}
    role.name = payload.name
    role.slug = payload.slug
    role.description = payload.description
    role.updated_by = user.id
    record_audit(db, user.id, "update", "role", role.id, old_values=old, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "Another role already uses this name or key.")
    db.refresh(role)
    return role


@router.delete("/roles/{role_id}", response_model=MessageResponse)
def delete_role(
    role_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "delete")),
):
    role = get_or_404(db, Role, role_id, "Role")
    if role.is_system:
        raise AppError(422, "Built-in roles cannot be deleted.", "protected_role")
    old = {"name": role.name, "slug": role.slug}
    db.delete(role)
    record_audit(db, user.id, "delete", "role", role_id, old_values=old, request=request)
    commit_or_conflict(db, "This role is assigned to users and cannot be deleted.")
    return MessageResponse(message="Role deleted.")


@router.get("/permission-groups", response_model=list[PermissionGroupOut])
def list_permission_groups(
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(GROUP, "view")),
):
    return db.scalars(select(PermissionGroup).order_by(PermissionGroup.sort_order)).all()


@router.get("/roles/{role_id}/permissions", response_model=PermissionMatrixOut)
def get_role_permissions(
    role_id: str,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission(GROUP, "view")),
):
    role = get_or_404(db, Role, role_id, "Role")
    groups = db.scalars(select(PermissionGroup).order_by(PermissionGroup.sort_order)).all()
    rows = db.scalars(select(RolePermission).where(RolePermission.role_id == role_id)).all()
    by_group = {row.permission_group_id: row for row in rows}
    permissions = []
    for group in groups:
        row = by_group.get(group.id)
        if role.slug == "super_admin":
            permissions.append(PermissionRow(group_id=group.id, view_all=True, view=True, edit=True, delete=True))
        elif row:
            permissions.append(
                PermissionRow(
                    group_id=group.id,
                    view_all=row.view_all,
                    view=row.view,
                    edit=row.edit,
                    delete=row.delete,
                )
            )
        else:
            permissions.append(PermissionRow(group_id=group.id))
    return PermissionMatrixOut(
        role_id=role.id,
        role_name=role.name,
        groups=[PermissionGroupOut.model_validate(group) for group in groups],
        permissions=permissions,
    )


@router.put("/roles/{role_id}/permissions", response_model=PermissionMatrixOut)
def update_role_permissions(
    role_id: str,
    payload: PermissionMatrixUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "edit")),
):
    role = get_or_404(db, Role, role_id, "Role")
    if role.slug == "super_admin":
        raise AppError(422, "Super Admin always has full access and cannot be restricted.", "protected_role")
    group_ids = {group.id for group in db.scalars(select(PermissionGroup)).all()}
    seen: set[str] = set()
    for row in payload.permissions:
        if row.group_id not in group_ids:
            raise AppError(422, "One of the selected permission groups no longer exists.", "invalid_group")
        if row.group_id in seen:
            raise AppError(422, "A permission group was sent twice.", "duplicate_group")
        seen.add(row.group_id)

    db.query(RolePermission).filter(RolePermission.role_id == role.id).delete(synchronize_session=False)
    for row in payload.permissions:
        db.add(
            RolePermission(
                role_id=role.id,
                permission_group_id=row.group_id,
                view_all=row.view_all,
                view=row.view,
                edit=row.edit,
                delete=row.delete,
            )
        )
    record_audit(
        db,
        user.id,
        "update",
        "role_permissions",
        role.id,
        new_values={"role": role.name, "matrix": [row.model_dump() for row in payload.permissions]},
        request=request,
    )
    db.commit()
    return get_role_permissions(role_id, db, user)
