from __future__ import annotations

from fastapi import APIRouter
from sqlalchemy import select, text, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import selectinload

from ..database import is_postgres, rls_transaction
from ..dependencies import CurrentUser, DbSession, parse_uuid
from ..errors import AppError
from ..models import Listing, Profile, RequestPost, Resource
from ..schemas import ProfileUpdate, StudentIdSubmission
from ..security import AuthUser
from ..serializers import (
    serialize_listing,
    serialize_profile_full,
    serialize_profile_public,
    serialize_request,
    serialize_resource,
)

router = APIRouter(prefix="/profiles", tags=["profiles"])

OWN_ONBOARDING_FIELDS = (
    "full_name",
    "university",
    "department",
    "semester",
    "whatsapp",
    "onboarding_completed",
)


async def _get_or_create_profile(session, user: AuthUser) -> Profile:
    profile = await session.get(Profile, user.id)
    if profile is not None:
        return profile

    email = (user.email or "").strip().lower()
    metadata_name = str(user.user_metadata.get("full_name") or "").strip()
    fallback_name = metadata_name or email.split("@")[0] or "Student"

    if is_postgres(session):
        await session.execute(
            pg_insert(Profile)
            .values(id=user.id, email=email, full_name=fallback_name[:100])
            .on_conflict_do_nothing(index_elements=[Profile.id])
        )
    else:
        session.add(Profile(id=user.id, email=email, full_name=fallback_name[:100]))
        await session.flush()

    profile = await session.get(Profile, user.id)
    if profile is None:
        raise AppError(500, "Could not load your profile. Please try again.")
    return profile


@router.get("/me")
async def get_my_profile(session: DbSession, user: CurrentUser):
    async with rls_transaction(session, user):
        profile = await _get_or_create_profile(session, user)
        return serialize_profile_full(profile)


@router.patch("/me")
async def update_my_profile(payload: ProfileUpdate, session: DbSession, user: CurrentUser):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise AppError(400, "No profile changes were provided.")

    for required_field in ("full_name", "onboarding_completed"):
        if required_field in data and data[required_field] is None:
            raise AppError(400, f"{required_field} cannot be empty.")

    async with rls_transaction(session, user):
        await _get_or_create_profile(session, user)
        result = await session.execute(
            update(Profile)
            .where(Profile.id == user.id)
            .values(**data)
            .returning(Profile)
            .execution_options(synchronize_session=False)
        )
        profile = result.scalar_one_or_none()
        if profile is None:
            raise AppError(404, "We could not find your profile.")
        return serialize_profile_full(profile)


@router.post("/me/student-id")
async def submit_student_id(payload: StudentIdSubmission, session: DbSession, user: CurrentUser):
    async with rls_transaction(session, user):
        await session.execute(
            text("SELECT id FROM public.submit_student_id(CAST(:storage_path AS text))"),
            {"storage_path": payload.storage_path},
        )
        profile = await session.get(Profile, user.id)
        if profile is None:
            raise AppError(404, "We could not find your profile.")
        return serialize_profile_full(profile)


@router.get("/me/posts")
async def get_my_posts(session: DbSession, user: CurrentUser):
    async with rls_transaction(session, user):
        listings_result = await session.execute(
            select(Listing)
            .where(Listing.user_id == user.id)
            .order_by(Listing.created_at.desc())
            .limit(100)
        )
        requests_result = await session.execute(
            select(RequestPost)
            .where(RequestPost.user_id == user.id)
            .order_by(RequestPost.created_at.desc())
            .limit(100)
        )
        resources_result = await session.execute(
            select(Resource)
            .where(Resource.uploaded_by == user.id)
            .order_by(Resource.created_at.desc())
            .limit(100)
        )
        return {
            "listings": [
                serialize_listing(row, variant="own", owner_variant=None)
                for row in listings_result.scalars().all()
            ],
            "requests": [
                serialize_request(row, variant="own", owner_variant=None)
                for row in requests_result.scalars().all()
            ],
            "resources": [
                serialize_resource(row, include_uploader=False)
                for row in resources_result.scalars().all()
            ],
        }


@router.get("/{user_id}/public")
async def get_public_profile(user_id: str, session: DbSession, user: CurrentUser):
    profile_id = parse_uuid(user_id)
    async with rls_transaction(session, user):
        profile = await session.get(Profile, profile_id)
        if profile is None:
            raise AppError(404, "Student profile not found.")
        return serialize_profile_public(profile)


@router.get("/{user_id}/overview")
async def get_public_profile_overview(user_id: str, session: DbSession, user: CurrentUser):
    profile_id = parse_uuid(user_id)
    async with rls_transaction(session, user):
        profile = await session.get(Profile, profile_id)
        if profile is None:
            raise AppError(404, "Student profile not found.")

        listings_result = await session.execute(
            select(Listing)
            .options(selectinload(Listing.owner))
            .where(
                Listing.user_id == profile_id,
                Listing.status == "active",
                Listing.moderation_status == "approved",
            )
            .order_by(Listing.created_at.desc())
            .limit(24)
        )
        resources_result = await session.execute(
            select(Resource)
            .where(
                Resource.uploaded_by == profile_id,
                Resource.moderation_status == "approved",
            )
            .order_by(Resource.created_at.desc())
            .limit(24)
        )
        return {
            "profile": serialize_profile_public(profile),
            "listings": [
                serialize_listing(row, variant="list", owner_variant=None)
                for row in listings_result.scalars().all()
            ],
            "resources": [
                serialize_resource(row, include_uploader=False)
                for row in resources_result.scalars().all()
            ],
        }
