"""Part D: Facebook webhook (disabled until credentials exist), staging inbox and auto-assign."""

import hashlib
import hmac
import json

from sqlalchemy import select

from app.models import (
    AuditLog,
    CrmCampaign,
    CrmProjectLookup,
    CrmFbLead,
    CrmLead,
    CrmLeadAssignment,
    CrmLeadNote,
    Notification,
)
from tests.test_crm import (
    _create_lead,
    _create_sales_user,
    _create_seeded_role_user,
    _lookup_options,
    _user_token,
    auth_headers,
    login,
)

API = "/api/v1/crm"
WEBHOOK = f"{API}/facebook/webhook"
SECRET = "app-secret-for-tests"
VERIFY = "verify-token-for-tests"


def _connect(client, headers, *, verify=True, secret=True):
    if verify:
        assert client.put("/api/v1/integrations/facebook/verify_token", headers=headers, json={"value": VERIFY, "is_active": True}).status_code == 200
    if secret:
        assert client.put("/api/v1/integrations/facebook/app_secret", headers=headers, json={"value": SECRET, "is_active": True}).status_code == 200


def _sign(body: bytes, secret: str = SECRET) -> dict:
    digest = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return {"X-Hub-Signature-256": f"sha256={digest}", "Content-Type": "application/json"}


def _post_signed(client, payload, secret=SECRET):
    body = json.dumps(payload).encode()
    return client.post(WEBHOOK, content=body, headers=_sign(body, secret))


def _attempts(db):
    return [row.new_values.get("result") for row in db.scalars(select(AuditLog).where(AuditLog.action == "webhook_attempt")).all()]


def test_webhook_not_configured_is_clear_and_logged(client, db):
    verify = client.get(WEBHOOK, params={"hub.mode": "subscribe", "hub.verify_token": "x", "hub.challenge": "1"})
    assert verify.status_code == 503 and verify.json()["code"] == "facebook_not_configured"
    posted = client.post(WEBHOOK, json={"leads": [{"name": "Nobody", "mobile": "01777000001"}]})
    assert posted.status_code == 503
    body = posted.json()
    assert body["code"] == "facebook_not_configured"
    assert "not connected yet" in body["detail"]
    assert _attempts(db) == ["not_configured", "not_configured"]
    assert db.scalar(select(CrmFbLead.id)) is None

    # Only a verify token is not enough to accept leads either.
    admin = auth_headers(login(client))
    _connect(client, admin, secret=False)
    still = _post_signed(client, {"leads": [{"name": "Nobody", "mobile": "01777000001"}]})
    assert still.status_code == 503
    assert db.scalar(select(CrmFbLead.id)) is None
    status = client.get(f"{API}/facebook/status", headers=admin).json()
    assert status["connected"] is False and status["has_verify_token"] is True and status["has_app_secret"] is False


