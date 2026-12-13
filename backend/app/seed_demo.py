"""Demo data for the CRM (never part of the normal seed).

    DEMO_PASSWORD='choose-a-password' python -m app.seed_demo

* Refuses to run when ENVIRONMENT is production.
* The login password comes from the DEMO_PASSWORD environment variable only.
* Everything it creates is labelled DEMO and is skipped when "DEMO Team Alpha"
  already exists, so it is safe to run twice.
* Run ``python -m app.seed`` first (roles, stages and masters must exist).
"""

import os
import random
import sys
from datetime import datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.clock import local_now, local_today
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.numbering import next_document_number
from app.core.security import hash_password
from app.models import (
    CrmArea,
    CrmCallLog,
    CrmCommunicationStatus,
    CrmCustomer,
    CrmDealNegotiation,
    CrmLead,
    CrmLeadActivity,
    CrmLeadAssignment,
    CrmLeadCategory,
    CrmLeadSource,
    CrmLeadStage,
    CrmLeadStageHistory,
    CrmProjectLookup,
    CrmTeam,
    CrmTeamMember,
    CrmVisit,
    CrmVisitPlace,
    CrmVisitStatus,
    Employee,
    Role,
    User,
)

DEMO_TEAM = "DEMO Team Alpha"

# (name, email, role slug, employee code)
DEMO_USERS = [
    ("DEMO Sales Executive 1", "demo.se1@example.com", "sales_executive", "20260001"),
    ("DEMO Sales Executive 2", "demo.se2@example.com", "sales_executive", "20260002"),
    ("DEMO Sales Executive 3", "demo.se3@example.com", "sales_executive", "20260003"),
    ("DEMO Team Leader", "demo.tl@example.com", "team_leader", "20260004"),
    ("DEMO Customer Representative", "demo.cr@example.com", "customer_representative", "20260005"),
    ("DEMO CRM Admin", "demo.crmadmin@example.com", "crm_admin", "20260006"),
]

FIRST_NAMES = [
    "Rahim", "Karim", "Nasrin", "Sultana", "Farhan", "Tania", "Imran", "Shirin", "Mahbub", "Rupa",
    "Jamal", "Salma", "Tareq", "Nipa", "Kamal", "Lipi", "Sohel", "Mitu", "Arif", "Shapla",
]
LAST_NAMES = ["Ahmed", "Hossain", "Rahman", "Khan", "Islam", "Chowdhury", "Akter", "Uddin"]

# Stage name -> communication status used for the demo activity on that lead.
STAGE_ACTIVITY = {
    "New Lead": "Call Received",
    "Follow Up": "Call Back Later",
    "Interested": "Interested",
    "Potential": "Meeting Fixed",
    "High Potential": "Price Negotiation",
    "Token": "Token Money",
    "Booking": "Booking Done",
    "Not Interested": "Not Interested",
    "Not Received": "Call Not Received",
    "Hold": "Decision Pending",
}


