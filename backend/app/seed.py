"""Idempotent Phase 0 seed.

Run after migrations:
    python -m app.seed

The admin account is created only from ADMIN_EMAIL / ADMIN_PASSWORD. No password
is ever hardcoded in the repository.
"""

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    ApprovalWorkflow,
    CrmArea,
    CrmCampaign,
    CrmCommunicationStatus,
    CrmLeadCategory,
    CrmLeadSource,
    CrmLeadStage,
    CrmOffer,
    CrmPriceRange,
    CrmProfession,
    CrmProjectLookup,
    CrmRequirementType,
    CrmSetting,
    CrmTaskType,
    CrmVisitPlace,
    CrmVisitStatus,
    FinancialYear,
    Module,
    Notification,
    PermissionGroup,
    PrintTemplate,
    Role,
    RolePermission,
    Setting,
    SmsTemplate,
    User,
    DocumentSequence,
)

PERMISSION_GROUPS = [
    ("crm", "CRM", "crm", 10),
    ("crm_config", "CRM Configuration", "crm", 20),
    ("crm_reports", "CRM Reports", "crm", 30),
    ("crm_sold", "CRM Mark as Sold", "crm", 32),
    ("crm_import", "CRM Import", "crm", 34),
    ("crm_facebook", "CRM Facebook Inbox", "crm", 36),
    ("project", "Project", "project", 40),
    ("inventory", "Inventory", "inventory", 50),
    ("requisition", "Requisition", "requisition", 60),
    ("accounts", "Accounts", "accounts", 70),
    ("billing", "Billing", "billing", 80),
    ("hrm", "HRM", "hrm", 90),
    ("reports", "Reports", "reports", 100),
    ("settings", "Settings", "settings", 110),
    ("user_management", "User Management", "settings", 120),
    ("roles_permissions", "Roles & Permissions", "settings", 130),
    ("approvals", "Approvals", "settings", 140),
    ("audit_logs", "Audit Log", "settings", 150),
    ("integrations", "Integrations", "settings", 160),
    ("import_jobs", "Import Jobs", "settings", 170),
]

ROLES = [
    ("Super Admin", "super_admin", "Full access to every module and setting."),
    ("Admin", "admin", "Day-to-day administration, all modules except protected system changes."),
    ("CRM Admin", "crm_admin", "Manages CRM configuration, leads and CRM reports."),
    ("CRM User", "crm_user", "Works on assigned leads and follow-ups."),
    ("Sales Executive", "sales_executive", "Works on assigned leads and visits."),
    ("Accounts", "accounts", "Accounts and billing operations."),
    ("HRM", "hrm", "Employee, leave and payroll administration."),
    ("Inventory", "inventory", "Inventory and requisition operations."),
    ("Project", "project", "Project setup and project records."),
    ("Viewer", "viewer", "Read-only access for auditors and management."),
    ("Team Leader", "team_leader", "Leads a CRM sales team and sees the team's leads."),
    ("Customer Representative", "customer_representative", "Handles assigned customer representation leads."),
]

MODULES = [
    ("dashboard", "Dashboard", "Company overview for every user.", True, 10),
    ("crm", "CRM", "Leads, follow-ups, visits and customers.", True, 20),
    ("project", "Project", "Projects, BOQ, progress and documents.", False, 30),
    ("inventory", "Inventory", "Items, stock, purchase and property units.", False, 40),
    ("requisition", "Requisition", "Material, service and fund approvals.", False, 50),
    ("accounts", "Accounts", "Chart of accounts, vouchers and ledgers.", False, 60),
    ("billing", "Billing", "Bookings, bills, collection and dues.", False, 70),
    ("hrm", "HRM", "Employees, leave and salary.", False, 80),
    ("reports", "Reports", "Cross-module reports and exports.", False, 90),
]

SETTINGS = [
    ("company_name", "Sunset ERP", "general", "Company display name"),
    ("company_short_name", "Sunset", "general", "Short brand name"),
    ("company_address", "Demo address, Dhaka, Bangladesh", "general", "Company address"),
    ("company_phone", "01XXXXXXXXX", "general", "Company phone"),
    ("company_email", "info@example.com", "general", "Company email"),
    ("currency", "BDT", "general", "Currency code"),
    ("currency_symbol", "৳", "general", "Currency symbol"),
    ("timezone", "Asia/Dhaka", "general", "Company timezone"),
    ("date_format", "d MMM yyyy", "general", "Display date format"),
    ("financial_year_start", "July", "general", "Financial year start month"),
    ("sms_enabled", False, "integrations", "SMS gateway connected"),
    ("facebook_enabled", False, "integrations", "Facebook Lead Ads connected"),
    ("email_enabled", False, "integrations", "SMTP email connected"),
    ("login_throttle_attempts", 5, "security", "Failed logins before a temporary lock"),
]

