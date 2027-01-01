from __future__ import annotations

from fastapi import APIRouter, Query
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.orm import selectinload

from ..database import rls_transaction
from ..dependencies import CurrentUser, DbSession, clamp_limit, like_pattern, parse_uuid, user_is_admin
from ..errors import AppError
from ..models import RequestPost
from ..schemas import RequestCreate, RequestStatusUpdate
from ..serializers import serialize_request

router = APIRouter(prefix="/requests", tags=["requests"])


@router.get("")
async def list_requests(
    session: DbSession,
    user: CurrentUser,
    university: str | None = Query(default=None, max_length=40),
    category: str | None = Query(default=None, max_length=80),
    kind: str | None = Query(default=None, max_length=20),
    search: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=60),
    offset: int = Query(default=0, ge=0),
):
    limit = clamp_limit(limit, default=60, maximum=100)
    conditions = [
        RequestPost.status == "open",
        RequestPost.moderation_status == "approved",
    ]
    if university and university != "All":
        conditions.append(RequestPost.university == university)
    if category and category != "All":
        conditions.append(RequestPost.category == category)
    if kind and kind != "All":
        conditions.append(RequestPost.request_kind == kind)

    pattern = like_pattern(search)
    if pattern:
        conditions.append(
            or_(
                RequestPost.title.ilike(pattern, escape="\\"),
                RequestPost.subjects_taught.ilike(pattern, escape="\\"),
                RequestPost.description.ilike(pattern, escape="\\"),
            )
        )

    async with rls_transaction(session, user):
        total = (
            await session.execute(select(func.count()).select_from(RequestPost).where(*conditions))
        ).scalar_one()
        result = await session.execute(
            select(RequestPost)
            .options(selectinload(RequestPost.owner))
            .where(*conditions)
            .order_by(RequestPost.created_at.desc(), RequestPost.id.desc())
            .offset(offset)
            .limit(limit)
        )
        items = [
            serialize_request(row, variant="list", owner_variant="request_card")
            for row in result.scalars().all()
        ]
        return {"items": items, "total": int(total)}


@router.get("/{request_id}")
async def get_request(request_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(request_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            select(RequestPost)
            .options(selectinload(RequestPost.owner))
            .where(RequestPost.id == target_id)
        )
        post = result.scalars().first()
        if post is None:
            raise AppError(404, "This post is no longer available.")
        if (
            post.moderation_status != "approved"
            and post.user_id != user.id
            and not await user_is_admin(session, user)
        ):
            raise AppError(404, "This post is no longer available.")
        return serialize_request(post, variant="detail", owner_variant="detail")


@router.post("", status_code=201)
async def create_request(payload: RequestCreate, session: DbSession, user: CurrentUser):
    data = payload.model_dump()
    is_free_note = data["request_kind"] == "free_note"
    post = RequestPost(
        user_id=user.id,
        title=data["title"],
        description=data["description"],
        category="Free Notes" if is_free_note else data["category"],
        university=data["university"],
        budget=0 if is_free_note else data["budget"],
        image_url=(data.get("image_url") or None),
        subjects_taught=(data.get("subjects_taught") or None),
        rate_type=(data.get("rate_type") or None),
        mode=(data.get("mode") or None),
        request_kind=data["request_kind"],
    )
    async with rls_transaction(session, user):
        session.add(post)
        await session.flush()
        return {"id": str(post.id)}


@router.patch("/{request_id}/status")
async def update_request_status(
    request_id: str, payload: RequestStatusUpdate, session: DbSession, user: CurrentUser
):
    target_id = parse_uuid(request_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            update(RequestPost)
            .where(RequestPost.id == target_id, RequestPost.user_id == user.id)
            .values(status=payload.status)
            .returning(RequestPost.id, RequestPost.status)
            .execution_options(synchronize_session=False)
        )
        row = result.first()
        if row is None:
            raise AppError(404, "We could not find that request.")
        return {"id": str(row.id), "status": row.status}


@router.delete("/{request_id}")
async def delete_request(request_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(request_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            delete(RequestPost)
            .where(RequestPost.id == target_id, RequestPost.user_id == user.id)
            .returning(RequestPost.id)
            .execution_options(synchronize_session=False)
        )
        deleted_id = result.scalar_one_or_none()
        if deleted_id is None:
            raise AppError(404, "We could not find that request.")
        return {"id": str(deleted_id)}
