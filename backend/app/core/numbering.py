import threading
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models import DocumentSequence, Setting

# SQLite has no SELECT ... FOR UPDATE. A process lock plus the optimistic
# next_number guard below keeps allocation unique; PostgreSQL additionally
# serialises with a row lock.
_ALLOCATION_LOCK = threading.Lock()


def _period_for(reset_period: str, now: datetime) -> str | None:
    if reset_period == "yearly":
        return now.strftime("%Y")
    if reset_period == "monthly":
        return now.strftime("%Y-%m")
    return None


def _resolve_now(session: Session) -> datetime:
    # Use the company timezone when configured (Bangladesh), falling back to UTC.
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    try:
        tz_name = session.scalar(select(Setting.value).where(Setting.key == "timezone"))
    except Exception:  # pragma: no cover - settings table always exists in the app
        return now
    if isinstance(tz_name, str) and tz_name:
        try:
            from zoneinfo import ZoneInfo

            now = datetime.now(ZoneInfo(tz_name)).replace(tzinfo=None)
        except Exception:
            pass
    return now


def _allocate(session: Session, key: str, now: datetime) -> str | None:
    row = session.execute(
        select(DocumentSequence).where(DocumentSequence.key == key).with_for_update()
    ).scalar_one_or_none()
    if row is None:
        raise ValueError(f"Document sequence '{key}' is not configured.")

    period = _period_for(row.reset_period, now)
    resets = period is not None and row.last_period != period
    number = 1 if resets else row.next_number
    result = session.execute(
        update(DocumentSequence)
        .where(
            DocumentSequence.id == row.id,
            DocumentSequence.next_number == row.next_number,
        )
        .values(next_number=number + 1, last_period=period if period else row.last_period)
    )
    if result.rowcount == 1:
        return f"{row.prefix}{str(number).zfill(row.padding)}"
    return None


def next_document_number(
    key: str,
    *,
    company_timezone: str | None = None,
    session: Session | None = None,
) -> str:
    """Portable equivalent of the PostgreSQL next_document_number() function.

    Opens its own short transaction by default so a number is allocated even
    when the caller later rolls back. Pass ``session`` to allocate inside an
    existing transaction (used by imports, where nested SQLite write sessions
    would deadlock).
    """
    if session is not None:
        now = _resolve_now(session)
        with _ALLOCATION_LOCK:
            number = _allocate(session, key, now)
        if number is None:  # pragma: no cover - only on an impossible race
            raise RuntimeError("Could not allocate a document number. Please try again.")
        return number

    with SessionLocal() as lookup:
        now = _resolve_now(lookup)

    with _ALLOCATION_LOCK:
        for _attempt in range(20):
            with SessionLocal() as own_session:
                number = _allocate(own_session, key, now)
                if number is not None:
                    own_session.commit()
                    return number
                own_session.rollback()
    raise RuntimeError("Could not allocate a document number. Please try again.")