SEQUENCES = [
    ("lead", "L", 6, "yearly", "CRM lead code"),
    ("customer", "CUS-", 6, "yearly", "CRM customer code"),
    ("requisition", "REQ-", 6, "yearly", "Requisition number"),
    ("purchase", "PO-", 6, "yearly", "Purchase order number"),
    ("voucher", "VCH-", 6, "yearly", "Voucher number"),
    ("invoice", "INV-", 6, "yearly", "Invoice number"),
    ("receipt", "RCP-", 6, "yearly", "Money receipt number"),
    ("work_order", "WO-", 6, "yearly", "Work order number"),
    ("booking", "BKG-", 6, "yearly", "Booking number"),
    ("salary", "SAL-", 6, "monthly", "Salary sheet number"),
]

SMS_TEMPLATES = [
    ("Booking Confirmation", "booking", "Dear {customer_name}, your booking {booking_no} is confirmed. Thank you, {company_name}."),
    ("Payment Received", "payment", "Dear {customer_name}, we received BDT {amount} on {date}. Thank you, {company_name}."),
    ("Payment Reminder", "due", "Dear {customer_name}, BDT {amount} is due on {date} for {booking_no}. Please contact us. {company_name}."),
    ("Welcome Message", "welcome", "Welcome {customer_name}. Thank you for choosing {company_name}. We are happy to help you."),
    ("Birthday Wish", "birthday", "Dear {customer_name}, happy birthday from everyone at {company_name}!"),
    ("Anniversary Wish", "anniversary", "Dear {customer_name}, happy anniversary from {company_name}!"),
    ("Eid Greeting", "eid", "Dear {customer_name}, Eid Mubarak! Warm wishes from everyone at {company_name}."),
    ("Project Update", "project_update", "Dear {customer_name}, here is the latest update on {project_name}. Please contact {company_name} to know more."),
    ("Visit Invitation", "visit_invitation", "Dear {customer_name}, you are invited to visit {project_name} on {date}. Please call us to confirm. {company_name}."),
]

PRINT_TEMPLATES = [
    ("Money Receipt", "receipt", "Small print template for collection receipts."),
    ("Sales Invoice", "invoice", "Standard invoice header, terms and signature block."),
    ("Purchase Order", "purchase_order", "Purchase order print template."),
    ("Payment Voucher", "voucher", "Payment and journal voucher print template."),
    ("Salary Slip", "salary_slip", "Monthly salary slip print template."),
]

WORKFLOWS = [
    ("Material Requisition", "requisition", "Approval layers for material requisitions."),
    ("Purchase Order", "purchase", "Approval layers for purchase orders."),
    ("Payment Voucher", "voucher", "Approval layers for payment vouchers."),
    ("Deal Negotiation", "deal_negotiation", "Approval layers for negotiated deals."),
]

# role slug -> group code -> (view_all, view, edit, delete)
ALL = (True, True, True, True)
VIEW = (False, True, False, False)
EDIT = (False, True, True, False)

