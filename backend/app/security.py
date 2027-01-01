from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

import jwt
from fastapi import Request
from starlette.concurrency import run_in_threadpool

from .config import get_settings
from .errors import AppError

logger = logging.getLogger("campusbazaar.auth")


@dataclass(slots=True)
class AuthUser:
    id: uuid.UUID
    email: str | None = None
    role: str = "authenticated"
    user_metadata: dict[str, Any] = field(default_factory=dict)
    app_metadata: dict[str, Any] = field(default_factory=dict)
    claims: dict[str, Any] = field(default_factory=dict)


@lru_cache(maxsize=8)
def _jwk_client(jwks_url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(jwks_url, cache_keys=True, lifespan=300, timeout=10)


def _decode_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise AppError(401, "Your session is invalid. Please sign in again.", "invalid_token") from exc

    alg = str(header.get("alg") or "")
    if not alg:
        raise AppError(401, "Your session is invalid. Please sign in again.", "invalid_token")

    issuer = settings.supabase_issuer or None
    audience = settings.supabase_jwt_audience or "authenticated"
    decode_kwargs: dict[str, Any] = {
        "algorithms": [alg],
        "audience": audience,
        "options": {"require": ["exp", "sub", "aud"]},
    }
    if issuer:
        decode_kwargs["issuer"] = issuer

    try:
        if alg.startswith("HS"):
            if not settings.supabase_jwt_secret:
                raise AppError(
                    503,
                    "The backend is missing SUPABASE_JWT_SECRET for token verification.",
                    "auth_not_configured",
                )
            return jwt.decode(token, settings.supabase_jwt_secret, **decode_kwargs)

        if alg.startswith(("RS", "ES", "PS", "Ed")):
            jwks_url = settings.resolved_jwks_url
            if not jwks_url:
                raise AppError(
                    503,
                    "The backend is missing SUPABASE_URL / SUPABASE_JWKS_URL for token verification.",
                    "auth_not_configured",
                )
            client = _jwk_client(jwks_url)
            signing_key = client.get_signing_key_from_jwt(token)
            return jwt.decode(token, signing_key.key, **decode_kwargs)

        raise AppError(401, "Unsupported session signing algorithm.", "invalid_token")
    except AppError:
        raise
    except jwt.ExpiredSignatureError as exc:
        raise AppError(401, "Your session has expired. Please sign in again.", "token_expired") from exc
    except jwt.PyJWTError as exc:
        logger.info("Rejected JWT: %s", exc)
        raise AppError(401, "Your session is invalid. Please sign in again.", "invalid_token") from exc
    except Exception as exc:  # JWKS network / parsing problems
        logger.warning("Could not verify Supabase JWT: %s", exc)
        raise AppError(
            503,
            "We could not verify your session right now. Please try again.",
            "auth_unavailable",
        ) from exc


async def verify_token(token: str) -> AuthUser:
    if token.startswith("Bearer "):
        token = token[7:].strip()
    if not token:
        raise AppError(401, "Please sign in to continue.", "unauthorized")

    payload = await run_in_threadpool(_decode_token, token)
    subject = payload.get("sub")
    try:
        user_id = uuid.UUID(str(subject))
    except (ValueError, TypeError) as exc:
        raise AppError(401, "Your session is invalid. Please sign in again.", "invalid_token") from exc

    role = str(payload.get("role") or "authenticated")
    if role != "authenticated":
        raise AppError(403, "This session cannot access student resources.", "forbidden")

    user_metadata = payload.get("user_metadata")
    app_metadata = payload.get("app_metadata")
    return AuthUser(
        id=user_id,
        email=payload.get("email"),
        role=role,
        user_metadata=user_metadata if isinstance(user_metadata, dict) else {},
        app_metadata=app_metadata if isinstance(app_metadata, dict) else {},
        claims=payload,
    )


def _bearer_token(request: Request) -> str | None:
    header = request.headers.get("authorization") or request.headers.get("Authorization")
    if not header:
        return None
    parts = header.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1].strip() or None


async def get_current_user(request: Request) -> AuthUser:
    token = _bearer_token(request)
    if not token:
        raise AppError(401, "Please sign in to continue.", "unauthorized")
    return await verify_token(token)
