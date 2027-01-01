from __future__ import annotations

import json
import ssl
from contextlib import asynccontextmanager
from typing import AsyncIterator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from .config import Settings, get_settings


def build_engine(settings: Settings) -> AsyncEngine:
    url = settings.sqlalchemy_database_url
    if not url:
        raise RuntimeError(
            "DATABASE_URL is not configured. Add your Supabase PostgreSQL connection "
            "string to backend/.env (see backend/.env.example)."
        )

    connect_args: dict = {}
    engine_kwargs: dict = {
        "echo": settings.database_echo,
        "pool_pre_ping": True,
        "pool_size": settings.db_pool_size,
        "max_overflow": settings.db_max_overflow,
        "pool_recycle": settings.db_pool_recycle_seconds,
    }

    if url.startswith("postgresql+asyncpg://"):
        parts = urlsplit(url)
        query = dict(parse_qsl(parts.query, keep_blank_values=True))
        sslmode = query.pop("sslmode", "").lower()
        ssl_query = query.pop("ssl", "").lower()
        query.pop("pgbouncer", None)

        # asyncpg expects `ssl=` (not libpq's `sslmode=`). Supabase's pooler
        # requires TLS, so translate the usual sslmode values accordingly.
        hostname = (parts.hostname or "").lower()
        is_supabase_host = hostname.endswith(".supabase.co") or hostname.endswith(
            ".pooler.supabase.com"
        )
        if sslmode == "verify-full" or ssl_query == "verify-full":
            connect_args["ssl"] = ssl.create_default_context()
        elif sslmode in {"require", "verify-ca"} or ssl_query in {"require", "true", "1"}:
            connect_args["ssl"] = "require"
        elif sslmode in {"disable", "allow", "prefer"} or ssl_query in {"disable", "false", "0"}:
            connect_args["ssl"] = False
        elif is_supabase_host:
            # Pasting a connection string without `?sslmode=require` should
            # still work: Supabase requires TLS on both direct and pooler hosts.
            connect_args["ssl"] = "require"

        # Supavisor's transaction pooler (port 6543) cannot keep server-side
        # prepared statements between queries. Disable asyncpg's statement
        # cache for that port so pgbouncer-style pooling works reliably.
        if parts.port == 6543:
            query["prepared_statement_cache_size"] = "0"
            connect_args["statement_cache_size"] = 0

        clean_url = urlunsplit(
            (parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment)
        )
        engine_kwargs["connect_args"] = connect_args
        return create_async_engine(clean_url, **engine_kwargs)

    return create_async_engine(url, **engine_kwargs)


def build_session_factory(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(engine, expire_on_commit=False, autoflush=False)


_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    global _engine
    if _engine is None:
        _engine = build_engine(get_settings())
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    global _session_factory
    if _session_factory is None:
        _session_factory = build_session_factory(get_engine())
    return _session_factory


def set_engine(engine: AsyncEngine | None) -> None:
    """Used by tests to swap the engine/session factory cleanly."""
    global _engine, _session_factory
    _engine = engine
    _session_factory = build_session_factory(engine) if engine is not None else None


async def dispose_engine() -> None:
    global _engine, _session_factory
    if _engine is not None:
        await _engine.dispose()
    _engine = None
    _session_factory = None


def is_postgres(session: AsyncSession) -> bool:
    bind = session.get_bind()
    return bind.dialect.name == "postgresql"


async def get_db() -> AsyncIterator[AsyncSession]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        yield session


@asynccontextmanager
async def rls_transaction(
    session: AsyncSession,
    user=None,
) -> AsyncIterator[AsyncSession]:
    """
    Run a unit of work with the same database role + JWT claims PostgREST uses.

    The backend connects as the Postgres owner so it can switch roles, then each
    transaction drops into `authenticated` / `anon` with `request.jwt.claims`
    set. That keeps the existing Row Level Security policies and SQL triggers
    (moderation, verification, contributor karma, rating refresh) as the single
    source of truth.
    """
    async with session.begin():
        if is_postgres(session):
            role = "authenticated" if user is not None else "anon"
            # Role names are internal constants, never user input.
            await session.execute(text(f"SET LOCAL ROLE {role}"))
            if user is not None:
                claims = {
                    "sub": str(user.id),
                    "role": "authenticated",
                    "email": user.email or "",
                    "aud": "authenticated",
                    "user_metadata": user.user_metadata or {},
                    "app_metadata": user.app_metadata or {},
                }
            else:
                claims = {"role": "anon"}
            await session.execute(
                text("SELECT set_config('request.jwt.claims', :claims, true)"),
                {"claims": json.dumps(claims)},
            )
        yield session
