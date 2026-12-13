from typing import Any


class AppError(Exception):
    """Application error that renders as {"detail": ..., "code": ...}."""

    def __init__(self, status_code: int, detail: str, code: str = "request_failed", extra: Any = None):
        self.status_code = status_code
        self.detail = detail
        self.code = code
        self.extra = extra
        super().__init__(detail)


def not_found(label: str) -> AppError:
    return AppError(404, f"{label} was not found.", "not_found")


def permission_denied(detail: str = "You do not have permission for this action.") -> AppError:
    return AppError(403, detail, "permission_denied")


def validation_error(detail: str, code: str = "invalid_input") -> AppError:
    return AppError(422, detail, code)
