from app.models import Employee, User
from tests.conftest import auth_headers, create_user_with_permissions, login


def test_permission_denied_and_allowed(client, db):
    create_user_with_permissions(
        db,
        "settings.viewer@example.com",
        "Settings Viewer",
        {"settings": (False, True, False, False)},
    )
    tokens = login(client, "settings.viewer@example.com", "TestPass123")
    headers = auth_headers(tokens)

    assert client.get("/api/v1/branches", headers=headers).status_code == 200
    denied = client.post(
        "/api/v1/branches",
        headers=headers,
        json={"name": "Denied Branch", "code": "DB1", "is_active": True},
    )
    assert denied.status_code == 403
    assert denied.json()["code"] == "permission_denied"

    denied_module = client.get("/api/v1/employees", headers=headers)
    assert denied_module.status_code == 403


def test_view_is_own_records_and_view_all_is_everything(client, db):
    user = create_user_with_permissions(
        db,
        "hrm.viewer@example.com",
        "HRM Viewer",
        {"hrm": (False, True, True, False)},
    )
    admin = db.query(User).filter_by(email="admin@example.com").one()

    db.add_all(
        [
            Employee(employee_code="DEMO-001", full_name="Demo Employee One", created_by=user.id),
            Employee(employee_code="DEMO-002", full_name="Demo Employee Two", created_by=admin.id),
        ]
    )
    db.commit()

    headers = auth_headers(login(client, "hrm.viewer@example.com", "TestPass123"))
    # Only the two DEMO rows: signing in also gives each user an employee record (their Job ID).
    demo = {"search": "DEMO-"}
    own = client.get("/api/v1/employees", headers=headers, params=demo).json()
    assert own["total"] == 1
    assert own["items"][0]["employee_code"] == "DEMO-001"

    admin_headers = auth_headers(login(client))
    everything = client.get("/api/v1/employees", headers=admin_headers, params=demo).json()
    assert everything["total"] == 2

    # Grant View All to the same role and the scoped user now sees both rows.
    from sqlalchemy import select

    from app.models import PermissionGroup, RolePermission

    group = db.scalar(select(PermissionGroup).where(PermissionGroup.code == "hrm"))
    permission = db.scalar(
        select(RolePermission).where(
            RolePermission.role_id == user.role_id,
            RolePermission.permission_group_id == group.id,
        )
    )
    permission.view_all = True
    db.commit()

    elevated = client.get("/api/v1/employees", headers=headers, params=demo).json()
    assert elevated["total"] == 2


def test_super_admin_always_has_access(client):
    headers = auth_headers(login(client))
    for path in ("/api/v1/branches", "/api/v1/roles", "/api/v1/audit-logs", "/api/v1/modules"):
        assert client.get(path, headers=headers).status_code == 200, path