MATRIX = {
    "super_admin": {code: ALL for code, *_ in PERMISSION_GROUPS},
    "admin": {code: ALL for code, *_ in PERMISSION_GROUPS},
    "crm_admin": {
        "crm": ALL,
        "crm_config": ALL,
        "crm_reports": ALL,
        "crm_sold": ALL,
        "crm_import": ALL,
        "crm_facebook": ALL,
        "reports": ALL,
        "settings": VIEW,
        "user_management": VIEW,
        "approvals": EDIT,
        "project": VIEW,
        "inventory": VIEW,
        "billing": VIEW,
    },
    "crm_user": {
        "crm": EDIT,
        "crm_config": VIEW,
        "crm_reports": VIEW,
        "reports": VIEW,
        "project": VIEW,
        "inventory": VIEW,
    },
    "sales_executive": {
        "crm": EDIT,
        "crm_config": VIEW,
        "crm_reports": VIEW,
        "reports": VIEW,
        "project": VIEW,
        "inventory": VIEW,
    },
    "accounts": {
        "accounts": ALL,
        "billing": ALL,
        "reports": VIEW,
        "requisition": VIEW,
        "approvals": EDIT,
    },
    "hrm": {
        "hrm": ALL,
        "reports": VIEW,
        "approvals": EDIT,
    },
    "inventory": {
        "inventory": ALL,
        "requisition": ALL,
        "reports": VIEW,
        "approvals": EDIT,
    },
    "project": {
        "project": ALL,
        "reports": VIEW,
        "inventory": VIEW,
        "requisition": VIEW,
    },
    "viewer": {code: VIEW for code, *_ in PERMISSION_GROUPS},
    "team_leader": {
        "crm": EDIT,
        "crm_config": VIEW,
        "crm_reports": VIEW,
        "crm_sold": EDIT,
        "crm_import": EDIT,
        "reports": VIEW,
        "project": VIEW,
        "inventory": VIEW,
    },
    "customer_representative": {
        "crm": EDIT,
        "crm_config": VIEW,
        "crm_reports": VIEW,
        "reports": VIEW,
        "project": VIEW,
        "inventory": VIEW,
    },
}

# The 17 lead stages in the order and with the probabilities (%) from the brief.
CRM_LEAD_STAGES = [
    ("New Assignment", 5),
    ("New Lead", 10),
    ("Not Interested", 0),
    ("Not Received", 5),
    ("Cancel", 0),
    ("Hold", 10),
    ("EMI", 60),
    ("Booking", 80),
    ("Token", 70),
    ("High Potential", 75),
    ("Potential", 50),
    ("Follow Up", 30),
    ("EXCHANGE", 40),
    ("Sold", 100),
    ("Interested", 40),
    ("Token Lead", 65),
    ("Registration & Handover", 100),
]

# Default position in the sales funnel report (an editable assumption).
# Stages not listed here are outside the funnel (funnel_order stays empty).
CRM_FUNNEL_ORDER = {
    "New Assignment": 1,
    "New Lead": 2,
    "Follow Up": 3,
    "Interested": 4,
    "Potential": 5,
    "High Potential": 6,
    "Token Lead": 7,
    "Token": 8,
    "Booking": 9,
    "Sold": 10,
    "Registration & Handover": 11,
}

# 20 communication statuses from the brief. Only five map to a stage by default.
CRM_COMMUNICATION_STATUSES = [
    ("Call Received", None),
    ("Call Not Received", None),
    ("Busy", None),
    ("Switched Off", None),
    ("Wrong Number", None),
    ("Interested", "Interested"),
    ("Not Interested", "Not Interested"),
    ("Call Back Later", None),
    ("Visit Scheduled", "Follow Up"),
    ("Visit Done", None),
    ("Meeting Fixed", None),
    ("Price Negotiation", None),
    ("Token Money", "Token"),
    ("Booking Done", "Booking"),
    ("WhatsApp Sent", None),
    ("SMS Sent", None),
    ("Email Sent", None),
    ("Number Collected", None),
    ("Decision Pending", None),
    ("Will Visit Later", None),
]

CRM_MASTERS = [
    ("lead_categories", CrmLeadCategory, ["Hot", "Warm", "Cold"]),
    (
        "professions",
        CrmProfession,
        ["Service", "Business", "Doctor", "Engineer", "Teacher", "Housewife", "Student", "Other"],
    ),
    (
        "lead_sources",
        CrmLeadSource,
        ["Facebook", "Lead Fair", "Personal", "Walk-in", "Phone Call", "Website", "Referral"],
    ),
    (
        "areas",
        CrmArea,
        [
            "Dhanmondi",
            "Gulshan",
            "Banani",
            "Uttara",
            "Mirpur",
            "Mohammadpur",
            "Bashundhara",
            "Savar",
            "Purbachal",
            "Chattogram",
        ],
    ),
    ("visit_places", CrmVisitPlace, ["Office", "Project Site", "Client Home", "Client Office"]),
    (
        "task_types",
        CrmTaskType,
        ["Follow-up Call", "Site Visit", "Document Collection", "Payment Follow-up", "Meeting"],
    ),
    ("requirement_types", CrmRequirementType, ["Flat", "Land", "Plot", "Commercial Space"]),
    ("visit_statuses", CrmVisitStatus, ["Scheduled", "Visited", "Cancelled", "Missed"]),
    (
        "offers",
        CrmOffer,
        ["5% Discount", "10% Discount", "Free Parking", "Booking Waiver", "Custom Offer"],
    ),
]

