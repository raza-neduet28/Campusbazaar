from __future__ import annotations

import uuid

from fastapi import APIRouter, Query
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import selectinload

from ..database import is_postgres, rls_transaction
from ..dependencies import CurrentUser, DbSession, clamp_limit, parse_uuid
from ..errors import AppError
from ..models import Profile, Review
from ..schemas import ReviewUpsert
from ..serializers import serialize_review

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("")
async def list_reviews(
    session: DbSession,
    user: CurrentUser,
    reviewee_id: str = Query(...),
    limit: int = Query(default=50),
):
    target_id = parse_uuid(reviewee_id)
    limit = clamp_limit(limit, default=50, maximum=100)
    async with rls_transaction(session, user):
        result = await session.execute(
            select(Review)
            .options(selectinload(Review.reviewer))
            .where(Review.reviewee_id == target_id)
            .order_by(Review.created_at.desc())
            .limit(limit)
        )
        return {"items": [serialize_review(row) for row in result.scalars().all()]}


@router.put("")
async def upsert_review(payload: ReviewUpsert, session: DbSession, user: CurrentUser):
    if payload.reviewee_id == user.id:
        raise AppError(400, "You cannot review your own profile.", "self_review")

    async with rls_transaction(session, user):
        target = await session.get(Profile, payload.reviewee_id)
        if target is None:
            raise AppError(404, "Student profile not found.")

        if is_postgres(session):
            # Atomic insert-or-update keyed on the (reviewer, reviewee) unique
            # constraint; RLS + the protect_review_fields trigger still apply.
            stmt = (
                pg_insert(Review)
                .values(
                    id=uuid.uuid4(),
                    reviewer_id=user.id,
                    reviewee_id=payload.reviewee_id,
                    rating=payload.rating,
                    comment=payload.comment,
                )
                .on_conflict_do_update(
                    constraint="reviews_one_per_student",
                    set_={
                        "rating": payload.rating,
                        "comment": payload.comment,
                        "updated_at": func.now(),
                    },
                )
            )
            await session.execute(stmt)
        else:
            existing = (
                await session.execute(
                    select(Review).where(
                        Review.reviewer_id == user.id,
                        Review.reviewee_id == payload.reviewee_id,
                    )
                )
            ).scalars().first()
            if existing is None:
                session.add(
                    Review(
                        reviewer_id=user.id,
                        reviewee_id=payload.reviewee_id,
                        rating=payload.rating,
                        comment=payload.comment,
                    )
                )
            else:
                existing.rating = payload.rating
                existing.comment = payload.comment
            await session.flush()

        result = await session.execute(
            select(Review)
            .options(selectinload(Review.reviewer))
            .where(Review.reviewer_id == user.id, Review.reviewee_id == payload.reviewee_id)
        )
        review = result.scalars().first()
        if review is None:
            raise AppError(500, "Could not save your review. Please try again.")
        return serialize_review(review)


@router.delete("/{review_id}")
async def delete_review(review_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(review_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            delete(Review)
            .where(Review.id == target_id, Review.reviewer_id == user.id)
            .returning(Review.id)
            .execution_options(synchronize_session=False)
        )
        deleted_id = result.scalar_one_or_none()
        if deleted_id is None:
            raise AppError(404, "We could not find that review.")
        return {"id": str(deleted_id)}
