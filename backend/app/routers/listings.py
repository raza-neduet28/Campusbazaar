from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Query
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.orm import selectinload

from ..database import rls_transaction
from ..dependencies import (
    CurrentUser,
    DbSession,
    clamp_limit,
    like_pattern,
    parse_uuid,
    user_is_admin,
)
from ..errors import AppError
from ..models import Listing
from ..schemas import ListingCreate, ListingStatusUpdate
from ..serializers import serialize_listing, serialize_tutor_bridge

router = APIRouter(prefix="/listings", tags=["listings"])


@router.get("")
async def list_listings(
    session: DbSession,
    user: CurrentUser,
    university: str | None = Query(default=None, max_length=40),
    category: str | None = Query(default=None, max_length=80),
    categories: str | None = Query(default=None, max_length=400),
    search: str | None = Query(default=None, max_length=120),
    sort: Literal["newest", "price_asc", "price_desc"] = "newest",
    rate_type: str | None = Query(default=None, max_length=40),
    offers_free_demo: bool | None = Query(default=None),
    limit: int = Query(default=60),
    offset: int = Query(default=0, ge=0),
):
    limit = clamp_limit(limit, default=60, maximum=100)
    conditions = [
        Listing.status == "active",
        Listing.moderation_status == "approved",
    ]

    if university and university != "All":
        conditions.append(Listing.university == university)
    if category and category != "All":
        conditions.append(Listing.category == category)
    if categories:
        category_list = [item.strip() for item in categories.split(",") if item.strip()]
        if category_list:
            conditions.append(Listing.category.in_(category_list))
    if rate_type and rate_type != "All":
        conditions.append(Listing.rate_type == rate_type)
    if offers_free_demo is not None:
        conditions.append(Listing.offers_free_demo.is_(offers_free_demo))

    pattern = like_pattern(search)
    if pattern:
        conditions.append(
            or_(
                Listing.title.ilike(pattern, escape="\\"),
                Listing.subjects_taught.ilike(pattern, escape="\\"),
                Listing.description.ilike(pattern, escape="\\"),
            )
        )

    order_by = {
        "price_asc": (Listing.price.asc(), Listing.created_at.desc()),
        "price_desc": (Listing.price.desc(), Listing.created_at.desc()),
        "newest": (Listing.created_at.desc(),),
    }[sort]

    async with rls_transaction(session, user):
        total = (
            await session.execute(select(func.count()).select_from(Listing).where(*conditions))
        ).scalar_one()
        result = await session.execute(
            select(Listing)
            .options(selectinload(Listing.owner))
            .where(*conditions)
            .order_by(*order_by, Listing.id.desc())
            .offset(offset)
            .limit(limit)
        )
        items = [
            serialize_listing(row, variant="list", owner_variant="card")
            for row in result.scalars().all()
        ]
        return {"items": items, "total": int(total)}


@router.get("/tutor-bridge/{uploader_id}")
async def get_tutor_bridge(uploader_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(uploader_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            select(Listing)
            .where(
                Listing.user_id == target_id,
                Listing.category == "Peer Tutoring",
                Listing.status == "active",
                Listing.moderation_status == "approved",
            )
            .order_by(Listing.created_at.desc())
            .limit(1)
        )
        listing = result.scalars().first()
        return {"listing": serialize_tutor_bridge(listing) if listing else None}


@router.get("/{listing_id}")
async def get_listing(listing_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(listing_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            select(Listing).options(selectinload(Listing.owner)).where(Listing.id == target_id)
        )
        listing = result.scalars().first()
        if listing is None:
            raise AppError(404, "This post is no longer available.")
        if (
            listing.moderation_status != "approved"
            and listing.user_id != user.id
            and not await user_is_admin(session, user)
        ):
            raise AppError(404, "This post is no longer available.")
        return serialize_listing(listing, variant="detail", owner_variant="detail")


@router.post("", status_code=201)
async def create_listing(payload: ListingCreate, session: DbSession, user: CurrentUser):
    data = payload.model_dump()
    listing = Listing(
        user_id=user.id,
        title=data["title"],
        description=data["description"],
        category=data["category"],
        university=data["university"],
        price=data["price"],
        image_url=(data.get("image_url") or None),
        subjects_taught=(data.get("subjects_taught") or None),
        rate_type=(data.get("rate_type") or None),
        mode=(data.get("mode") or None),
        offers_free_demo=bool(data.get("offers_free_demo")),
    )
    async with rls_transaction(session, user):
        session.add(listing)
        await session.flush()
        return {"id": str(listing.id)}


@router.patch("/{listing_id}/status")
async def update_listing_status(
    listing_id: str, payload: ListingStatusUpdate, session: DbSession, user: CurrentUser
):
    target_id = parse_uuid(listing_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            update(Listing)
            .where(Listing.id == target_id, Listing.user_id == user.id)
            .values(status=payload.status)
            .returning(Listing.id, Listing.status)
            .execution_options(synchronize_session=False)
        )
        row = result.first()
        if row is None:
            raise AppError(404, "We could not find that listing.")
        return {"id": str(row.id), "status": row.status}


@router.delete("/{listing_id}")
async def delete_listing(listing_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(listing_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            delete(Listing)
            .where(Listing.id == target_id, Listing.user_id == user.id)
            .returning(Listing.id)
            .execution_options(synchronize_session=False)
        )
        deleted_id = result.scalar_one_or_none()
        if deleted_id is None:
            raise AppError(404, "We could not find that listing.")
        return {"id": str(deleted_id)}