CRM_PROJECTS = ["Sunset Project One", "Sunset Green Valley", "Sunset Lake View"]
CRM_CAMPAIGNS = ["Facebook Lead Form", "Eid Campaign", "Winter Campaign"]
CRM_PRICE_RANGES = [
    ("Below 50 Lakh", 0, 5_000_000),
    ("50-80 Lakh", 5_000_000, 8_000_000),
    ("80 Lakh-1 Crore", 8_000_000, 10_000_000),
    ("1-2 Crore", 10_000_000, 20_000_000),
    ("Above 2 Crore", 20_000_000, 0),
]

CRM_SETTINGS = [
    ("facebook_auto_assign_enabled", False, "Auto-assign new Facebook leads using performance scores"),
    ("facebook_auto_assign_weights", {"conversion": 0.5, "follow_up": 0.3, "load": 0.2}, "Weights for Facebook performance auto-assignment"),
    # An empty list means nobody is eligible (opt-in).
    ("facebook_eligible_user_ids", [], "Sales users eligible for Facebook auto-assignment"),
]


def _get_or_create(db: Session, model, defaults: dict, **filters):
    row = db.scalar(select(model).filter_by(**filters))
    if row is None:
        row = model(**filters, **defaults)
        db.add(row)
        db.flush()
    return row


