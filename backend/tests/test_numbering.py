from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.numbering import next_document_number
from app.models import DocumentSequence


def test_document_numbers_are_unique_under_concurrency():
    with ThreadPoolExecutor(max_workers=10) as pool:
        numbers = list(pool.map(lambda _: next_document_number("lead"), range(20)))
    assert len(numbers) == len(set(numbers)) == 20
    assert set(numbers) == {f"L{index:06d}" for index in range(1, 21)}


def test_document_number_resets_yearly(db):
    sequence = db.scalar(select(DocumentSequence).where(DocumentSequence.key == "lead"))
    sequence.next_number = 57
    sequence.last_period = "2020"
    db.commit()

    number = next_document_number("lead")
    assert number == "L000001"

    db.expire_all()
    sequence = db.scalar(select(DocumentSequence).where(DocumentSequence.key == "lead"))
    assert sequence.next_number == 2


def test_unknown_sequence_raises():
    try:
        next_document_number("does_not_exist")
    except ValueError as exc:
        assert "not configured" in str(exc)
    else:  # pragma: no cover
        raise AssertionError("Expected ValueError")
