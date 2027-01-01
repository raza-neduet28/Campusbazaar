"""
Integration test harness.

These tests run against a real temporary PostgreSQL server (via `pgserver`)
with the project's actual `supabase/schema.sql` applied on top of a tiny shim
that recreates the Supabase pieces the schema depends on:

  * `anon`, `authenticated`, `service_role` roles
  * `auth.users` + `auth.uid()` (reads `request.jwt.claims`, like Supabase)
  * `storage.buckets`, `storage.objects` and `storage.foldername()`

That means Row Level Security, the SQL triggers and the SECURITY DEFINER RPCs
are genuinely exercised - not mocked.
"""

from __future__ import annotations

import os
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import asyncpg
import jwt
import pgserver
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text

REPO_ROOT = Path(__file__).resolve().parents[2]
TEST_JWT_SECRET = "test-jwt-secret-for-campusbazaar-integration-tests"
TEST_SUPABASE_URL = "https://test.supabase.co"

BOOTSTRAP_SQL = """
-- gen_random_uuid() is built into PostgreSQL 13+, so no extension is needed.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

grant usage on schema public to anon, authenticated, service_role;

create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid;
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  owner uuid,
  created_at timestamptz not null default now()
);
alter table storage.objects enable row level security;

create or replace function storage.foldername(name text)
returns text[]
language sql
immutable
as $$
  select string_to_array(name, '/');
$$;

grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;
"""


@pytest.fixture(scope="session")
def pg_server(tmp_path_factory):
    pgdata = tmp_path_factory.mktemp("pgdata") / "data"
    server = pgserver.get_server(pgdata, cleanup_mode="delete")
    yield server
    server.cleanup()


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def pg_uri(pg_server):
    uri = pg_server.get_uri()
    conn = await asyncpg.connect(uri)
    try:
        await conn.execute(BOOTSTRAP_SQL)
        schema_sql = (REPO_ROOT / "supabase" / "schema.sql").read_text(encoding="utf-8")
        await conn.execute(schema_sql)
    finally:
        await conn.close()
    return uri


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def app(pg_uri):
    os.environ["DATABASE_URL"] = pg_uri
    os.environ["SUPABASE_URL"] = TEST_SUPABASE_URL
    os.environ["SUPABASE_JWT_SECRET"] = TEST_JWT_SECRET
    os.environ["SUPABASE_JWT_AUDIENCE"] = "authenticated"
    os.environ["ENVIRONMENT"] = "test"
    os.environ["CORS_ORIGINS"] = "http://localhost:5173"

    from app.config import get_settings
    from app.database import build_engine, dispose_engine, set_engine
    from app.main import create_app

    get_settings.cache_clear()
    settings = get_settings()
    engine = build_engine(settings)
    set_engine(engine)
    application = create_app()
    yield application
    await dispose_engine()


@pytest_asyncio.fixture(autouse=True, loop_scope="session")
async def clean_db(app):
    from app.database import get_engine

    async with get_engine().begin() as conn:
        await conn.execute(
            text(
                "TRUNCATE TABLE public.reviews, public.resources, public.requests, "
                "public.listings, public.profiles, storage.objects, auth.users CASCADE"
            )
        )
    yield


@pytest_asyncio.fixture(loop_scope="session")
async def client(app):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as http_client:
        yield http_client


def make_token(
    user_id: str,
    email: str | None = "student@neduet.edu.pk",
    *,
    secret: str = TEST_JWT_SECRET,
    expires_in: int = 3600,
    extra: dict | None = None,
) -> str:
    now = int(time.time())
    payload = {
        "sub": user_id,
        "aud": "authenticated",
        "role": "authenticated",
        "email": email,
        "iat": now,
        "exp": now + expires_in,
        "iss": f"{TEST_SUPABASE_URL}/auth/v1",
        "user_metadata": {"full_name": "Test Student"},
        "app_metadata": {"provider": "email"},
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, secret, algorithm="HS256")


def headers_for(user_id: str, email: str | None = "student@neduet.edu.pk") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token(str(user_id), email)}"}


