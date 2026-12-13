"""Company-time helpers.

Convention used by the CRM:

* Business datetimes that users type or read as wall-clock time are stored as
  naive *company local time* (Asia/Dhaka by default): ``next_activity_at``,
  ``last_activity_at``, visit date/time, sold date, junk time.
* Audit-like timestamps (``created_at``, ``updated_at``, ``call_time``) stay
  naive UTC (``now_utc``).

Use :func:`utc_bounds_for_local_dates` to filter a UTC column by local dates.
"""

from datetime import date, datetime, time, timedelta, timezone, tzinfo
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Setting

DEFAULT_TIMEZONE = "Asia/Dhaka"


def company_tz(db: Session) -> tzinfo:
    name = db.scalar(select(Setting.value).where(Setting.key == "timezone"))
    for candidate in (name, DEFAULT_TIMEZONE):
        if isinstance(candidate, str) and candidate:
            try:
                return ZoneInfo(candidate)
            except Exception:
                continue
    # tzdata is missing (common on Windows). Bangladesh has had no DST since 2009.
    return timezone(timedelta(hours=6), "Asia/Dhaka")


def local_now(db: Session) -> datetime:
    """Naive current time in the company time zone."""
    return datetime.now(company_tz(db)).replace(tzinfo=None)


def local_today(db: Session) -> date:
    return local_now(db).date()


def _local_midnight_to_utc(tz, value: date) -> datetime:
    local = datetime.combine(value, time.min).replace(tzinfo=tz)
    return local.astimezone(timezone.utc).replace(tzinfo=None)


def utc_bounds_for_local_dates(
    db: Session, date_from: date | None, date_to: date | None
) -> tuple[datetime | None, datetime | None]:
    """Return ``(start, end)`` naive UTC bounds for an inclusive local date range.

    ``start`` is inclusive and ``end`` is exclusive, so use
    ``column >= start`` and ``column < end``.
    """
    tz = company_tz(db)
    start = _local_midnight_to_utc(tz, date_from) if date_from else None
    end = _local_midnight_to_utc(tz, date_to + timedelta(days=1)) if date_to else None
    return start, end
