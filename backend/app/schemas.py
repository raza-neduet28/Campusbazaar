from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

University = Literal["NED", "KU", "SSUET", "FAST", "IBA", "Bahria", "Other"]
ResourceUniversity = Literal["NED", "KU", "SSUET", "FAST", "IBA", "Bahria"]
ListingCategory = Literal[
    "Used Books",
    "Lab & Engineering Kits",
    "Campus Services",
    "Short-Term Rent",
    "Tech & Hostel",
    "Peer Tutoring",
]
RequestCategory = Literal[
    "Used Books",
    "Lab & Engineering Kits",
    "Campus Services",
    "Short-Term Rent",
    "Tech & Hostel",
    "Peer Tutoring",
    "Free Notes",
]
RateType = Literal["per_hour", "per_session", "crash_course"]
TutoringMode = Literal["online", "on_campus", "both"]
ResourceType = Literal["Note", "Past Paper", "Lecture Slides", "Lab Manual", "YouTube Playlist"]


class ApiModel(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class ProfileUpdate(ApiModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)
    university: University | None = None
    department: str | None = Field(default=None, min_length=2, max_length=100)
    semester: str | None = Field(default=None, min_length=2, max_length=40)
    whatsapp: str | None = Field(
        default=None, pattern=r"^\+92[0-9]{10}$", description="Canonical format +923001234567"
    )
    onboarding_completed: bool | None = None


class StudentIdSubmission(ApiModel):
    storage_path: str = Field(min_length=1, max_length=500)


def _validate_tutoring_fields(
    *, category: str, subjects_taught: str | None, rate_type: str | None, mode: str | None
) -> None:
    if category == "Peer Tutoring":
        if not subjects_taught or len(subjects_taught) > 120:
            raise ValueError("List between 1 and 120 characters of subjects taught.")
        if rate_type not in {"per_hour", "per_session", "crash_course"}:
            raise ValueError("Choose a valid rate type.")
        if mode not in {"online", "on_campus", "both"}:
            raise ValueError("Choose a valid session mode.")
    elif subjects_taught or rate_type or mode:
        raise ValueError("Tutoring fields are only allowed for Peer Tutoring posts.")


class ListingCreate(ApiModel):
    title: str = Field(min_length=3, max_length=100)
    description: str = Field(min_length=10, max_length=2000)
    category: ListingCategory
    university: University
    price: int = Field(ge=0, le=999_999_999_999)
    image_url: str | None = Field(default=None, max_length=2000)
    subjects_taught: str | None = Field(default=None, max_length=500)
    rate_type: RateType | None = None
    mode: TutoringMode | None = None
    offers_free_demo: bool = False

    @model_validator(mode="after")
    def validate_tutoring(self):
        _validate_tutoring_fields(
            category=self.category,
            subjects_taught=self.subjects_taught,
            rate_type=self.rate_type,
            mode=self.mode,
        )
        if self.category != "Peer Tutoring" and self.offers_free_demo:
            raise ValueError("Free demo is only available for Peer Tutoring posts.")
        return self


class RequestCreate(ApiModel):
    title: str = Field(min_length=3, max_length=100)
    description: str = Field(min_length=10, max_length=2000)
    category: RequestCategory
    university: University
    budget: int = Field(ge=0, le=999_999_999_999)
    image_url: str | None = Field(default=None, max_length=2000)
    subjects_taught: str | None = Field(default=None, max_length=500)
    rate_type: RateType | None = None
    mode: TutoringMode | None = None
    request_kind: Literal["paid", "free_note"] = "paid"

    @model_validator(mode="after")
    def validate_kind_and_tutoring(self):
        if self.request_kind == "free_note":
            if self.category != "Free Notes" or self.budget != 0:
                raise ValueError("Free note requests need the Free Notes category and a zero budget.")
            if self.subjects_taught or self.rate_type or self.mode:
                raise ValueError("Tutoring fields are not allowed for Free Note requests.")
            return self

        if self.category == "Free Notes":
            raise ValueError("Choose a paid category for a paid request.")
        _validate_tutoring_fields(
            category=self.category,
            subjects_taught=self.subjects_taught,
            rate_type=self.rate_type,
            mode=self.mode,
        )
        return self


class ResourceCreate(ApiModel):
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(default="", max_length=2000)
    university: ResourceUniversity
    department: str = Field(min_length=2, max_length=80)
    semester: int = Field(ge=1, le=8)
    course_name: str = Field(min_length=2, max_length=100)
    resource_type: ResourceType
    file_or_link_url: str = Field(min_length=3, max_length=2000)
    is_external_link: bool = False

    @field_validator("file_or_link_url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        lower = value.lower()
        if not (lower.startswith("http://") or lower.startswith("https://")):
            raise ValueError("Enter a full link starting with https://")
        return value


class ListingStatusUpdate(ApiModel):
    status: Literal["active", "sold"]


class RequestStatusUpdate(ApiModel):
    status: Literal["open", "fulfilled"]


class ReviewUpsert(ApiModel):
    reviewee_id: uuid.UUID
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=600)


class VerificationReview(ApiModel):
    approve: bool
    reason: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def validate_reason(self):
        if not self.approve:
            reason = (self.reason or "").strip()
            if len(reason) < 5:
                raise ValueError("Write a short rejection reason (at least 5 characters).")
            self.reason = reason[:300]
        else:
            self.reason = None
        return self


class ContentModerationUpdate(ApiModel):
    moderation_status: Literal["approved", "rejected"]
    moderation_note: str | None = Field(default=None, max_length=300)

    @model_validator(mode="after")
    def validate_note(self):
        if self.moderation_status == "rejected":
            note = (self.moderation_note or "").strip()
            if len(note) < 5:
                raise ValueError("Write a short rejection reason (at least 5 characters).")
            self.moderation_note = note[:300]
        else:
            self.moderation_note = None
        return self
