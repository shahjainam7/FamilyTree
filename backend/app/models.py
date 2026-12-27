from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserModel(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    title: Mapped[str | None] = mapped_column(String(120), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class FamilyTreeModel(Base):
    __tablename__ = "family_trees"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    origin_location: Mapped[str | None] = mapped_column(String(160), nullable=True)
    thumbnail_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    accent_tone: Mapped[str] = mapped_column(String(32), nullable=False, default="forest")
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    memberships: Mapped[list["FamilyMembershipModel"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )
    persons: Mapped[list["PersonModel"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )
    relationships: Mapped[list["RelationshipModel"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )
    events: Mapped[list["FamilyEventModel"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )
    invitations: Mapped[list["InvitationModel"]] = relationship(
        back_populates="family", cascade="all, delete-orphan"
    )


class FamilyMembershipModel(Base):
    __tablename__ = "family_memberships"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("family_trees.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(24), nullable=False, default="viewer")

    family: Mapped[FamilyTreeModel] = relationship(back_populates="memberships")


class PersonModel(Base):
    __tablename__ = "persons"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("family_trees.id", ondelete="CASCADE"), nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    gender: Mapped[str] = mapped_column(String(24), nullable=False, default="unspecified")
    birth_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    death_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    birth_tithi: Mapped[str | None] = mapped_column(String(160), nullable=True)
    death_tithi: Mapped[str | None] = mapped_column(String(160), nullable=True)
    is_deceased: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    birthplace: Mapped[str | None] = mapped_column(String(160), nullable=True)
    occupation: Mapped[str | None] = mapped_column(String(160), nullable=True)
    biography: Mapped[str | None] = mapped_column(Text, nullable=True)
    photo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    generation: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    birth_order: Mapped[int | None] = mapped_column(Integer, nullable=True)

    family: Mapped[FamilyTreeModel] = relationship(back_populates="persons")
    photos: Mapped[list["PersonPhotoModel"]] = relationship(
        back_populates="person", cascade="all, delete-orphan"
    )


class PersonPhotoModel(Base):
    __tablename__ = "person_photos"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    person_id: Mapped[str] = mapped_column(ForeignKey("persons.id", ondelete="CASCADE"), nullable=False, index=True)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    caption: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    person: Mapped[PersonModel] = relationship(back_populates="photos")


class RelationshipModel(Base):
    __tablename__ = "relationships"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("family_trees.id", ondelete="CASCADE"), nullable=False, index=True)
    source_person_id: Mapped[str] = mapped_column(ForeignKey("persons.id", ondelete="CASCADE"), nullable=False)
    target_person_id: Mapped[str] = mapped_column(ForeignKey("persons.id", ondelete="CASCADE"), nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False)

    family: Mapped[FamilyTreeModel] = relationship(back_populates="relationships")


class FamilyEventModel(Base):
    __tablename__ = "family_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("family_trees.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False, default="custom")
    date: Mapped[str] = mapped_column(String(32), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    related_person_ids_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")

    family: Mapped[FamilyTreeModel] = relationship(back_populates="events")


class InvitationModel(Base):
    __tablename__ = "invitations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("family_trees.id", ondelete="CASCADE"), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[str] = mapped_column(String(24), nullable=False, default="editor")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="pending")
    invited_by: Mapped[str] = mapped_column(String(120), nullable=False)
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    family: Mapped[FamilyTreeModel] = relationship(back_populates="invitations")


class ActivityModel(Base):
    __tablename__ = "activity_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    family_id: Mapped[str] = mapped_column(ForeignKey("family_trees.id", ondelete="CASCADE"), nullable=False, index=True)
    family_name: Mapped[str] = mapped_column(String(160), nullable=False)
    actor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    actor_initials: Mapped[str] = mapped_column(String(8), nullable=False)
    action: Mapped[str] = mapped_column(String(160), nullable=False)
    target: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False, default="tree")
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
