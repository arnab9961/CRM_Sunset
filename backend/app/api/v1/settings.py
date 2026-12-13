import re

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_permission
from app.api.utils import (
    commit_or_conflict,
    count_query,
    get_or_404,
    page_dict,
    search_clause,
    sort_statement,
)
from app.core.audit import record_audit
from app.core.database import get_db
from app.core.errors import AppError
from app.core.security import encrypt_secret, mask_secret
from app.models import (
    DocumentSequence,
    FinancialYear,
    IntegrationCredential,
    Module,
    PrintTemplate,
    Setting,
    SmsTemplate,
    User,
)
from app.schemas.common import Page
from app.schemas.core import (
    FinancialYearOut,
    FinancialYearPayload,
    IntegrationCredentialOut,
    IntegrationUpsert,
    MessageResponse,
    ModuleOut,
    ModuleUpdate,
    PrintTemplateOut,
    PrintTemplatePayload,
    SettingOut,
    SettingUpdate,
    SmsTemplateOut,
    SmsTemplatePayload,
)

router = APIRouter(tags=["Settings"])


# --------------------------------------------------------------------------- #
# Settings
# --------------------------------------------------------------------------- #
@router.get("/settings", response_model=list[SettingOut])
def list_settings(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return db.scalars(select(Setting).order_by(Setting.group_name, Setting.key)).all()


@router.put("/settings/{key}", response_model=SettingOut)
def update_setting(
    key: str,
    payload: SettingUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "edit")),
):
    setting = db.scalar(select(Setting).where(Setting.key == key))
    if setting is None:
        raise AppError(404, "That setting was not found.", "not_found")
    old = setting.value
    setting.value = payload.value
    setting.updated_by = user.id
    record_audit(
        db, user.id, "update", "setting", setting.id,
        old_values={"key": key, "value": old},
        new_values={"key": key, "value": payload.value},
        request=request,
    )
    db.commit()
    db.refresh(setting)
    return setting


# --------------------------------------------------------------------------- #
# Modules
# --------------------------------------------------------------------------- #
@router.get("/modules", response_model=list[ModuleOut])
def list_modules(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return db.scalars(select(Module).order_by(Module.sort_order)).all()


@router.patch("/modules/{code}", response_model=ModuleOut)
def toggle_module(
    code: str,
    payload: ModuleUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "edit")),
):
    module = db.scalar(select(Module).where(Module.code == code))
    if module is None:
        raise AppError(404, "That module was not found.", "not_found")
    old = module.is_enabled
    module.is_enabled = payload.is_enabled
    record_audit(
        db, user.id, "update", "module", module.id,
        old_values={"is_enabled": old}, new_values={"is_enabled": payload.is_enabled},
        request=request,
    )
    db.commit()
    db.refresh(module)
    return module


# --------------------------------------------------------------------------- #
# Financial years
# --------------------------------------------------------------------------- #
def _clear_other_current_years(db: Session, current_id: str | None = None) -> None:
    rows = db.scalars(select(FinancialYear).where(FinancialYear.is_current.is_(True))).all()
    for row in rows:
        if row.id != current_id:
            row.is_current = False


@router.get("/financial-years", response_model=Page[FinancialYearOut])
def list_financial_years(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission("accounts", "view")),
):
    stmt = select(FinancialYear)
    if search:
        stmt = stmt.where(FinancialYear.name.ilike(f"%{search}%"))
    total = count_query(db, stmt)
    items = db.scalars(
        stmt.order_by(FinancialYear.start_date.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return page_dict(items, total, page, page_size)


@router.post("/financial-years", response_model=FinancialYearOut, status_code=201)
def create_financial_year(
    payload: FinancialYearPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("accounts", "edit")),
):
    if payload.is_current:
        _clear_other_current_years(db)
    year = FinancialYear(**payload.model_dump())
    db.add(year)
    db.flush()
    record_audit(db, user.id, "create", "financial_year", year.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "A financial year with this name already exists.")
    db.refresh(year)
    return year


@router.put("/financial-years/{year_id}", response_model=FinancialYearOut)
def update_financial_year(
    year_id: str,
    payload: FinancialYearPayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("accounts", "edit")),
):
    year = get_or_404(db, FinancialYear, year_id, "Financial year")
    if payload.is_current:
        _clear_other_current_years(db, current_id=year.id)
    for field, value in payload.model_dump().items():
        setattr(year, field, value)
    record_audit(db, user.id, "update", "financial_year", year.id, new_values=payload.model_dump(), request=request)
    commit_or_conflict(db, "Another financial year already uses this name.")
    db.refresh(year)
    return year


