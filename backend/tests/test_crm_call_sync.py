"""Phone app call-log sync: matching numbers to leads and saving calls once."""

from sqlalchemy import select

from app.models import CrmCallLog
from tests.test_crm import _create_lead, _create_sales_user, _user_token, auth_headers, login

API = "/api/v1/crm/call-sync"


def _call(call_id, phone, call_type="outgoing", duration=45, **extra):
    return {
        "call_id": call_id,
        "phone": phone,
        "call_type": call_type,
        "started_at": "2026-12-14T06:30:00Z",
        "duration_seconds": duration,
        **extra,
    }


def test_match_returns_only_leads_the_user_can_see(client, db):
    admin = auth_headers(login(client))
    rep = _create_sales_user(db, "sync.rep@example.com", "Sync Rep")
    rep_headers = _user_token(client, "sync.rep@example.com")
    mine = _create_lead(client, admin, name="My Lead", mobile="01712340001", assigned_sr_id=rep.id)
    _create_lead(client, admin, name="Other Lead", mobile="01712340002")

    response = client.post(
        f"{API}/match",
        headers=rep_headers,
        json={"phones": ["+880 1712-340001", "01712340002", "01799999999", "not a number"]},
    )
    assert response.status_code == 200, response.text
    assert response.json()["matches"] == [
        {
            "phone": "+880 1712-340001",
            "mobile": "01712340001",
            "lead_id": mine["id"],
            "lead_code": mine["lead_code"],
            "name": "My Lead",
        }
    ]


def test_sync_saves_lead_calls_once_and_ignores_other_numbers(client, db):
    admin = auth_headers(login(client))
    rep = _create_sales_user(db, "sync.rep2@example.com", "Sync Rep Two")
    rep_headers = _user_token(client, "sync.rep2@example.com")
    lead = _create_lead(client, admin, name="Call Lead", mobile="01712340011", assigned_sr_id=rep.id)
    _create_lead(client, admin, name="Hidden Lead", mobile="01712340012")

    batch = {
        "device_id": "pixel-7-abc",
        "calls": [
            _call("101", "8801712340011", duration=125),
            _call("102", "01712340011", "outgoing", 0),
            _call("103", "01712340011", "missed", 0),
            _call("104", "01712340012"),  # a lead this user cannot see
            _call("105", "01811111111"),  # a personal number
        ],
    }
    first = client.post(API, headers=rep_headers, json=batch)
    assert first.status_code == 200, first.text
    body = first.json()
    assert (body["saved"], body["duplicate"], body["not_a_lead"]) == (3, 0, 2)
    assert [row["connected"] for row in body["results"]] == [True, False, False, True, True]

    again = client.post(API, headers=rep_headers, json=batch).json()
    assert (again["saved"], again["duplicate"], again["not_a_lead"]) == (0, 3, 2)

    stored = db.scalars(select(CrmCallLog).order_by(CrmCallLog.device_call_id)).all()
    assert [row.device_call_id for row in stored] == ["pixel-7-abc:101", "pixel-7-abc:102", "pixel-7-abc:103"]
    assert {row.lead_id for row in stored} == {lead["id"]}
    assert {row.source for row in stored} == {"app"}
    assert {row.user_id for row in stored} == {rep.id}
    assert stored[0].phone == "01712340011"
    assert stored[0].call_time.isoformat() == "2026-12-14T06:30:00"

    detail = client.get(f"/api/v1/crm/leads/{lead['id']}", headers=rep_headers).json()
    assert sorted((row["duration_seconds"], row["connected"]) for row in detail["call_logs"]) == [
        (0, False),
        (0, False),
        (125, True),
    ]


def test_sync_uses_the_apps_current_lead_only_when_the_number_matches(client, db):
    admin = auth_headers(login(client))
    first = _create_lead(client, admin, name="Older Lead", mobile="01712340021")
    second = _create_lead(client, admin, name="Second Lead", mobile="01712340022", secondary_phone="01712340021")

    response = client.post(
        API,
        headers=admin,
        json={
            "device_id": "device-0001",
            "calls": [
                _call("1", "01712340021", lead_code=first["lead_code"]),
                _call("2", "01712340022", lead_code=first["lead_code"]),
            ],
        },
    )
    assert response.status_code == 200, response.text
    results = response.json()["results"]
    assert results[0]["lead_code"] == first["lead_code"]
    assert results[1]["lead_code"] == second["lead_code"]


def test_sync_needs_crm_edit(client, db):
    _create_sales_user(db, "sync.viewer@example.com", "Sync Viewer", permissions={"crm": (False, True, False, False)})
    headers = _user_token(client, "sync.viewer@example.com")
    denied = client.post(API, headers=headers, json={"device_id": "device-0002", "calls": [_call("1", "01712340031")]})
    assert denied.status_code == 403
    assert client.post(f"{API}/match", headers=headers, json={"phones": ["01712340031"]}).status_code == 200
