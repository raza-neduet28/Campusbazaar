from __future__ import annotations

import uuid
from typing import Annotated, Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .database import get_db
from .errors import AppError
from .models import Profile
from .security import AuthUser, get_current_user

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[AuthUser, Depends(get_current_user)]


def parse_uuid(value: str, label: str = "id") -> uuid.UUID:
    try:
        return uuid.UUID(str(value))
    except (ValueError, AttributeError, TypeError) as exc:
        raise AppError(404, "We could not find that item.") from exc


async def user_is_admin(session: AsyncSession, user: AuthUser) -> bool:
    result = await session.execute(select(Profile.is_admin).where(Profile.id == user.id))
    return bool(result.scalar_one_or_none())


async def require_admin(session: AsyncSession, user: AuthUser) -> None:
    """Raise 403 unless the signed-in student's profile is an admin."""
    if not await user_is_admin(session, user):
        raise AppError(403, "Admin access is required for this action.", "forbidden")


def clean_like_term(value: str | None, max_length: int = 80) -> str:
    """Normalise user search input for a safe ILIKE `%term%` pattern."""
    text = (value or "").strip()[:max_length]
    # Escape LIKE wildcards so a search for "50%" behaves literally.
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def like_pattern(value: str | None) -> str | None:
    cleaned = clean_like_term(value)
    return f"%{cleaned}%" if cleaned else None


def clamp_limit(limit: int | None, default: int = 60, maximum: int = 200) -> int:
    if limit is None:
        return default
    return max(1, min(int(limit), maximum))
