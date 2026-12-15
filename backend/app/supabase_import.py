"""Add a CRM user for every Supabase staff login that has none.

    python -m app.supabase_import            # show what would be added
    python -m app.supabase_import --apply    # add them

Only reads Supabase. Existing CRM users (and their roles) are never changed.
Roles follow app.services.supabase_users.ROLE_BY_SUPABASE_ROLE.
"""

import argparse
import sys

from app.core.config import settings
from app.core.database import SessionLocal
from app.services import supabase_auth
from app.services.supabase_users import crm_role_slug, import_accounts


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Import Supabase staff as CRM users.")
    parser.add_argument("--apply", action="store_true", help="add the users (default: only show them)")
    args = parser.parse_args(argv)

    if not supabase_auth.enabled():
        print("SUPABASE_DB_URL is not set.")
        return 1
    try:
        accounts = supabase_auth.list_accounts()
    except supabase_auth.SupabaseUnavailable:
        print("Cannot reach Supabase. Check SUPABASE_DB_URL and try again.")
        return 1

    admin_job_id = (settings.admin_job_id or "ADMIN").strip().upper()
    admin_skipped = [a for a in accounts if a.job_id.upper() == admin_job_id]
    accounts = [a for a in accounts if a.job_id.upper() != admin_job_id]

    session = SessionLocal()
    try:
        result = import_accounts(session, accounts, apply=args.apply)
    finally:
        session.rollback()
        session.close()

    roles = {a.job_id: crm_role_slug(a) for a in accounts}
    verb = "Added" if args.apply else "Would add"
    print(f"{verb} {len(result.created)} user(s):")
    for job_id in result.created:
        print(f"  {job_id}  {roles[job_id]}")
    print(f"Already in the CRM: {len(result.already_in_crm)}")
    for job_id in (a.job_id for a in admin_skipped):
        print(f"Skipped {job_id}: the admin's Job ID (ADMIN_JOB_ID).")
    for job_id, reason in result.skipped:
        print(f"Skipped {job_id}: {reason}")
    if not args.apply:
        print("Nothing was saved. Run again with --apply to add them.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