def seed_demo(db: Session | None = None, password: str | None = None) -> dict:
    if settings.is_production:
        raise SystemExit("Demo data is never created in production. Nothing was changed.")
    password = password or os.environ.get("DEMO_PASSWORD")
    if not password:
        raise SystemExit("Set the DEMO_PASSWORD environment variable first. Nothing was changed.")

    owns_session = db is None
    session = db or SessionLocal()
    try:
        if session.scalar(select(CrmTeam).where(CrmTeam.name == DEMO_TEAM)):
            return {"skipped": 1, "reason": "Demo data already exists."}

        stages = {row.name: row for row in session.scalars(select(CrmLeadStage)).all()}
        statuses = {row.name: row for row in session.scalars(select(CrmCommunicationStatus)).all()}
        if not stages or not statuses:
            raise SystemExit("Run `python -m app.seed` first. Nothing was changed.")
        sources = list(session.scalars(select(CrmLeadSource).where(CrmLeadSource.is_active.is_(True))).all())
        categories = list(session.scalars(select(CrmLeadCategory).where(CrmLeadCategory.is_active.is_(True))).all())
        areas = list(session.scalars(select(CrmArea).where(CrmArea.is_active.is_(True))).all())
        projects = list(session.scalars(select(CrmProjectLookup).where(CrmProjectLookup.is_active.is_(True))).all())
        places = list(session.scalars(select(CrmVisitPlace).where(CrmVisitPlace.is_active.is_(True))).all())
        visit_statuses = {row.name: row for row in session.scalars(select(CrmVisitStatus)).all()}
        roles = {row.slug: row for row in session.scalars(select(Role)).all()}

        # --------------------------------------------------------------- users
        users: dict[str, User] = {}
        for name, email, role_slug, code in DEMO_USERS:
            employee = session.scalar(select(Employee).where(Employee.employee_code == code))
            if employee is None:
                employee = Employee(employee_code=code, full_name=name, email=email, status="active")
                session.add(employee)
                session.flush()
            user = session.scalar(select(User).where(User.email == email))
            if user is None:
                user = User(
                    name=name,
                    email=email,
                    password_hash=hash_password(password),
                    role_id=roles[role_slug].id,
                    employee_id=employee.id,
                    status="active",
                )
                session.add(user)
                session.flush()
            users[email] = user
        se1, se2, se3 = (users[f"demo.se{i}@example.com"] for i in (1, 2, 3))
        tl = users["demo.tl@example.com"]
        cr = users["demo.cr@example.com"]
        crm_admin = users["demo.crmadmin@example.com"]

        team = CrmTeam(name=DEMO_TEAM, description="DEMO team for testing", leader_user_id=tl.id, is_active=True)
        session.add(team)
        session.flush()
        for member in (tl, se1, se2):
            session.add(CrmTeamMember(team_id=team.id, user_id=member.id))
        session.flush()
        team_of = {tl.id: team.id, se1.id: team.id, se2.id: team.id}

        # --------------------------------------------------------------- leads
        rng = random.Random(20261212)
        now = local_now(session)
        today = local_today(session)
        stage_cycle = [
            "New Lead", "New Lead", "Follow Up", "Follow Up", "Interested", "Potential",
            "High Potential", "Token", "Booking", "Not Interested", "Not Received", "Hold",
        ]
        owners = [se1, se2, se3]
        leads: list[CrmLead] = []
        for index in range(40):
            owner = owners[index % 3]
            stage_name = stage_cycle[index % len(stage_cycle)]
            created = now - timedelta(days=rng.randint(1, 45))
            lead = CrmLead(
                lead_code=next_document_number("lead", session=session),
                lead_date=created.date(),
                name=f"DEMO {rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}",
                mobile=f"0171{index:07d}"[:11],
                address=f"DEMO address {index + 1}, Dhaka",
                lead_source_id=sources[index % len(sources)].id if sources else None,
                lead_category_id=categories[index % len(categories)].id if categories else None,
                area_id=areas[index % len(areas)].id if areas else None,
                project_id=projects[index % len(projects)].id if projects else None,
                assigned_sr_id=owner.id,
                assigned_cr_id=cr.id if index % 5 == 0 else None,
                team_id=team_of.get(owner.id),
                stage_id=stages[stage_name].id,
                status="active",
                created_by=crm_admin.id,
                updated_by=crm_admin.id,
            )
            lead.created_at = created.replace(microsecond=0)
            session.add(lead)
            session.flush()
            leads.append(lead)
            session.add(
                CrmLeadAssignment(
                    lead_id=lead.id, to_user_id=owner.id, assignment_type="assign",
                    assignment_role="sr", note="DEMO data", created_by=crm_admin.id,
                )
            )
            session.add(
                CrmLeadStageHistory(
                    lead_id=lead.id, from_stage_id=None, to_stage_id=stages["New Lead"].id,
                    changed_by=crm_admin.id, reason="manual", note="DEMO data",
                )
            )
            if stage_name != "New Lead":
                session.add(
                    CrmLeadStageHistory(
                        lead_id=lead.id, from_stage_id=stages["New Lead"].id, to_stage_id=stages[stage_name].id,
                        changed_by=owner.id, reason="automation", note="DEMO data",
                    )
                )
            status_name = STAGE_ACTIVITY.get(stage_name)
            if status_name and index % 4 != 3:  # a few leads stay untouched
                last = now - timedelta(days=rng.randint(0, 6), hours=rng.randint(0, 5))
                nxt = datetime.combine(today + timedelta(days=rng.randint(-3, 5)), time(11, 0))
                session.add(
                    CrmLeadActivity(
                        lead_id=lead.id,
                        communication_status_id=statuses[status_name].id,
                        activity_type="call" if index % 2 else "follow_up",
                        comment="DEMO follow-up note",
                        sales_possibility=stages[stage_name].probability,
                        next_activity_type="follow_up",
                        next_activity_at=nxt,
                        created_by=owner.id,
                    )
                )
                lead.last_activity_at = last
                lead.next_activity_at = nxt
                lead.next_activity_type = "follow_up"
                session.add(
                    CrmCallLog(
                        lead_id=lead.id, user_id=owner.id, phone=lead.mobile,
                        call_type="outgoing", duration_seconds=rng.randint(20, 300),
                        call_time=last, notes="DEMO call", source="manual",
                    )
                )
        session.flush()

        # --------------------------------------------------------------- visits
        scheduled = visit_statuses.get("Scheduled")
        visited = visit_statuses.get("Visited")
        for offset, lead in zip((-2, 0, 1, 3, -1), leads[:5]):
            done = offset < 0 and lead is leads[4]
            session.add(
                CrmVisit(
                    lead_id=lead.id,
                    visit_place_id=places[0].id if places else None,
                    visit_date=today + timedelta(days=offset),
                    visit_time="11:00",
                    assigned_user_id=lead.assigned_sr_id,
                    visit_status_id=(visited if done else scheduled).id if (visited and scheduled) else None,
                    note="DEMO visit",
                    outcome="DEMO: client liked the project" if done else None,
                    completed_at=now if done else None,
                    created_by=crm_admin.id,
                )
            )

        # --------------------------------------------------------------- negotiations
        negotiation_lead = next(
            (lead for lead in leads if lead.stage_id == stages["High Potential"].id), leads[0]
        )
        for round_number, (offer, counter) in enumerate(((4_500_000, 4_900_000), (4_700_000, 4_800_000)), start=1):
            session.add(
                CrmDealNegotiation(
                    lead_id=negotiation_lead.id,
                    project_id=projects[0].id if projects else None,
                    property_description="DEMO unit, 3rd floor",
                    client_offer=offer,
                    counter_offer=counter,
                    listed_price=5_000_000,
                    round_number=round_number,
                    status="pending",
                    note="DEMO negotiation",
                    created_by=negotiation_lead.assigned_sr_id,
                )
            )

        # --------------------------------------------------------------- customer
        converted = leads[8]
        converted.status = "converted"
        converted.converted_at = now
        session.add(
            CrmCustomer(
                customer_code=next_document_number("customer", session=session),
                name=converted.name,
                mobile=converted.mobile,
                address=converted.address,
                source_lead_id=converted.id,
                converted_by=crm_admin.id,
            )
        )
        session.commit()
        return {
            "users": len(DEMO_USERS),
            "teams": 1,
            "leads": len(leads),
            "visits": 5,
            "negotiations": 2,
            "customers": 1,
        }
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()


if __name__ == "__main__":  # pragma: no cover
    result = seed_demo()
    print("Demo seed complete:")
    for key, value in result.items():
        print(f"  {key}: {value}")
    if "users" in result:
        print("Demo logins: demo.se1@example.com ... demo.tl@example.com, demo.cr@example.com, demo.crmadmin@example.com")
        print("Password: the DEMO_PASSWORD you provided.")
    sys.exit(0)