@router.delete("/financial-years/{year_id}", response_model=MessageResponse)
def delete_financial_year(
    year_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("accounts", "delete")),
):
    year = get_or_404(db, FinancialYear, year_id, "Financial year")
    record_audit(db, user.id, "delete", "financial_year", year_id, old_values={"name": year.name}, request=request)
    db.delete(year)
    commit_or_conflict(db, "This financial year is in use and cannot be deleted.")
    return MessageResponse(message="Financial year deleted.")


# --------------------------------------------------------------------------- #
# SMS templates
# --------------------------------------------------------------------------- #
@router.get("/sms-templates", response_model=Page[SmsTemplateOut])
def list_sms_templates(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission("settings", "view")),
):
    stmt = select(SmsTemplate)
    clause = search_clause([SmsTemplate.name, SmsTemplate.trigger_key, SmsTemplate.body], search)
    if clause is not None:
        stmt = stmt.where(clause)
    total = count_query(db, stmt)
    items = db.scalars(
        stmt.order_by(SmsTemplate.name).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return page_dict(items, total, page, page_size)


@router.post("/sms-templates", response_model=SmsTemplateOut, status_code=201)
def create_sms_template(
    payload: SmsTemplatePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "edit")),
):
    template = SmsTemplate(**payload.model_dump())
    db.add(template)
    db.flush()
    record_audit(db, user.id, "create", "sms_template", template.id, new_values=payload.model_dump(), request=request)
    db.commit()
    db.refresh(template)
    return template


@router.put("/sms-templates/{template_id}", response_model=SmsTemplateOut)
def update_sms_template(
    template_id: str,
    payload: SmsTemplatePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "edit")),
):
    template = get_or_404(db, SmsTemplate, template_id, "SMS template")
    for field, value in payload.model_dump().items():
        setattr(template, field, value)
    record_audit(db, user.id, "update", "sms_template", template.id, new_values=payload.model_dump(), request=request)
    db.commit()
    db.refresh(template)
    return template


@router.delete("/sms-templates/{template_id}", response_model=MessageResponse)
def delete_sms_template(
    template_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "delete")),
):
    template = get_or_404(db, SmsTemplate, template_id, "SMS template")
    record_audit(db, user.id, "delete", "sms_template", template_id, old_values={"name": template.name}, request=request)
    db.delete(template)
    db.commit()
    return MessageResponse(message="SMS template deleted.")


# --------------------------------------------------------------------------- #
# Print templates
# --------------------------------------------------------------------------- #
@router.get("/print-templates", response_model=Page[PrintTemplateOut])
def list_print_templates(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=200),
    search: str | None = None,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission("settings", "view")),
):
    stmt = select(PrintTemplate)
    clause = search_clause([PrintTemplate.name, PrintTemplate.document_type], search)
    if clause is not None:
        stmt = stmt.where(clause)
    total = count_query(db, stmt)
    items = db.scalars(
        stmt.order_by(PrintTemplate.name).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return page_dict(items, total, page, page_size)


@router.post("/print-templates", response_model=PrintTemplateOut, status_code=201)
def create_print_template(
    payload: PrintTemplatePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "edit")),
):
    template = PrintTemplate(**payload.model_dump())
    db.add(template)
    db.flush()
    record_audit(db, user.id, "create", "print_template", template.id, new_values=payload.model_dump(), request=request)
    db.commit()
    db.refresh(template)
    return template


