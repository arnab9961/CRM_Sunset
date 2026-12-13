"""Part D: SMS composer and queue. The gateway is disabled, so nothing is ever sent."""

from datetime import timedelta

from sqlalchemy import select

from app.core.clock import local_today
from app.models import CrmLead, MessageLog
from app.services.sms_utils import render_template, sms_segments
from tests.test_crm import _create_lead, _create_sales_user, _user_token, auth_headers, login

API = "/api/v1/crm"
DISABLED = "SMS gateway is not connected yet. Messages are saved in the queue and will not be sent."


def test_segment_counts_for_gsm_and_bangla():
    assert sms_segments("a" * 160)["segments"] == 1
    assert sms_segments("a" * 161)["segments"] == 2
    assert sms_segments("a" * 306)["segments"] == 2
    assert sms_segments("a" * 307)["segments"] == 3
    assert sms_segments("")["segments"] == 0
    bangla = "আ" * 70
    assert sms_segments(bangla) == {"characters": 70, "encoding": "Unicode", "segments": 1, "per_segment": 70}
    assert sms_segments("আ" * 71)["segments"] == 2
    assert sms_segments("আ" * 134)["segments"] == 2
    assert sms_segments("আ" * 135)["segments"] == 3
    # Extension characters count twice in GSM-7.
    assert sms_segments("{" * 80)["characters"] == 160
    assert sms_segments("{" * 81)["segments"] == 2


def test_placeholders_are_always_replaced():
    text = render_template("Hi {customer_name} of {project_name}, {amount}", {"customer_name": "Rina", "project_name": "Lake"})
    assert text == "Hi Rina of Lake, {amount}"


def test_preview_endpoint_counts(client):
    headers = auth_headers(login(client))
    _create_lead(client, headers, name="Preview One", mobile="01790000001")
    preview = client.post(
        f"{API}/sms/preview",
        headers=headers,
        json={"filters": {"search": "Preview"}, "body": "Dear {customer_name}, " + "x" * 150},
    )
    assert preview.status_code == 200, preview.text
    body = preview.json()
    assert body["recipients"] == 1
    assert body["encoding"] == "GSM" and body["segments"] == 2
    assert body["sample_body"].startswith("Dear Preview One,")
    assert body["message"] == DISABLED
    bangla = client.post(f"{API}/sms/preview", headers=headers, json={"filters": {}, "body": "আ" * 71}).json()
    assert bangla["encoding"] == "Unicode" and bangla["segments"] == 2
    none = client.post(f"{API}/sms/preview", headers=headers, json={"body": "hello"})
    assert none.status_code == 422

    via_get = client.get(f"{API}/sms/recipients", headers=headers, params={"search": "Preview", "body": "hello"})
    assert via_get.status_code == 200 and via_get.json()["recipients"] == 1


def test_send_by_filters_respects_scope_and_never_marks_sent(client, db):
    admin = auth_headers(login(client))
    rep = _create_sales_user(db, "sms.rep@example.com", "Sms Rep")
    rep_headers = _user_token(client, "sms.rep@example.com")
    _create_lead(client, admin, name="Rep Lead A", mobile="01790000011", assigned_sr_id=rep.id)
    _create_lead(client, admin, name="Rep Lead B", mobile="01790000012", assigned_sr_id=rep.id)
    _create_lead(client, admin, name="Someone Else", mobile="01790000013")

    templates = client.get(f"{API}/sms/templates", headers=admin).json()
    assert {"Eid Greeting", "Project Update", "Visit Invitation", "Birthday Wish", "Anniversary Wish"} <= {
        item["name"] for item in templates
    }
    eid = next(item for item in templates if item["name"] == "Eid Greeting")

    # The rep asks for "all leads" with an empty filter but only reaches their own.
    preview = client.post(f"{API}/sms/preview", headers=rep_headers, json={"filters": {}, "body": eid["body"]})
    assert preview.json()["recipients"] == 2
    sent = client.post(
        f"{API}/sms/send", headers=rep_headers, json={"filters": {}, "body": eid["body"], "template_id": eid["id"]}
    )
    assert sent.status_code == 200, sent.text
    assert sent.json()["queued"] == 2
    assert sent.json()["status"] == "disabled"
    assert sent.json()["message"] == DISABLED

    logs = db.scalars(select(MessageLog)).all()
    assert len(logs) == 2
    assert {row.status for row in logs} == {"disabled"}
    assert all(row.sent_at is None for row in logs)
    assert all("{customer_name}" not in row.body and "Rep Lead" in row.body for row in logs)
    assert {row.recipient for row in logs} == {"01790000011", "01790000012"}

    # Guessing another user's lead id queues nothing.
    other = db.scalar(select(CrmLead).where(CrmLead.name == "Someone Else"))
    guessed = client.post(f"{API}/sms/send", headers=rep_headers, json={"lead_ids": [other.id], "body": "hi"})
    assert guessed.json()["queued"] == 0

    own = client.get(f"{API}/sms/logs", headers=rep_headers).json()
    assert own["total"] == 2
    assert client.get(f"{API}/sms/logs", headers=admin, params={"status": "disabled"}).json()["total"] == 2
    assert client.get(f"{API}/sms/logs", headers=admin, params={"search": "Lead A"}).json()["total"] == 1
    assert client.get(f"{API}/sms/logs", headers=admin, params={"status": "sent"}).json()["total"] == 0
    today = local_today(db).isoformat()
    assert client.get(f"{API}/sms/logs", headers=admin, params={"date_from": today, "date_to": today}).json()["total"] == 2

    # The lead's own SMS tab reads the same logs.
    lead_a = client.get(f"{API}/leads", headers=admin, params={"search": "Rep Lead A"}).json()["items"][0]
    detail = client.get(f"{API}/leads/{lead_a['id']}", headers=admin).json()
    sms = [item for item in detail["messages"] if item["channel"] == "sms"]
    assert len(sms) == 1 and sms[0]["status"] == "disabled"


def test_birthday_and_anniversary_wishes_use_a_date_range(client, db):
    admin = auth_headers(login(client))
    today = local_today(db)
    _create_lead(client, admin, name="Birthday Today", mobile="01790000021", birth_date=today.replace(year=1990).isoformat())
    soon = today + timedelta(days=3)
    _create_lead(client, admin, name="Birthday Soon", mobile="01790000022", birth_date=soon.replace(year=1985).isoformat())
    far = today + timedelta(days=20)
    _create_lead(client, admin, name="Birthday Far", mobile="01790000023", birth_date=far.replace(year=1985).isoformat())
    _create_lead(client, admin, name="Anniversary Today", mobile="01790000024", anniversary_date=today.replace(year=2015).isoformat())

    base = {"body": "Happy birthday {customer_name}", "wish_type": "birthday"}
    default = client.post(f"{API}/sms/preview", headers=admin, json=base).json()
    assert default["recipients"] == 1  # today only
    ranged = client.post(
        f"{API}/sms/preview",
        headers=admin,
        json={**base, "wish_date_from": today.isoformat(), "wish_date_to": (today + timedelta(days=7)).isoformat()},
    ).json()
    assert ranged["recipients"] == 2
    anniversary = client.post(f"{API}/sms/preview", headers=admin, json={**base, "wish_type": "anniversary"}).json()
    assert anniversary["recipients"] == 1
    sent = client.post(f"{API}/sms/send", headers=admin, json=base).json()
    assert sent["queued"] == 1
    assert db.scalar(select(MessageLog.body)) == "Happy birthday Birthday Today"
