from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from .models import Listing, Profile, RequestPost, Resource, Review


def scalar(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    return value


def _pick(obj: Any, fields: tuple[str, ...]) -> dict[str, Any]:
    return {field: scalar(getattr(obj, field)) for field in fields}


_PROFILE_FULL_FIELDS = (
    "id",
    "email",
    "full_name",
    "university",
    "department",
    "semester",
    "whatsapp",
    "onboarding_completed",
    "is_verified",
    "verification_status",
    "verification_method",
    "id_card_path",
    "verification_rejection_reason",
    "verified_at",
    "is_admin",
    "rating_average",
    "rating_count",
    "contributor_points",
    "created_at",
    "updated_at",
)

_PROFILE_PUBLIC_FIELDS = (
    "id",
    "full_name",
    "university",
    "department",
    "semester",
    "is_verified",
    "rating_average",
    "rating_count",
    "contributor_points",
    "created_at",
)


def serialize_profile_full(profile: Profile) -> dict[str, Any]:
    return _pick(profile, _PROFILE_FULL_FIELDS)


def serialize_profile_public(profile: Profile) -> dict[str, Any]:
    return _pick(profile, _PROFILE_PUBLIC_FIELDS)


def serialize_owner(profile: Profile | None, variant: str = "card") -> dict[str, Any] | None:
    if profile is None:
        return None
    if variant == "card":
        return _pick(
            profile,
            (
                "id",
                "full_name",
                "university",
                "is_verified",
                "rating_average",
                "rating_count",
                "contributor_points",
            ),
        )
    if variant == "request_card":
        return _pick(
            profile,
            (
                "id",
                "full_name",
                "university",
                "is_verified",
                "whatsapp",
                "rating_average",
                "rating_count",
                "contributor_points",
            ),
        )
    if variant == "detail":
        return _pick(
            profile,
            (
                "id",
                "full_name",
                "university",
                "department",
                "semester",
                "is_verified",
                "verification_status",
                "whatsapp",
                "rating_average",
                "rating_count",
                "contributor_points",
                "created_at",
            ),
        )
    if variant == "resource":
        return _pick(
            profile,
            (
                "id",
                "full_name",
                "university",
                "is_verified",
                "whatsapp",
                "rating_average",
                "rating_count",
                "contributor_points",
            ),
        )
    if variant == "reviewer":
        return _pick(profile, ("id", "full_name", "university", "is_verified"))
    if variant == "admin":
        return _pick(profile, ("id", "full_name", "university", "email", "is_verified"))
    raise ValueError(f"Unknown owner variant: {variant}")


_LISTING_LIST_FIELDS = (
    "id",
    "user_id",
    "title",
    "description",
    "category",
    "university",
    "price",
    "image_url",
    "subjects_taught",
    "rate_type",
    "mode",
    "offers_free_demo",
    "status",
    "created_at",
)

_LISTING_DETAIL_FIELDS = _LISTING_LIST_FIELDS + (
    "moderation_status",
    "moderation_note",
    "moderated_at",
    "updated_at",
)

_LISTING_OWN_FIELDS = (
    "id",
    "user_id",
    "title",
    "category",
    "university",
    "price",
    "image_url",
    "rate_type",
    "status",
    "moderation_status",
    "moderation_note",
    "moderated_at",
    "created_at",
)

_LISTING_ADMIN_FIELDS = _LISTING_DETAIL_FIELDS + (
    "moderation_note",
    "moderated_at",
    "moderated_by",
    "updated_at",
)

_REQUEST_LIST_FIELDS = (
    "id",
    "user_id",
    "title",
    "description",
    "category",
    "university",
    "budget",
    "image_url",
    "subjects_taught",
    "rate_type",
    "mode",
    "request_kind",
    "status",
    "created_at",
)

_REQUEST_DETAIL_FIELDS = _REQUEST_LIST_FIELDS + (
    "moderation_status",
    "moderation_note",
    "moderated_at",
    "updated_at",
)

_REQUEST_OWN_FIELDS = (
    "id",
    "user_id",
    "title",
    "category",
    "university",
    "budget",
    "image_url",
    "rate_type",
    "request_kind",
    "status",
    "moderation_status",
    "moderation_note",
    "moderated_at",
    "created_at",
)

_REQUEST_ADMIN_FIELDS = _REQUEST_DETAIL_FIELDS + ("moderated_by",)

_RESOURCE_FIELDS = (
    "id",
    "title",
    "description",
    "university",
    "department",
    "semester",
    "course_name",
    "resource_type",
    "file_or_link_url",
    "is_external_link",
    "downloads_count",
    "uploaded_by",
    "moderation_status",
    "moderation_note",
    "moderated_at",
    "created_at",
)

_RESOURCE_ADMIN_FIELDS = (
    "id",
    "uploaded_by",
    "title",
    "description",
    "university",
    "department",
    "semester",
    "course_name",
    "resource_type",
    "file_or_link_url",
    "is_external_link",
    "downloads_count",
    "moderation_status",
    "moderation_note",
    "moderated_at",
    "moderated_by",
    "created_at",
    "updated_at",
)


def serialize_listing(
    listing: Listing, *, variant: str = "list", owner_variant: str = "card"
) -> dict[str, Any]:
    if variant == "list":
        data = _pick(listing, _LISTING_LIST_FIELDS)
    elif variant == "detail":
        data = _pick(listing, _LISTING_DETAIL_FIELDS)
    elif variant == "own":
        data = _pick(listing, _LISTING_OWN_FIELDS)
    elif variant == "admin":
        data = _pick(listing, _LISTING_ADMIN_FIELDS)
    else:
        raise ValueError(f"Unknown listing variant: {variant}")
    if owner_variant:
        data["owner"] = serialize_owner(listing.owner, owner_variant)
    return data


def serialize_request(
    request: RequestPost, *, variant: str = "list", owner_variant: str = "request_card"
) -> dict[str, Any]:
    if variant == "list":
        data = _pick(request, _REQUEST_LIST_FIELDS)
    elif variant == "detail":
        data = _pick(request, _REQUEST_DETAIL_FIELDS)
    elif variant == "own":
        data = _pick(request, _REQUEST_OWN_FIELDS)
    elif variant == "admin":
        data = _pick(request, _REQUEST_ADMIN_FIELDS)
    else:
        raise ValueError(f"Unknown request variant: {variant}")
    if owner_variant:
        data["owner"] = serialize_owner(request.owner, owner_variant)
    return data


def serialize_resource(
    resource: Resource, *, include_uploader: bool = True, uploader_variant: str = "resource"
) -> dict[str, Any]:
    data = _pick(resource, _RESOURCE_FIELDS)
    if include_uploader:
        data["uploader"] = serialize_owner(resource.uploader, uploader_variant)
    return data


def serialize_resource_admin(resource: Resource) -> dict[str, Any]:
    data = _pick(resource, _RESOURCE_ADMIN_FIELDS)
    data.update(
        {
            "kind": "resource",
            "table": "resources",
            "key": f"resource:{resource.id}",
            "user_id": scalar(resource.uploaded_by),
            "owner": serialize_owner(resource.uploader, "admin"),
        }
    )
    return data


def serialize_listing_admin(listing: Listing) -> dict[str, Any]:
    data = serialize_listing(listing, variant="admin", owner_variant="admin")
    data.update(
        {
            "kind": "listing",
            "table": "listings",
            "key": f"listing:{listing.id}",
        }
    )
    return data


def serialize_request_admin(request: RequestPost) -> dict[str, Any]:
    data = serialize_request(request, variant="admin", owner_variant="admin")
    data.update(
        {
            "kind": "request",
            "table": "requests",
            "key": f"request:{request.id}",
        }
    )
    return data


def serialize_review(review: Review) -> dict[str, Any]:
    data = _pick(
        review,
        (
            "id",
            "rating",
            "comment",
            "created_at",
            "updated_at",
            "reviewer_id",
            "reviewee_id",
        ),
    )
    data["reviewer"] = serialize_owner(review.reviewer, "reviewer")
    return data


def serialize_tutor_bridge(listing: Listing) -> dict[str, Any]:
    return _pick(
        listing,
        ("id", "title", "price", "rate_type", "offers_free_demo", "status"),
    )


def serialize_moderation_result(
    row: Listing | RequestPost | Resource,
) -> dict[str, Any]:
    data = _pick(
        row,
        (
            "id",
            "moderation_status",
            "moderation_note",
            "moderated_at",
            "moderated_by",
        ),
    )
    if isinstance(row, Resource):
        data["downloads_count"] = row.downloads_count
    return data
