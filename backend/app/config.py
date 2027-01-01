from functools import lru_cache
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration loaded from environment variables / backend/.env."""

    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CampusBazaar API"
    environment: Literal["development", "test", "production"] = "development"
    api_v1_prefix: str = "/api/v1"

    # Supabase PostgreSQL connection string. Both `postgresql://` and
    # `postgresql+asyncpg://` forms are accepted.
    database_url: str = ""

    # Supabase project settings used to verify access tokens.
    supabase_url: str = ""
    # Legacy Supabase JWT secret (HS256). Optional when asymmetric signing keys
    # / JWKS are enabled on the Supabase project.
    supabase_jwt_secret: str = ""
    supabase_jwt_audience: str = "authenticated"
    # Optional override for the JWKS endpoint. Defaults to
    # `<supabase_url>/auth/v1/.well-known/jwks.json`.
    supabase_jwks_url: str = ""

    # Comma-separated list of allowed browser origins.
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,https://campusbazaar01.vercel.app"
    )

    database_echo: bool = False
    db_pool_size: int = 5
    db_max_overflow: int = 10
    db_pool_recycle_seconds: int = 300

    @field_validator("database_url", mode="before")
    @classmethod
    def _strip_database_url(cls, value: str) -> str:
        return (value or "").strip()

    @field_validator("supabase_url", "supabase_jwks_url")
    @classmethod
    def _strip_trailing_slash(cls, value: str) -> str:
        return (value or "").strip().rstrip("/")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def sqlalchemy_database_url(self) -> str:
        """Normalise Supabase/Heroku style URLs for SQLAlchemy's asyncpg driver."""
        url = self.database_url
        if not url:
            return ""
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                url = f"postgresql+asyncpg://{url[len(prefix):]}"
                break
        return url

    @property
    def resolved_jwks_url(self) -> str:
        if self.supabase_jwks_url:
            return self.supabase_jwks_url
        if self.supabase_url:
            return f"{self.supabase_url}/auth/v1/.well-known/jwks.json"
        return ""

    @property
    def supabase_issuer(self) -> str:
        return f"{self.supabase_url}/auth/v1" if self.supabase_url else ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
