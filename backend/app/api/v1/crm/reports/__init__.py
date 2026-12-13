"""CRM reports: index, run and export (Excel / PDF)."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.api.v1.crm.exports import pdf_response, xlsx_response
from app.api.v1.crm.reports.base import ReportContext
from app.api.v1.crm.reports.definitions import REPORTS
from app.api.v1.crm.reports.params import ReportParams, report_params
from app.core.audit import record_audit
from app.core.database import get_db
from app.core.errors import AppError
from app.models import User

router = APIRouter()
GROUP = "crm_reports"


def _definition(slug: str) -> dict:
    definition = REPORTS.get(slug)
    if definition is None:
        raise AppError(404, "Report was not found.", "not_found")
    return definition


def build_report(db: Session, user: User, slug: str, params: ReportParams) -> dict:
    definition = _definition(slug)
    ctx = ReportContext(db, user, params)
    data = definition["handler"](ctx)
    data.setdefault("totals", None)
    data.setdefault("summary", {})
    data.setdefault("page_size", params.page_size)
    data["limits_note"] = data.get("limits_note") or definition.get("limits_note")
    data.update(
        {
            "slug": slug,
            "title": definition["title"],
            "description": definition["description"],
            "page": params.page,
            "scope_label": ctx.scope["label"],
            "scope": ctx.scope["code"],
            "date_from": params.date_from.isoformat() if params.date_from else None,
            "date_to": params.date_to.isoformat() if params.date_to else None,
            "include_junk": params.include_junk,
        }
    )
    return data


@router.get("/reports")
def report_index(_user: User = Depends(require_permission(GROUP, "view"))):
    return [
        {"slug": slug, "title": item["title"], "description": item["description"]}
        for slug, item in REPORTS.items()
    ]


@router.get("/reports/{slug}")
def run_report(
    slug: str,
    params: ReportParams = Depends(report_params),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    return build_report(db, user, slug, params)


def _cell(value, kind: str):
    if value is None:
        return None
    if kind == "datetime" and isinstance(value, str):
        return value.replace("T", " ")
    return value


@router.get("/reports/{slug}/export")
def export_report(
    slug: str,
    request: Request,
    format: str = "xlsx",
    params: ReportParams = Depends(report_params),
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(GROUP, "view")),
):
    _definition(slug)
    if format not in ("xlsx", "pdf"):
        raise AppError(422, "Choose Excel or PDF for the export.", "invalid_format")
    data = build_report(db, user, slug, params.for_export())
    record_audit(
        db, user.id, "export", "crm_report", None,
        new_values={"report": slug, "format": format, "rows": data["total"]}, request=request,
    )
    db.commit()
    kinds = {item["key"]: item["type"] for item in data["columns"]}
    columns = [(item["key"], item["label"]) for item in data["columns"]]
    rows = [{key: _cell(value, kinds.get(key, "text")) for key, value in row.items()} for row in data["rows"]]
    if data.get("totals"):
        first_key = columns[0][0]
        rows.append({key: _cell(value, kinds.get(key, "text")) for key, value in data["totals"].items()} | {first_key: data["totals"].get(first_key, "Total")})
    summary = {
        "Report": data["title"],
        "Date range": f"{data['date_from'] or 'any'} to {data['date_to'] or 'any'}",
        "Showing": data["scope_label"],
        **{str(key): value for key, value in data["summary"].items()},
    }
    if data.get("limits_note"):
        summary["Note"] = data["limits_note"]
    if data["total"] > len(data["rows"]):
        summary["Rows exported"] = f"{len(data['rows'])} of {data['total']} (export limit)"
    if format == "pdf":
        return pdf_response(data["title"], columns, rows, summary)
    return xlsx_response(f"{slug}-report.xlsx", columns, rows, summary)
