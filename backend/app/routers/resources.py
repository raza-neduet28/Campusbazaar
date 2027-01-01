from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Query
from sqlalchemy import delete, func, select, text
from sqlalchemy.orm import selectinload

from ..database import rls_transaction
from ..dependencies import (
    CurrentUser,
    DbSession,
    clamp_limit,
    parse_uuid,
    user_is_admin,
)
from ..errors import AppError
from ..models import Resource
from ..schemas import ResourceCreate
from ..serializers import serialize_resource

router = APIRouter(prefix="/resources", tags=["resources"])


@router.get("")
async def list_resources(
    session: DbSession,
    user: CurrentUser,
    university: str | None = Query(default=None, max_length=40),
    department: str | None = Query(default=None, max_length=100),
    semester: int | None = Query(default=None, ge=1, le=8),
    course_name: str | None = Query(default=None, max_length=120),
    resource_type: str | None = Query(default=None, max_length=40),
    sort: Literal["newest", "downloads"] = "newest",
    limit: int = Query(default=300),
    offset: int = Query(default=0, ge=0),
):
    limit = clamp_limit(limit, default=300, maximum=500)
    conditions = [Resource.moderation_status == "approved"]
    if university and university != "All":
        conditions.append(Resource.university == university)
    if department and department != "All":
        conditions.append(Resource.department == department)
    if semester is not None:
        conditions.append(Resource.semester == semester)
    if course_name and course_name != "All":
        conditions.append(Resource.course_name == course_name)
    if resource_type and resource_type != "All":
        conditions.append(Resource.resource_type == resource_type)

    order_by = (
        (Resource.downloads_count.desc(), Resource.created_at.desc())
        if sort == "downloads"
        else (Resource.created_at.desc(), Resource.id.desc())
    )

    async with rls_transaction(session, user):
        total = (
            await session.execute(select(func.count()).select_from(Resource).where(*conditions))
        ).scalar_one()
        result = await session.execute(
            select(Resource)
            .options(selectinload(Resource.uploader))
            .where(*conditions)
            .order_by(*order_by)
            .offset(offset)
            .limit(limit)
        )
        items = [
            serialize_resource(row, include_uploader=True, uploader_variant="resource")
            for row in result.scalars().all()
        ]
        return {"items": items, "total": int(total)}


@router.get("/{resource_id}")
async def get_resource(resource_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(resource_id)
    async with rls_transaction(session, user):
        result = await session.execute(
            select(Resource)
            .options(selectinload(Resource.uploader))
            .where(Resource.id == target_id)
        )
        resource = result.scalars().first()
        if resource is None:
            raise AppError(404, "This resource is no longer available.")
        if resource.moderation_status != "approved":
            is_owner = resource.uploaded_by == user.id
            is_admin = await user_is_admin(session, user)
            if not (is_owner or is_admin):
                raise AppError(404, "This resource is no longer available.")
        return serialize_resource(resource, include_uploader=True, uploader_variant="resource")


@router.post("", status_code=201)
async def create_resource(payload: ResourceCreate, session: DbSession, user: CurrentUser):
    data = payload.model_dump()
    resource = Resource(
        uploaded_by=user.id,
        title=data["title"],
        description=data["description"],
        university=data["university"],
        department=data["department"],
        semester=data["semester"],
        course_name=data["course_name"],
        resource_type=data["resource_type"],
        file_or_link_url=data["file_or_link_url"],
        is_external_link=bool(data["is_external_link"]),
    )
    async with rls_transaction(session, user):
        session.add(resource)
        await session.flush()
        return {"id": str(resource.id)}


@router.delete("/{resource_id}")
async def delete_resource(resource_id: str, session: DbSession, user: CurrentUser):
    target_id = parse_uuid(resource_id)
    async with rls_transaction(session, user):
        is_admin = await user_is_admin(session, user)
        query = delete(Resource).where(Resource.id == target_id)
        if not is_admin:
            query = query.where(Resource.uploaded_by == user.id)
        result = await session.execute(
            query.returning(Resource.id).execution_options(synchronize_session=False)
        )
        deleted_id = result.scalar_one_or_none()
        if deleted_id is None:
            raise AppError(404, "We could not find that resource.")
        return {"id": str(deleted_id)}


@router.post("/{resource_id}/download")
async def increment_resource_downloads(resource_id: str, session: DbSession, user: CurrentUser):
    """Bump the public download counter through the existing SECURITY DEFINER RPC."""
    target_id = parse_uuid(resource_id)
    async with rls_transaction(session, user):
        count = (
            await session.execute(
                text("SELECT public.increment_resource_downloads(:resource_id)"),
                {"resource_id": str(target_id)},
            )
        ).scalar_one()
        return {"downloads_count": int(count or 0)}