class Seeder:
    """Insert fixture rows as the Postgres owner (bypasses RLS), like the SQL editor."""

    def __init__(self, engine):
        self.engine = engine

    async def execute(self, sql: str, params: dict | None = None):
        async with self.engine.begin() as conn:
            result = await conn.execute(text(sql), params or {})
            try:
                return result.mappings().all()
            except Exception:
                return None

    async def profile(
        self,
        *,
        email: str | None = None,
        full_name: str = "Test Student",
        onboarding: bool = True,
        is_admin: bool = False,
        is_verified: bool = False,
        verification_status: str = "none",
        verification_method: str = "none",
    ) -> uuid.UUID:
        pid = uuid.uuid4()
        # Non-.edu.pk by default so the signup trigger does not auto-verify.
        email = email or f"student-{pid.hex[:8]}@example.com"
        async with self.engine.begin() as conn:
            # Inserting the auth user fires handle_new_user(), exactly like a
            # real Supabase signup. Then we set the profile fields we need.
            await conn.execute(
                text(
                    "INSERT INTO auth.users (id, email, raw_user_meta_data) "
                    "VALUES (:id, :email, CAST(:meta AS jsonb))"
                ),
                {"id": pid, "email": email, "meta": f'{{"full_name": "{full_name}"}}'},
            )
            await conn.execute(
                text(
                    """
                    UPDATE public.profiles
                    SET full_name = :full_name,
                        university = 'NED',
                        department = 'Computer Science',
                        semester = '5th Semester',
                        whatsapp = '+923001234567',
                        onboarding_completed = :onboarding,
                        is_admin = :is_admin,
                        is_verified = :is_verified,
                        verification_status = :verification_status,
                        verification_method = :verification_method,
                        verified_at = CASE WHEN :is_verified THEN now() ELSE NULL END,
                        email = :email
                    WHERE id = :id
                    """
                ),
                {
                    "id": pid,
                    "email": email,
                    "full_name": full_name,
                    "onboarding": onboarding,
                    "is_admin": is_admin,
                    "is_verified": is_verified,
                    "verification_status": verification_status,
                    "verification_method": verification_method,
                },
            )
        return pid

    async def listing(
        self,
        user_id: uuid.UUID,
        *,
        title: str = "Calculus textbook",
        category: str = "Used Books",
        university: str = "NED",
        price: int = 1200,
        status: str = "active",
        moderation_status: str = "approved",
        description: str = "Well kept textbook for first year engineering students.",
        subjects_taught: str | None = None,
        rate_type: str | None = None,
        mode: str | None = None,
        offers_free_demo: bool = False,
    ) -> uuid.UUID:
        lid = uuid.uuid4()
        await self.execute(
            """
            INSERT INTO public.listings
              (id, user_id, title, description, category, university, price, status, moderation_status,
               subjects_taught, rate_type, mode, offers_free_demo)
            VALUES
              (:id, :user_id, :title, :description, :category, :university, :price, :status, :moderation_status,
               :subjects_taught, :rate_type, :mode, :offers_free_demo)
            """,
            {
                "id": lid,
                "user_id": user_id,
                "title": title,
                "description": description,
                "category": category,
                "university": university,
                "price": price,
                "status": status,
                "moderation_status": moderation_status,
                "subjects_taught": subjects_taught,
                "rate_type": rate_type,
                "mode": mode,
                "offers_free_demo": offers_free_demo,
            },
        )
        return lid

    async def request(
        self,
        user_id: uuid.UUID,
        *,
        title: str = "Need a scientific calculator",
        category: str = "Tech & Hostel",
        university: str = "NED",
        budget: int = 2500,
        status: str = "open",
        moderation_status: str = "approved",
        request_kind: str = "paid",
        description: str = "Looking for a working scientific calculator in good condition.",
    ) -> uuid.UUID:
        rid = uuid.uuid4()
        await self.execute(
            """
            INSERT INTO public.requests
              (id, user_id, title, description, category, university, budget, status,
               moderation_status, request_kind)
            VALUES
              (:id, :user_id, :title, :description, :category, :university, :budget, :status,
               :moderation_status, :request_kind)
            """,
            {
                "id": rid,
                "user_id": user_id,
                "title": title,
                "description": description,
                "category": category,
                "university": university,
                "budget": budget,
                "status": status,
                "moderation_status": moderation_status,
                "request_kind": request_kind,
            },
        )
        return rid

    async def resource(
        self,
        user_id: uuid.UUID,
        *,
        title: str = "Calculus notes chapter 1",
        university: str = "NED",
        department: str = "Computer Science",
        semester: int = 1,
        course_name: str = "Calculus",
        resource_type: str = "Note",
        moderation_status: str = "approved",
        downloads_count: int = 0,
        file_url: str = "https://example.supabase.co/storage/v1/object/public/study-resources/demo.pdf",
    ) -> uuid.UUID:
        resid = uuid.uuid4()
        await self.execute(
            """
            INSERT INTO public.resources
              (id, uploaded_by, title, description, university, department, semester, course_name,
               resource_type, file_or_link_url, is_external_link, downloads_count, moderation_status)
            VALUES
              (:id, :uploaded_by, :title, '', :university, :department, :semester, :course_name,
               :resource_type, :file_url, false, :downloads_count, :moderation_status)
            """,
            {
                "id": resid,
                "uploaded_by": user_id,
                "title": title,
                "university": university,
                "department": department,
                "semester": semester,
                "course_name": course_name,
                "resource_type": resource_type,
                "file_url": file_url,
                "downloads_count": downloads_count,
                "moderation_status": moderation_status,
            },
        )
        return resid

    async def auth_user(self, *, email: str, full_name: str = "Trigger User") -> uuid.UUID:
        uid = uuid.uuid4()
        async with self.engine.begin() as conn:
            await conn.execute(
                text(
                    "INSERT INTO auth.users (id, email, raw_user_meta_data) "
                    "VALUES (:id, :email, CAST(:meta AS jsonb))"
                ),
                {"id": uid, "email": email, "meta": f'{{"full_name": "{full_name}"}}'},
            )
        return uid

    async def stored_object(self, *, bucket: str, name: str, owner: uuid.UUID | None = None) -> None:
        async with self.engine.begin() as conn:
            await conn.execute(
                text(
                    "INSERT INTO storage.objects (bucket_id, name, owner) VALUES (:bucket, :name, :owner)"
                ),
                {"bucket": bucket, "name": name, "owner": owner},
            )

    async def fetch_one(self, sql: str, params: dict | None = None):
        async with self.engine.begin() as conn:
            result = await conn.execute(text(sql), params or {})
            return result.mappings().first()


@pytest_asyncio.fixture(loop_scope="session")
async def seed(app):
    from app.database import get_engine

    return Seeder(get_engine())
