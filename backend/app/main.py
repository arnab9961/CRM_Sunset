from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.api.v1 import api_router
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.errors import AppError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.version,
    description="Sunset ERP foundation API: authentication, roles, settings, approvals and audit.",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError):
    body = {"detail": exc.detail, "code": exc.code}
    if exc.extra is not None:
        body["errors"] = exc.extra
    return JSONResponse(status_code=exc.status_code, content=body)


FIELD_LABELS = {
    "email": "Email address",
    "password": "Password",
    "name": "Name",
    "code": "Code",
    "phone": "Mobile number",
    "new_password": "New password",
}


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        location = [str(part) for part in error.get("loc", []) if part not in {"body", "query", "path"}]
        field = ".".join(location) or "form"
        label = FIELD_LABELS.get(location[-1] if location else "", field.replace("_", " ").title())
        message = error.get("msg", "Please check this value.")
        if error.get("type") == "missing":
            message = f"{label} is required."
        elif "email" in error.get("type", ""):
            message = "Please enter a valid email address."
        elif "too_short" in error.get("type", "") or "string_too_short" in error.get("type", ""):
            message = f"{label} is too short."
        else:
            message = message.replace("Value error, ", "")
        errors.append({"field": field, "message": message})
    first = errors[0]["message"] if errors else "Please check the form and try again."
    return JSONResponse(
        status_code=422,
        content={"detail": first, "code": "validation_error", "errors": errors},
    )


@app.exception_handler(IntegrityError)
async def integrity_error_handler(_request: Request, _exc: IntegrityError):
    return JSONResponse(
        status_code=409,
        content={"detail": "This record already exists or is still in use.", "code": "conflict"},
    )


@app.get("/health", tags=["System"])
def health():
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
        database = "ok"
        status = "ok"
    except Exception:
        database = "error"
        status = "degraded"
    return {"status": status, "database": database, "version": settings.version, "service": settings.app_name}


app.include_router(api_router, prefix=settings.api_v1_prefix)
