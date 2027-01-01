from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError, IntegrityError

logger = logging.getLogger("campusbazaar.errors")


class AppError(Exception):
    """Expected, user-facing API error."""

    def __init__(self, status_code: int, message: str, code: str | None = None):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = code


def _constraint_message(text: str) -> str:
    """Turn Postgres/Supabase constraint and RLS errors into friendly copy."""
    message = (text or "").strip()
    lower = message.lower()

    if "row-level security policy" in lower:
        if "onboarding_completed" in lower or '"listings"' in lower or '"requests"' in lower:
            return "Complete your student profile setup before creating posts."
        return "You do not have permission to perform this action."

    if "duplicate key" in lower or "unique constraint" in lower:
        return "That already exists."
    if "listings_tutoring_fields_check" in lower or "requests_tutoring_fields_check" in lower:
        return "Peer Tutoring posts need subjects, a rate type and a session mode."
    if "requests_kind_category_check" in lower:
        return "Free note requests must use the Free Notes category and a zero budget."
    if "profiles_university_check" in lower or "listings_university_check" in lower:
        return "Choose a valid university."
    if "profiles_whatsapp_check" in lower:
        return "Enter a valid Pakistani mobile number, e.g. +923001234567."
    if "rating_check" in lower:
        return "Choose a star rating from 1 to 5."
    if "comment_check" in lower:
        return "Write a review between 3 and 600 characters."
    if "no_self_review" in lower:
        return "You cannot review your own profile."
    if "title_check" in lower:
        return "Check the title length and try again."
    if "description_check" in lower:
        return "Check the description length and try again."
    if "resources_url_check" in lower:
        return "Enter a valid file or link URL."
    if "resources_type_check" in lower:
        return "Choose a valid resource type."
    if "resources_semester_check" in lower:
        return "Choose a semester between 1 and 8."
    if "requests_category_check" in lower or "listings_category_check" in lower:
        return "Choose a valid category."
    if "invalid input syntax for type uuid" in lower:
        return "The requested item could not be found."
    if "foreign key" in lower:
        return "Related record could not be found."
    if "row-level security" in lower:
        return "You do not have permission to perform this action."
    return "Please check the details you entered and try again."


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message, "code": exc.code},
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError):
        errors = exc.errors()
        if errors:
            first = errors[0]
            loc = [str(part) for part in first.get("loc", []) if part not in {"body", "query", "path"}]
            field = ".".join(loc)
            raw = str(first.get("msg", "Invalid value")).replace("Value error, ", "")
            message = f"{field}: {raw}" if field else raw
        else:
            message = "Invalid request."
        return JSONResponse(status_code=422, content={"detail": message, "code": "validation_error"})

    @app.exception_handler(IntegrityError)
    async def handle_integrity_error(_request: Request, exc: IntegrityError):
        raw = str(getattr(exc, "orig", exc))
        return JSONResponse(
            status_code=400,
            content={"detail": _constraint_message(raw), "code": "integrity_error"},
        )

    @app.exception_handler(DBAPIError)
    async def handle_db_error(_request: Request, exc: DBAPIError):
        orig = getattr(exc, "orig", exc)
        sqlstate = getattr(orig, "sqlstate", None) or getattr(orig, "pgcode", None)
        raw = str(orig)

        if sqlstate == "42501" or "permission denied" in raw.lower() or "row-level security" in raw.lower():
            message = (
                "Complete your student profile setup before creating posts."
                if "row-level security" in raw.lower()
                and ("onboarding" in raw.lower() or "listings" in raw.lower() or "requests" in raw.lower())
                else "You do not have permission to perform this action."
            )
            return JSONResponse(status_code=403, content={"detail": message, "code": "forbidden"})
        if sqlstate == "28000":
            return JSONResponse(
                status_code=401,
                content={"detail": raw or "You must be signed in.", "code": "unauthorized"},
            )
        if sqlstate == "P0001" or "raise" in type(orig).__name__.lower():
            return JSONResponse(status_code=400, content={"detail": raw, "code": "database_error"})
        if sqlstate == "23505":
            return JSONResponse(
                status_code=409,
                content={"detail": "That already exists.", "code": "conflict"},
            )
        if sqlstate and str(sqlstate).startswith("23"):
            return JSONResponse(
                status_code=400,
                content={"detail": _constraint_message(raw), "code": "integrity_error"},
            )
        if sqlstate in {"22P02", "22003", "22001"}:
            return JSONResponse(
                status_code=400,
                content={"detail": "Please check the details you entered and try again.", "code": "invalid_input"},
            )

        logger.exception("Unhandled database error: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "The database is not available right now. Please try again.", "code": "database_error"},
        )