def seed(db: Session | None = None) -> dict:
    owns_session = db is None
    session = db or SessionLocal()
    summary: dict[str, int] = {}
    try:
        groups_by_code: dict[str, PermissionGroup] = {}
        for code, name, module, sort_order in PERMISSION_GROUPS:
            group = _get_or_create(
                session,
                PermissionGroup,
                {"name": name, "module": module, "sort_order": sort_order},
                code=code,
            )
            groups_by_code[code] = group

        roles_by_slug: dict[str, Role] = {}
        for name, slug, description in ROLES:
            role = _get_or_create(
                session,
                Role,
                {"name": name, "description": description, "is_system": True},
                slug=slug,
            )
            roles_by_slug[slug] = role

        for slug, matrix in MATRIX.items():
            role = roles_by_slug[slug]
            # Add only the missing (role, group) rows so permissions edited in the
            # Roles screen are never overwritten, but new groups reach old roles.
            have = set(
                session.scalars(
                    select(RolePermission.permission_group_id).where(RolePermission.role_id == role.id)
                ).all()
            )
            for code, (view_all, view, edit, delete) in matrix.items():
                if groups_by_code[code].id in have:
                    continue
                session.add(
                    RolePermission(
                        role_id=role.id,
                        permission_group_id=groups_by_code[code].id,
                        view_all=view_all,
                        view=view,
                        edit=edit,
                        delete=delete,
                    )
                )

        for code, name, description, enabled, sort_order in MODULES:
            _get_or_create(
                session,
                Module,
                {"name": name, "description": description, "is_enabled": enabled, "sort_order": sort_order},
                code=code,
            )

        for key, value, group_name, description in SETTINGS:
            _get_or_create(
                session,
                Setting,
                {"value": value, "group_name": group_name, "description": description},
                key=key,
            )

        for key, prefix, padding, reset_period, description in SEQUENCES:
            _get_or_create(
                session,
                DocumentSequence,
                {"prefix": prefix, "padding": padding, "next_number": 1, "reset_period": reset_period, "description": description},
                key=key,
            )

        # Older databases were seeded with the prefix "LEAD-". Fix it only while
        # no lead code has been issued yet.
        lead_sequence = session.scalar(select(DocumentSequence).where(DocumentSequence.key == "lead"))
        if lead_sequence and lead_sequence.prefix == "LEAD-" and lead_sequence.next_number == 1:
            lead_sequence.prefix = "L"

        crm_module = session.scalar(select(Module).where(Module.code == "crm"))
        if (
            crm_module is not None
            and not crm_module.is_enabled
            and lead_sequence is not None
            and lead_sequence.next_number == 1
        ):
            # Fresh CRM (no lead code issued): turn the module on.
            crm_module.is_enabled = True

        for name, trigger_key, body in SMS_TEMPLATES:
            _get_or_create(
                session,
                SmsTemplate,
                {"trigger_key": trigger_key, "body": body, "is_active": True},
                name=name,
            )

        for name, document_type, description in PRINT_TEMPLATES:
            _get_or_create(
                session,
                PrintTemplate,
                {
                    "document_type": document_type,
                    "header": "{company_name}",
                    "footer": "Generated by Sunset ERP",
                    "terms": "This is a system-generated document.",
                    "signature": "Authorised Signature",
                    "is_default": True,
                },
                name=name,
            )

        for name, document_type, description in WORKFLOWS:
            _get_or_create(
                session,
                ApprovalWorkflow,
                {"name": name, "description": description, "is_active": True},
                document_type=document_type,
            )

        # ------------------------------------------------------------------ #
        # CRM masters
        # ------------------------------------------------------------------ #
        stages_by_name: dict[str, CrmLeadStage] = {}
        for index, (name, probability) in enumerate(CRM_LEAD_STAGES, start=1):
            stage = _get_or_create(
                session,
                CrmLeadStage,
                {
                    "probability": probability,
                    "sort_order": index * 10,
                    "funnel_order": CRM_FUNNEL_ORDER.get(name),
                    "is_active": True,
                },
                name=name,
            )
            stages_by_name[name] = stage

        for index, (name, stage_name) in enumerate(CRM_COMMUNICATION_STATUSES, start=1):
            _get_or_create(
                session,
                CrmCommunicationStatus,
                {
                    "mapped_stage_id": stages_by_name[stage_name].id if stage_name else None,
                    "sort_order": index * 10,
                    "is_active": True,
                },
                name=name,
            )

        for _key, model, names in CRM_MASTERS:
            for index, name in enumerate(names, start=1):
                _get_or_create(
                    session,
                    model,
                    {"sort_order": index * 10, "is_active": True},
                    name=name,
                )

        for index, name in enumerate(CRM_PROJECTS, start=1):
            _get_or_create(session, CrmProjectLookup, {"sort_order": index * 10, "is_active": True}, name=name)

        for index, name in enumerate(CRM_CAMPAIGNS, start=1):
            _get_or_create(session, CrmCampaign, {"sort_order": index * 10, "is_active": True}, name=name)

        for index, (name, minimum, maximum) in enumerate(CRM_PRICE_RANGES, start=1):
            _get_or_create(
                session,
                CrmPriceRange,
                {"min_amount": minimum, "max_amount": maximum, "sort_order": index * 10, "is_active": True},
                name=name,
            )

        for key, value, description in CRM_SETTINGS:
            _get_or_create(
                session,
                CrmSetting,
                {"value": value, "description": description},
                key=key,
            )

        _get_or_create(
            session,
            FinancialYear,
            {"start_date": date(2026, 7, 1), "end_date": date(2027, 6, 30), "is_current": True, "is_closed": False},
            name="FY 2026-2027",
        )

        admin_created = False
        admin = None
        if settings.admin_email and settings.admin_password:
            email = settings.admin_email.strip().lower()
            admin = session.scalar(select(User).where(User.email == email))
            if admin is None:
                admin = User(
                    name=settings.admin_name,
                    email=email,
                    password_hash=hash_password(settings.admin_password),
                    role_id=roles_by_slug["super_admin"].id,
                    status="active",
                )
                session.add(admin)
                session.flush()
                admin_created = True
                session.add(
                    Notification(
                        user_id=admin.id,
                        title="Welcome to Sunset ERP",
                        message="Your foundation is ready. Start with Settings to add branches, employees and users.",
                        notification_type="info",
                    )
                )
        else:
            print("ADMIN_EMAIL / ADMIN_PASSWORD not set - no admin account was created.")

        session.commit()
        summary = {
            "permission_groups": len(PERMISSION_GROUPS),
            "roles": len(ROLES),
            "modules": len(MODULES),
            "settings": len(SETTINGS),
            "document_sequences": len(SEQUENCES),
            "sms_templates": len(SMS_TEMPLATES),
            "print_templates": len(PRINT_TEMPLATES),
            "approval_workflows": len(WORKFLOWS),
            "crm_lead_stages": len(CRM_LEAD_STAGES),
            "crm_communication_statuses": len(CRM_COMMUNICATION_STATUSES),
            "crm_masters": sum(len(names) for _key, _model, names in CRM_MASTERS) + len(CRM_PROJECTS) + len(CRM_CAMPAIGNS) + len(CRM_PRICE_RANGES),
            "admin_created": int(admin_created),
        }
        return summary
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()


if __name__ == "__main__":  # pragma: no cover
    result = seed()
    print("Seed complete:")
    for key, value in result.items():
        print(f"  {key}: {value}")
