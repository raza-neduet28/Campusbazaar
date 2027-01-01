from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import dispose_engine, get_engine
from .errors import register_exception_handlers
from .routers import admin, listings, profiles, requests, resources, reviews

logger = logging.getLogger("campusbazaar")
API_VERSION = "1.0.0"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.database_url:
        # Warm up the pool at boot so a bad DATABASE_URL fails fast in logs.
        get_engine()
    else:
        logger.warning("DATABASE_URL is not configured; database endpoints will fail until it is set.")
    yield
    await dispose_engine()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=API_VERSION,
        description=(
            "CampusBazaar API layer. Supabase Auth issues the bearer tokens and "
            "Supabase Storage holds uploaded files; this service owns all "
            "PostgreSQL reads and writes and runs them under the existing RLS "
            "policies and SQL triggers."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
        max_age=600,
    )

    register_exception_handlers(app)

    @app.get("/", tags=["meta"])
    async def root():
        return {
            "name": settings.app_name,
            "version": API_VERSION,
            "docs": "/docs",
            "health": "/health",
            "api": settings.api_v1_prefix,
        }

    @app.get("/health", tags=["meta"])
    async def health():
        return {"status": "ok", "version": API_VERSION}

    for module in (profiles, listings, requests, resources, reviews, admin):
        app.include_router(module.router, prefix=settings.api_v1_prefix)

    return app


app = create_app()
