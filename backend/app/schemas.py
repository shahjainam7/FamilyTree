from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    parts = value.split("_")
    return parts[0] + "".join(word.capitalize() for word in parts[1:])


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


FamilyRole = Literal["owner", "admin", "editor", "viewer"]
Gender = Literal["male", "female", "other", "unspecified"]
RelationshipType = Literal[
    "parent_child",
    "spouse",
    "adoptive_parent",
    "step_parent",
    "former_spouse",
]
EventType = Literal[
    "birth",
    "marriage",
    "graduation",
    "anniversary",
    "achievement",
    "reunion",
    "memorial",
    "custom",
]
AccentTone = Literal["forest", "sage", "gold", "terracotta"]


# --- Auth ---
class UserOut(CamelModel):
    id: str
    full_name: str
    email: str
    avatar_url: str | None = None
    title: str | None = None


class AuthSessionOut(CamelModel):
    access_token: str
    user: UserOut


class LoginIn(CamelModel):
    email: str
    password: str


class RegisterIn(CamelModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str
    password: str = Field(min_length=6, max_length=128)


class ForgotPasswordIn(CamelModel):
    email: str


class UpdateProfileIn(CamelModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    title: str | None = Field(default=None, max_length=120)
    avatar_url: str | None = None


# --- Families ---
class FamilyTreeOut(CamelModel):
    id: str
    name: str
    description: str
    origin_location: str | None = None
    thumbnail_url: str | None = None
    accent_tone: AccentTone = "forest"
    member_count: int = 0
    generation_count: int = 1
    role: FamilyRole = "owner"
    created_at: str
    updated_at: str


class CreateFamilyIn(CamelModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=500)
    origin_location: str | None = None
    accent_tone: AccentTone = "forest"


class UpdateFamilyIn(CamelModel):
    name: str | None = None
    description: str | None = None
    origin_location: str | None = None
    accent_tone: AccentTone | None = None


# --- Persons & Photos ---
class PersonPhotoOut(CamelModel):
    id: str
    url: str
    caption: str
    uploaded_at: str


class PersonOut(CamelModel):
    id: str
    family_id: str
    full_name: str
    gender: Gender = "unspecified"
    birth_date: str | None = None
    death_date: str | None = None
    birth_tithi: str | None = None
    death_tithi: str | None = None
    is_deceased: bool = False
    birthplace: str | None = None
    occupation: str | None = None
    biography: str | None = None
    photo_url: str | None = None
    photos: list[PersonPhotoOut] = []
    generation: int = 1
    birth_order: int | None = None


class CreatePersonIn(CamelModel):
    full_name: str = Field(min_length=2, max_length=160)
    gender: Gender = "unspecified"
    birth_date: str | None = None
    death_date: str | None = None
    birth_tithi: str | None = Field(default=None, max_length=160)
    death_tithi: str | None = Field(default=None, max_length=160)
    is_deceased: bool = False
    birthplace: str | None = None
    occupation: str | None = None
    biography: str | None = None
    photo_url: str | None = None
    generation: int = Field(default=1, ge=1, le=30)
    birth_order: int | None = Field(default=None, ge=1, le=50)


class UpdatePersonIn(CamelModel):
    full_name: str | None = None
    gender: Gender | None = None
    birth_date: str | None = None
    death_date: str | None = None
    birth_tithi: str | None = Field(default=None, max_length=160)
    death_tithi: str | None = Field(default=None, max_length=160)
    is_deceased: bool | None = None
    birthplace: str | None = None
    occupation: str | None = None
    biography: str | None = None
    photo_url: str | None = None
    generation: int | None = None
    birth_order: int | None = Field(default=None, ge=1, le=50)


# --- Relationships ---
class RelationshipOut(CamelModel):
    id: str
    family_id: str
    source_person_id: str
    target_person_id: str
    type: RelationshipType


class CreateRelationshipIn(CamelModel):
    source_person_id: str
    target_person_id: str
    type: RelationshipType


# --- Events ---
class FamilyEventOut(CamelModel):
    id: str
    family_id: str
    title: str
    type: EventType
    date: str
    description: str | None = None
    related_person_ids: list[str] = []


class CreateEventIn(CamelModel):
    title: str = Field(min_length=2, max_length=200)
    type: EventType = "custom"
    date: str
    description: str | None = None
    related_person_ids: list[str] = []


class UpdateEventIn(CamelModel):
    title: str | None = None
    type: EventType | None = None
    date: str | None = None
    description: str | None = None
    related_person_ids: list[str] | None = None


# --- Invitations ---
class InvitationOut(CamelModel):
    id: str
    family_id: str
    family_name: str
    email: str
    role: Literal["admin", "editor", "viewer"]
    status: Literal["pending", "accepted", "declined", "expired"]
    invited_by: str
    sent_at: str


class CreateInvitationIn(CamelModel):
    email: str
    role: Literal["admin", "editor", "viewer"] = "editor"


class FamilyMemberAccessOut(CamelModel):
    membership_id: str
    user_id: str
    family_id: str
    family_name: str
    full_name: str
    email: str
    avatar_url: str | None = None
    role: FamilyRole


class UpdateMemberRoleIn(CamelModel):
    role: Literal["admin", "editor", "viewer"]
    notify_by_email: bool = True


# --- Dashboard ---
class ActivityItemOut(CamelModel):
    id: str
    family_id: str
    family_name: str
    actor_name: str
    actor_initials: str
    action: str
    target: str
    timestamp: str
    category: Literal["member", "tree", "event", "invitation"]


class UpcomingBirthdayOut(CamelModel):
    person_id: str
    full_name: str
    family_id: str
    family_name: str
    birth_date: str
    photo_url: str | None = None


class DashboardSummaryOut(CamelModel):
    total_families: int
    total_members: int
    total_generations: int
    pending_invitations: int
    recent_activity: list[ActivityItemOut]
    upcoming_birthdays: list[UpcomingBirthdayOut]
    families: list[FamilyTreeOut]