def test_verify_handshake_and_wrong_token(client, db):
    admin = auth_headers(login(client))
    _connect(client, admin)
    ok = client.get(WEBHOOK, params={"hub.mode": "subscribe", "hub.verify_token": VERIFY, "hub.challenge": "4242"})
    assert ok.status_code == 200 and ok.text == "4242"
    bad = client.get(WEBHOOK, params={"hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "1"})
    assert bad.status_code == 403
    assert "verify_token_mismatch" in _attempts(db)


def test_bad_or_missing_signature_is_rejected(client, db):
    admin = auth_headers(login(client))
    _connect(client, admin)
    payload = {"leads": [{"name": "Forged Lead", "mobile": "01777000002"}]}
    wrong = _post_signed(client, payload, secret="not-the-secret")
    assert wrong.status_code == 403 and wrong.json()["code"] == "facebook_bad_signature"
    unsigned = client.post(WEBHOOK, json=payload)
    assert unsigned.status_code == 403
    assert db.scalar(select(CrmFbLead.id)) is None
    assert _attempts(db).count("bad_signature") == 2


def test_signed_payload_fills_inbox_with_campaign_duplicates_and_native_notice(client, db):
    admin = auth_headers(login(client))
    _connect(client, admin)
    campaign = CrmCampaign(name="Eid Campaign", facebook_form_id="form-555", is_active=True)
    db.add_all([campaign, CrmProjectLookup(name="Sunset Lake View", is_active=True)])
    db.commit()
    _create_lead(client, admin, name="Existing Owner", mobile="01777000004")

    first = _post_signed(
        client,
        {
            "leads": [
                {
                    "name": "Facebook Fan",
                    "mobile": "+8801777000003",
                    "email": "fan@example.com",
                    "form_id": "form-555",
                    "project": "sunset lake view",
                    "remarks": "Wants 3 bed",
                    "external_id": "lg-1",
                },
                {"name": "Dup Of Lead", "mobile": "01777000004", "form_id": "form-555"},
                {"name": "No Mobile", "mobile": "abc", "form_id": "unmapped"},
                {"name": "Fan Repeat", "mobile": "01777000003"},
                {"name": "Fan Again", "external_id": "lg-1", "mobile": "01777000009"},
            ]
        },
    )
    assert first.status_code == 200, first.text
    assert first.json()["accepted"] == 4 and first.json()["duplicates"] == 2 and first.json()["already_received"] == 1

    inbox = client.get(f"{API}/facebook/inbox", headers=admin).json()
    rows = {item["name"]: item for item in inbox["items"]}
    fan = rows["Facebook Fan"]
    assert fan["mobile"] == "01777000003"
    assert fan["campaign_name"] == "Eid Campaign" and fan["form_id"] == "form-555"
    assert fan["project_name"] == "Sunset Lake View" and fan["project_id"]
    assert fan["converted"] is False and fan["duplicate_flag"] is False and fan["is_test"] is False
    assert rows["Dup Of Lead"]["duplicate_flag"] is True  # same mobile as a CRM lead
    assert rows["Fan Repeat"]["duplicate_flag"] is True  # same mobile as an inbox row
    assert rows["No Mobile"]["mobile"] is None and rows["No Mobile"]["needs_mobile"] is True
    assert rows["No Mobile"]["campaign_name"] is None
    assert "abc" in rows["No Mobile"]["remarks"]
    assert client.get(f"{API}/facebook/inbox", headers=admin, params={"duplicate": True}).json()["total"] == 2

    native = _post_signed(client, {"object": "page", "entry": [{"changes": [{"field": "leadgen", "value": {"leadgen_id": "9"}}]}]})
    assert native.status_code == 202
    assert native.json()["accepted"] == 0 and native.json()["pending_fetch"] == 1
    assert db.scalars(select(CrmFbLead)).all().__len__() == 4
    assert "graph_api_not_connected" in _attempts(db)


def test_convert_needs_valid_mobile_and_keeps_source_and_campaign(client, db):
    admin = auth_headers(login(client))
    _connect(client, admin)
    rep = _create_sales_user(db, "fb.rep@example.com", "Fb Rep")
    campaign = CrmCampaign(name="Winter Campaign", facebook_form_id="form-w", is_active=True)
    db.add_all([campaign, CrmProjectLookup(name="Sunset Project One", is_active=True)])
    db.commit()
    _post_signed(
        client,
        {"leads": [{"name": "Needs Mobile", "form_id": "form-w", "remarks": "Call after 5"}, {"name": "Ready Lead", "mobile": "01777000010", "form_id": "form-w", "project": "Sunset Project One"}]},
    )
    rows = {item["name"]: item for item in client.get(f"{API}/facebook/inbox", headers=admin).json()["items"]}

    missing = client.post(f"{API}/facebook/inbox/{rows['Needs Mobile']['id']}/convert", headers=admin, json={"mode": "unassigned"})
    assert missing.status_code == 422 and missing.json()["code"] == "mobile_required"
    assert db.scalar(select(CrmLead.id).where(CrmLead.name == "Needs Mobile")) is None
    assert not db.scalars(select(CrmLead).where(CrmLead.mobile == "01000000000")).all()
    invalid = client.post(
        f"{API}/facebook/inbox/{rows['Needs Mobile']['id']}/convert", headers=admin, json={"mode": "unassigned", "mobile": "123"}
    )
    assert invalid.status_code == 422

    fixed = client.post(
        f"{API}/facebook/inbox/{rows['Needs Mobile']['id']}/convert",
        headers=admin,
        json={"mode": "unassigned", "mobile": "01777000011"},
    )
    assert fixed.status_code == 200, fixed.text
    lead = db.get(CrmLead, fixed.json()["lead_id"])
    assert lead.mobile == "01777000011" and lead.assigned_sr_id is None
    assert "Call after 5" in db.scalar(select(CrmLeadNote.note).where(CrmLeadNote.lead_id == lead.id))

    ready = client.post(
        f"{API}/facebook/inbox/{rows['Ready Lead']['id']}/convert",
        headers=admin,
        json={"mode": "user", "assigned_user_id": rep.id},
    )
    assert ready.status_code == 200, ready.text
    lead = db.get(CrmLead, ready.json()["lead_id"])
    sources = {item["id"]: item["name"] for item in _lookup_options(client, admin)["lead-sources"]}
    assert sources[lead.lead_source_id] == "Facebook"
    assert lead.campaign_id == campaign.id and lead.project_id and lead.assigned_sr_id == rep.id
    history = db.scalars(select(CrmLeadAssignment).where(CrmLeadAssignment.lead_id == lead.id)).all()
    assert [(row.assignment_type, row.to_user_id) for row in history] == [("facebook", rep.id)]
    assert client.post(f"{API}/facebook/inbox/{rows['Ready Lead']['id']}/convert", headers=admin, json={}).status_code == 409
    assert client.get(f"{API}/facebook/inbox", headers=admin, params={"converted": True}).json()["total"] == 2

    # Converting a row whose mobile is already a CRM lead asks first.
    client.post(f"{API}/facebook/inbox/test", headers=admin, json={"name": "Twin", "mobile": "01777000010"})
    twin = next(i for i in client.get(f"{API}/facebook/inbox", headers=admin).json()["items"] if i["name"] == "Twin")
    assert twin["duplicate_flag"] is True
    blocked = client.post(f"{API}/facebook/inbox/{twin['id']}/convert", headers=admin, json={"mode": "unassigned"})
    assert blocked.status_code == 409 and blocked.json()["code"] == "duplicate_mobile"
    allowed = client.post(f"{API}/facebook/inbox/{twin['id']}/convert", headers=admin, json={"mode": "unassigned", "allow_duplicate": True})
    assert allowed.status_code == 200


def test_edit_transfer_delete_and_permissions(client, db):
    admin = auth_headers(login(client))
    rep = _create_sales_user(db, "fb.reviewer@example.com", "Fb Reviewer")
    added = client.post(f"{API}/facebook/inbox/test", headers=admin, json={"name": "Test Person", "mobile": "01777000020"})
    assert added.status_code == 200 and "TEST" in added.json()["message"]
    row = client.get(f"{API}/facebook/inbox", headers=admin).json()["items"][0]
    assert row["is_test"] is True and row["remarks"].startswith("[TEST]")

    fixed = client.put(f"{API}/facebook/inbox/{row['id']}", headers=admin, json={"name": "Test Person Fixed", "mobile": "01777000021"})
    assert fixed.status_code == 200 and fixed.json()["mobile"] == "01777000021"
    assert client.put(f"{API}/facebook/inbox/{row['id']}", headers=admin, json={"mobile": "12"}).status_code == 422
    assert client.post(f"{API}/facebook/inbox/{row['id']}/transfer", headers=admin, json={"assigned_user_id": rep.id}).status_code == 200

    # Users without the Facebook permission group cannot see or change the inbox.
    plain = _user_token(client, "fb.reviewer@example.com")
    assert client.get(f"{API}/facebook/inbox", headers=plain).status_code == 403
    assert client.post(f"{API}/facebook/inbox/test", headers=plain, json={"name": "Nope"}).status_code == 403

    assert client.delete(f"{API}/facebook/inbox/{row['id']}", headers=admin).status_code == 200
    assert client.get(f"{API}/facebook/inbox", headers=admin).json()["total"] == 0


def _eligible(client, headers, users):
    response = client.put(
        f"{API}/settings/facebook_eligible_user_ids", headers=headers, json={"value": [user.id for user in users]}
    )
    assert response.status_code == 200, response.text


def test_auto_assign_default_off_and_picks_best_eligible_with_reason(client, db):
    admin = auth_headers(login(client))
    settings = {item["key"]: item["value"] for item in client.get(f"{API}/settings", headers=admin).json()}
    assert settings["facebook_auto_assign_enabled"] is False

    strong = _create_sales_user(db, "strong@example.com", "Strong Closer")
    weak = _create_sales_user(db, "weak@example.com", "Weak Closer")
    outsider = _create_sales_user(db, "outsider@example.com", "Not Eligible")
    for index in range(2):
        _create_lead(client, admin, name=f"Strong {index}", mobile=f"0178100000{index}", assigned_sr_id=strong.id)
    for index in range(4):
        _create_lead(client, admin, name=f"Weak {index}", mobile=f"0178200000{index}", assigned_sr_id=weak.id)
    won = db.scalar(select(CrmLead).where(CrmLead.name == "Strong 0"))
    won.status = "converted"
    for index in range(1):
        _create_lead(client, admin, name=f"Outsider {index}", mobile="01783000000", assigned_sr_id=outsider.id)
    db.commit()
    _eligible(client, admin, [strong, weak])
    assert client.put(f"{API}/settings/facebook_auto_assign_enabled", headers=admin, json={"value": True}).status_code == 200

    scores = client.get(f"{API}/facebook/performance", headers=admin).json()["scores"]
    assert [item["name"] for item in scores] == ["Strong Closer", "Weak Closer"]
    assert scores[0]["score"] > scores[1]["score"]
    assert scores[0]["conversion_rate"] == 0.5 and scores[1]["conversion_rate"] == 0.0

    client.post(f"{API}/facebook/inbox/test", headers=admin, json={"name": "Auto One", "mobile": "01777000030"})
    row = client.get(f"{API}/facebook/inbox", headers=admin).json()["items"][0]
    # Mode omitted + toggle on = automatic.
    done = client.post(f"{API}/facebook/inbox/{row['id']}/convert", headers=admin, json={})
    assert done.status_code == 200, done.text
    lead = db.get(CrmLead, done.json()["lead_id"])
    assert lead.assigned_sr_id == strong.id
    assignment = db.scalar(select(CrmLeadAssignment).where(CrmLeadAssignment.lead_id == lead.id))
    assert assignment.assignment_type == "facebook"
    assert "score" in assignment.note and "conversion" in assignment.note
    assert db.scalar(select(Notification).where(Notification.user_id == strong.id, Notification.entity_id == lead.id))


def test_auto_assign_with_nobody_eligible_leaves_lead_unassigned_and_notifies_crm_admins(client, db):
    admin = auth_headers(login(client))
    boss = _create_seeded_role_user(db, "crm.boss@example.com", "Crm Boss", "crm_admin")
    _eligible(client, admin, [])
    client.post(f"{API}/facebook/inbox/test", headers=admin, json={"name": "Orphan Lead", "mobile": "01777000040"})
    row = client.get(f"{API}/facebook/inbox", headers=admin).json()["items"][0]
    done = client.post(f"{API}/facebook/inbox/{row['id']}/convert", headers=admin, json={"mode": "auto"})
    assert done.status_code == 200, done.text
    lead = db.get(CrmLead, done.json()["lead_id"])
    assert lead.assigned_sr_id is None
    notice = db.scalar(select(Notification).where(Notification.user_id == boss.id, Notification.entity_id == row["id"]))
    assert notice is not None and "Orphan Lead" in notice.message
    assignment = db.scalar(select(CrmLeadAssignment).where(CrmLeadAssignment.lead_id == lead.id))
    assert "no eligible" in assignment.note
