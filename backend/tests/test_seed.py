from sqlalchemy import func, select

from app.core.permissions import get_permissions
from app.models import (
    ApprovalWorkflow,
    DocumentSequence,
    Module,
    PermissionGroup,
    PrintTemplate,
    Role,
    RolePermission,
    SmsTemplate,
    User,
)


def test_seed_data_is_present(db):
    assert db.scalar(select(func.count(Role.id))) == 12
    assert db.scalar(select(func.count(PermissionGroup.id))) == 20
    assert db.scalar(select(func.count(Module.id))) == 9
    assert db.scalar(select(func.count(DocumentSequence.id))) == 10
    assert db.scalar(select(func.count(SmsTemplate.id))) == 9
    assert db.scalar(select(func.count(PrintTemplate.id))) == 5
    assert db.scalar(select(func.count(ApprovalWorkflow.id))) == 4

    admin = db.scalar(select(User).where(User.email == "admin@example.com"))
    assert admin is not None
    assert admin.role.slug == "super_admin"
    permissions = get_permissions(db, admin.role_id)
    assert all(flags["view_all"] and flags["edit"] and flags["delete"] for flags in permissions.values())

    crm_user = db.scalar(select(Role).where(Role.slug == "crm_user"))
    crm_user_permissions = get_permissions(db, crm_user.id)
    assert crm_user_permissions["crm"]["edit"] is True
    assert crm_user_permissions["crm"]["view_all"] is False
    assert crm_user_permissions["accounts"]["view"] is False


def test_seed_is_idempotent(db):
    from app.seed import seed

    first = db.scalar(select(func.count(RolePermission.id)))
    seed(db)
    assert db.scalar(select(func.count(RolePermission.id))) == first
    assert db.scalar(select(func.count(User.id))) == 1
