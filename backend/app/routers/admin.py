from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Query
from sqlalchemy import func, select, text, update
from sqlalchemy.orm import selectinload

from ..database import rls_transaction
from ..dependencies import CurrentUser, DbSession, clamp_limit, parse_uuid, require_admin
from ..errors import AppError
from ..models import Listing, Profile, RequestPost, Resource
from ..schemas import ContentModerationUpdate, VerificationReview
from ..serializers import (
    serialize_listing_admin,
    serialize_moderation_result,
    serialize_profile_full,
    serialize_request_admin,
    serialize_resource_admin,
)

router = APIRouter(prefix="/admin", tags=["admin"])

ContentKind = Literal["listing", "request", "resource"]


@router.get("/profiles")
async def list_admin_profiles(
    session: DbSession,
    user: CurrentUser,
    limit: int = Query(default=500),
):
    limit = clamp_limit(limit, default=500, maximum=1000)
    async with rls_transaction(session, user):
        await require_admin(session, user)
        result = await session.execute(
            select(Profile).order_by(Profile.created_at.desc(), Profile.id.desc()).limit(limit)
        )
        return {"items": [serialize_profile_full(row) for row in result.scalars().all()]}


@router.post("/verifications/{user_id}/review")
async def review_student_verification(
    user_id: str,
    payload: VerificationReview,
    session: DbSession,
    user: CurrentUser,
):
    target_id = parse_uuid(user_id)
    async with rls_transaction(session, user):
        await require_admin(session, user)
        # Run the existing SECURITY DEFINER RPC so all of its validation and
        # verification rules stay in one place.
        await session.execute(
            text(
                "SELECT id FROM public.review_student_verification("
                "CAST(:target AS uuid), CAST(:approve AS boolean), CAST(:reason AS text))"
            ),
            {"target": str(target_id), "approve": payload.approve, "reason": payload.reason},
        )
        profile = await session.get(Profile, target_id)
        if profile is None:
            raise AppError(404, "Student profile not found.")
        return serialize_profile_full(profile)


@router.get("/content")
async def list_admin_content(
    session: DbSession,
    user: CurrentUser,
    kind: ContentKind | None = Query(default=None),
    limit: int = Query(default=200),
):
    limit = clamp_limit(limit, default=200, maximum=500)
    async with rls_transaction(session, user):
        await require_admin(session, user)
        items: list[dict] = []
        if kind in (None, "listing"):
            result = await session.execute(
                select(Listing)
                .options(selectinload(Listing.owner))
                .order_by(Listing.created_at.desc(), Listing.id.desc())
                .limit(limit)
            )
            items.extend(serialize_listing_admin(row) for row in result.scalars().all())
        if kind in (None, "request"):
            result = await session.execute(
                select(RequestPost)
                .options(selectinload(RequestPost.owner))
                .order_by(RequestPost.created_at.desc(), RequestPost.id.desc())
                .limit(limit)
            )
            items.extend(serialize_request_admin(row) for row in result.scalars().all())
        if kind in (None, "resource"):
            result = await session.execute(
                select(Resource)
                .options(selectinload(Resource.uploader))
                .order_by(Resource.created_at.desc(), Resource.id.desc())
                .limit(limit)
            )
            items.extend(serialize_resource_admin(row) for row in result.scalars().all())
        items.sort(key=lambda item: item.get("created_at") or "", reverse=True)
        return {"items": items}


@router.patch("/content/{kind}/{content_id}/moderation")
async def moderate_content(
    kind: ContentKind,
    content_id: str,
    payload: ContentModerationUpdate,
    session: DbSession,
    user: CurrentUser,
):
    target_id = parse_uuid(content_id)
    model = {"listing": Listing, "request": RequestPost, "resource": Resource}[kind]
    not_found = {
        "listing": "We could not find that listing.",
        "request": "We could not find that request.",
        "resource": "We could not find that resource.",
    }[kind]

    async with rls_transaction(session, user):
        await require_admin(session, user)
        result = await session.execute(
            update(model)
            .where(model.id == target_id)
            .values(
                moderation_status=payload.moderation_status,
                moderation_note=payload.moderation_note,
                moderated_at=func.now(),
                moderated_by=user.id,
            )
            .returning(model)
            .execution_options(synchronize_session=False)
        )
        row = result.scalars().first()
        if row is None:
            raise AppError(404, not_found)
        return serialize_moderation_result(row)