@router.put("/print-templates/{template_id}", response_model=PrintTemplateOut)
def update_print_template(
    template_id: str,
    payload: PrintTemplatePayload,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "edit")),
):
    template = get_or_404(db, PrintTemplate, template_id, "Print template")
    for field, value in payload.model_dump().items():
        setattr(template, field, value)
    record_audit(db, user.id, "update", "print_template", template.id, new_values=payload.model_dump(), request=request)
    db.commit()
    db.refresh(template)
    return template


@router.delete("/print-templates/{template_id}", response_model=MessageResponse)
def delete_print_template(
    template_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("settings", "delete")),
):
    template = get_or_404(db, PrintTemplate, template_id, "Print template")
    record_audit(db, user.id, "delete", "print_template", template_id, old_values={"name": template.name}, request=request)
    db.delete(template)
    db.commit()
    return MessageResponse(message="Print template deleted.")


# --------------------------------------------------------------------------- #
# Integration credentials (encrypted; masked hints only)
# --------------------------------------------------------------------------- #
PROVIDERS = {"sms", "facebook", "email"}
KEY_PATTERN = re.compile(r"^[a-z0-9_]{2,80}$")


@router.get("/integrations", response_model=list[IntegrationCredentialOut])
def list_integrations(
    provider: str | None = None,
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission("integrations", "view")),
):
    stmt = select(IntegrationCredential)
    if provider:
        stmt = stmt.where(IntegrationCredential.provider == provider)
    return db.scalars(stmt.order_by(IntegrationCredential.provider, IntegrationCredential.key_name)).all()


@router.put("/integrations/{provider}/{key_name}", response_model=IntegrationCredentialOut)
def upsert_integration(
    provider: str,
    key_name: str,
    payload: IntegrationUpsert,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("integrations", "edit")),
):
    if provider not in PROVIDERS:
        raise AppError(422, "That integration provider is not supported yet.", "invalid_provider")
    if not KEY_PATTERN.match(key_name):
        raise AppError(422, "Credential name may only use lowercase letters, numbers and underscores.", "invalid_key")
    row = db.scalar(
        select(IntegrationCredential).where(
            IntegrationCredential.provider == provider, IntegrationCredential.key_name == key_name
        )
    )
    encrypted = encrypt_secret(payload.value)
    hint = mask_secret(payload.value)
    if row is None:
        row = IntegrationCredential(
            provider=provider,
            key_name=key_name,
            encrypted_value=encrypted,
            masked_hint=hint,
            is_active=payload.is_active,
            updated_by=user.id,
        )
        db.add(row)
        action = "create"
    else:
        row.encrypted_value = encrypted
        row.masked_hint = hint
        row.is_active = payload.is_active
        row.updated_by = user.id
        action = "update"
    db.flush()
    record_audit(
        db, user.id, action, "integration_credential", row.id,
        new_values={"provider": provider, "key_name": key_name, "masked_hint": hint, "is_active": payload.is_active},
        request=request,
    )
    db.commit()
    db.refresh(row)
    return row


@router.delete("/integrations/{provider}/{key_name}", response_model=MessageResponse)
def delete_integration(
    provider: str,
    key_name: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("integrations", "edit")),
):
    row = db.scalar(
        select(IntegrationCredential).where(
            IntegrationCredential.provider == provider, IntegrationCredential.key_name == key_name
        )
    )
    if row is None:
        raise AppError(404, "That credential was not found.", "not_found")
    record_audit(
        db, user.id, "delete", "integration_credential", row.id,
        old_values={"provider": provider, "key_name": key_name, "masked_hint": row.masked_hint},
        request=request,
    )
    db.delete(row)
    db.commit()
    return MessageResponse(message="Credential removed.")


# --------------------------------------------------------------------------- #
# Document sequences (read-only in this phase; allocation is server-side)
# --------------------------------------------------------------------------- #
@router.get("/document-sequences")
def list_document_sequences(
    db: Session = Depends(get_db),
    _user: User = Depends(require_permission("settings", "view")),
):
    rows = db.scalars(select(DocumentSequence).order_by(DocumentSequence.key)).all()
    return [
        {
            "key": row.key,
            "prefix": row.prefix,
            "padding": row.padding,
            "next_number": row.next_number,
            "reset_period": row.reset_period,
            "description": row.description,
        }
        for row in rows
    ]
