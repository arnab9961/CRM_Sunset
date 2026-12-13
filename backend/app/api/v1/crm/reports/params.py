from dataclasses import dataclass, replace
from datetime import date
from typing import Literal

from fastapi import Query

PAGE_SIZES = (10, 25, 50, 100)
EXPORT_ROWS = 10000


@dataclass(frozen=True)
class ReportParams:
    date_from: date | None = None
    date_to: date | None = None
    user_id: str | None = None
    team_id: str | None = None
    source_id: str | None = None
    stage_id: str | None = None
    project_id: str | None = None
    search: str | None = None
    sort: str | None = None
    order: Literal["asc", "desc"] = "desc"
    page: int = 1
    page_size: int = 25
    include_junk: bool = False
    # Report-specific extras (ignored by reports that do not use them).
    property_type: str | None = None
    status: str | None = None
    group: str | None = None

    def for_export(self) -> "ReportParams":
        return replace(self, page=1, page_size=EXPORT_ROWS)


def report_params(
    date_from: date | None = None,
    date_to: date | None = None,
    user_id: str | None = None,
    team_id: str | None = None,
    source_id: str | None = None,
    stage_id: str | None = None,
    project_id: str | None = None,
    search: str | None = None,
    sort: str | None = None,
    order: Literal["asc", "desc"] = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    include_junk: bool = False,
    property_type: str | None = None,
    status: str | None = None,
    group: str | None = None,
) -> ReportParams:
    # Only the four page sizes the screens offer are accepted; anything else rounds up.
    size = next((allowed for allowed in PAGE_SIZES if page_size <= allowed), PAGE_SIZES[-1])
    return ReportParams(
        date_from=date_from,
        date_to=date_to,
        user_id=user_id or None,
        team_id=team_id or None,
        source_id=source_id or None,
        stage_id=stage_id or None,
        project_id=project_id or None,
        search=(search or "").strip() or None,
        sort=sort or None,
        order=order,
        page=page,
        page_size=size,
        include_junk=include_junk,
        property_type=property_type or None,
        status=status or None,
        group=group or None,
    )
