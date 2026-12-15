from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, me_payload
from app.api.utils import commit_or_conflict
from app.core.config import settings
from app.core.database import get_db, now_utc
from app.core.audit import record_audit
from app.core.errors import AppError
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    refresh_expiry,
    reset_expiry,
    verify_password,
)
from app.services import supabase_auth
from app.services.employees import create_employee_for_user, find_employee_by_code
from app.models import Employee, PasswordResetToken, RefreshToken, Role, User
from app.schemas.auth import (
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserMe,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _issue_tokens(db: Session, user: User, request: Request) -> TokenResponse:
    access_token, expires_in = create_access_token(user.id)
    raw_refresh = generate_opaque_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=refresh_expiry(),
            user_agent=(request.headers.get("user-agent") or "")[:255],
            ip_address=request.client.host if request.client else None,
        )
    )
    db.commit()
    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in=expires_in,
        user=me_payload(db, user),
    )


def _locked_error(user: User, now: datetime) -> AppError | None:
    if user.locked_until and user.locked_until > now:
        minutes = max(1, int((user.locked_until - now).total_seconds() // 60) + 1)
        return AppError(
            429,
            f"Too many failed attempts. Please try again in {minutes} minute(s).",
            "account_locked",
        )
    return None


def _record_failure(db: Session, user: User | None, now: datetime) -> None:
    """Count a wrong password; lock the account after too many in a row."""
    if user is None:
        return
    user.failed_login_attempts += 1
    if user.failed_login_attempts >= settings.login_max_attempts:
        user.locked_until = now + timedelta(minutes=settings.login_lock_minutes)
        user.failed_login_attempts = 0
        db.commit()
        raise AppError(
            429,
            f"Too many failed attempts. Please try again in {settings.login_lock_minutes} minutes.",
            "account_locked",
        )
    db.commit()


def _crm_user_for(db: Session, employee: Employee | None) -> User | None:
    if employee is None:
        return None
    accounts = db.scalars(select(User).where(User.employee_id == employee.id)).all()
    # An employee has at most one active login; older inactive ones only explain a refusal.
    return next((account for account in accounts if account.status == "active"), accounts[0] if accounts else None)


def _create_user_from_supabase(db: Session, account: supabase_auth.SupabaseAccount, employee: Employee | None) -> User:
    """First CRM sign-in of a Supabase staff member: add them as a Customer Representative."""
    email = account.email or (employee.email if employee else None)
    if not email:
        raise AppError(403, "Your Supabase profile has no email. Please contact your administrator.", "no_email")
    if db.scalar(select(User.id).where(User.email == email.lower())):
        raise AppError(
            409,
            "Another CRM user already has this email. Please contact your administrator.",
            "email_in_use",
        )
    role = db.scalar(select(Role).where(Role.slug == "customer_representative"))
    if role is None:
        raise AppError(500, "The Customer Representative role is missing.", "role_missing")
    user = User(
        name=account.full_name,
        email=email.lower(),
        # Never used: the password is checked in Supabase.
        password_hash=hash_password(generate_opaque_token()),
        role_id=role.id,
        branch_id=employee.branch_id if employee else None,
        status="active",
    )
    db.add(user)
    db.flush()
    if employee is None:
        employee = create_employee_for_user(db, user, code=account.job_id)
        employee.phone = (account.phone or "")[:20] or None
    else:
        user.employee_id = employee.id
    record_audit(db, user.id, "create", "user", user.id, new_values={"source": "supabase", "job_id": account.job_id})
    return user


def _supabase_login(payload: LoginRequest, request: Request, db: Session) -> TokenResponse:
    generic_error = AppError(401, "Job ID or password is incorrect.", "invalid_credentials")
    now = now_utc()
    employee = find_employee_by_code(db, payload.job_id)
    user = _crm_user_for(db, employee)
    if user is not None:
        if user.status != "active":
            raise AppError(403, "This account is not active. Please contact your administrator.", "account_inactive")
        locked = _locked_error(user, now)
        if locked:
            raise locked

    try:
        account = supabase_auth.find_account(payload.job_id)
    except supabase_auth.SupabaseUnavailable:
        raise AppError(503, "Sign-in is unavailable right now. Please try again shortly.", "auth_unavailable")

    if account is None or not verify_password(payload.password, account.password_hash):
        _record_failure(db, user, now)
        raise generic_error
    if not account.active:
        raise AppError(403, "This account is not active. Please contact your administrator.", "account_inactive")

    if user is None:
        user = _create_user_from_supabase(db, account, employee)
    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now
    record_audit(db, user.id, "login", "auth", user.id, request=request)
    return _issue_tokens(db, user, request)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    if supabase_auth.enabled():
        return _supabase_login(payload, request, db)

    generic_error = AppError(401, "Job ID or password is incorrect.", "invalid_credentials")
    user = _crm_user_for(db, find_employee_by_code(db, payload.job_id))
    if user is None:
        raise generic_error
    if user.status != "active":
        raise AppError(403, "This account is not active. Please contact your administrator.", "account_inactive")

    now = now_utc()
    locked = _locked_error(user, now)
    if locked:
        raise locked
    if not verify_password(payload.password, user.password_hash):
        _record_failure(db, user, now)
        raise generic_error

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login_at = now
    record_audit(db, user.id, "login", "auth", user.id, request=request)
    return _issue_tokens(db, user, request)


@router.post("/refresh", response_model=TokenResponse)
def refresh(payload: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    token_hash = hash_token(payload.refresh_token)
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    now = now_utc()
    if row is None or row.revoked_at is not None or row.expires_at <= now:
        raise AppError(401, "Your session has expired. Please sign in again.", "invalid_refresh_token")
    user = db.get(User, row.user_id)
    if user is None or user.status != "active":
        raise AppError(401, "This account is not active. Please contact your administrator.", "account_inactive")

    row.revoked_at = now
    access_token, expires_in = create_access_token(user.id)
    raw_refresh = generate_opaque_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=refresh_expiry(),
            user_agent=(request.headers.get("user-agent") or "")[:255],
            ip_address=request.client.host if request.client else None,
        )
    )
    db.commit()
    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in=expires_in,
        user=me_payload(db, user),
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    payload: LogoutRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = now_utc()
    if payload.refresh_token:
        row = db.scalar(
            select(RefreshToken).where(
                RefreshToken.token_hash == hash_token(payload.refresh_token),
                RefreshToken.user_id == current_user.id,
            )
        )
        if row and row.revoked_at is None:
            row.revoked_at = now
    else:
        rows = db.scalars(
            select(RefreshToken).where(
                RefreshToken.user_id == current_user.id, RefreshToken.revoked_at.is_(None)
            )
        ).all()
        for row in rows:
            row.revoked_at = now
    record_audit(db, current_user.id, "logout", "auth", current_user.id, request=request)
    db.commit()
    return MessageResponse(message="You have been signed out.")


def _refuse_if_supabase() -> None:
    if supabase_auth.enabled():
        raise AppError(400, "Passwords are changed in Supabase, not in the CRM.", "password_managed_in_supabase")


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    _refuse_if_supabase()
    email = str(payload.email).strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    reset_token: str | None = None
    if user is not None and user.status == "active":
        reset_token = generate_opaque_token()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(reset_token),
                expires_at=reset_expiry(),
            )
        )
        record_audit(db, user.id, "password_reset_requested", "auth", user.id)
        db.commit()

    response = ForgotPasswordResponse(
        message="If this email is registered, a password reset link has been sent."
    )
    # Email delivery is not connected yet. In development the token is returned so the
    # reset flow can be tested; production never exposes it.
    if not settings.is_production and reset_token:
        response.reset_token = reset_token
    return response


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    _refuse_if_supabase()
    row = db.scalar(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(payload.token))
    )
    now = now_utc()
    if row is None or row.used_at is not None or row.expires_at <= now:
        raise AppError(400, "This reset link is invalid or has expired. Please request a new one.", "invalid_reset_token")
    user = db.get(User, row.user_id)
    if user is None or user.status != "active":
        raise AppError(400, "This account is not active. Please contact your administrator.", "account_inactive")

    user.password_hash = hash_password(payload.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None
    row.used_at = now
    tokens = db.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
    ).all()
    for token in tokens:
        token.revoked_at = now
    record_audit(db, user.id, "password_reset", "auth", user.id, request=request)
    commit_or_conflict(db)
    return MessageResponse(message="Your password has been updated. You can sign in now.")


@router.get("/me", response_model=UserMe)
def me(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return me_payload(db, current_user)
