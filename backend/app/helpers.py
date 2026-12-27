import json
import uuid
from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import (
    ActivityModel,
    FamilyEventModel,
    FamilyMembershipModel,
    FamilyTreeModel,
    PersonModel,
    PersonPhotoModel,
    RelationshipModel,
    UserModel,
)
from app.schemas import (
    FamilyEventOut,
    FamilyTreeOut,
    PersonOut,
    PersonPhotoOut,
    RelationshipOut,
)


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


def get_initials(name: str) -> str:
    parts = [p for p in name.strip().split() if p]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def log_activity(
    db: Session,
    family: FamilyTreeModel,
    user: UserModel,
    action: str,
    target: str,
    category: str,
) -> None:
    db.flush()
    db.add(
        ActivityModel(
            id=new_id("act"),
            family_id=family.id,
            family_name=family.name,
            actor_name=user.full_name,
            actor_initials=get_initials(user.full_name),
            action=action,
            target=target,
            category=category,
            timestamp=datetime.now(timezone.utc),
        )
    )


def get_membership(db: Session, family_id: str, user_id: str) -> FamilyMembershipModel | None:
    return (
        db.query(FamilyMembershipModel)
        .filter(
            FamilyMembershipModel.family_id == family_id,
            FamilyMembershipModel.user_id == user_id,
        )
        .first()
    )


def require_family_access(
    db: Session,
    family_id: str,
    user: UserModel,
    allowed_roles: set[str] | None = None,
) -> tuple[FamilyTreeModel, str]:
    family = db.get(FamilyTreeModel, family_id)
    if not family:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family tree not found.")

    membership = get_membership(db, family_id, user.id)
    if not membership:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this family tree.")

    if allowed_roles and membership.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions for this action.",
        )

    return family, membership.role


def serialize_family(family: FamilyTreeModel, role: str) -> FamilyTreeOut:
    member_count = len(family.persons)
    generation_count = max((p.generation for p in family.persons), default=1)
    return FamilyTreeOut(
        id=family.id,
        name=family.name,
        description=family.description,
        origin_location=family.origin_location,
        thumbnail_url=family.thumbnail_url,
        accent_tone=family.accent_tone,  # type: ignore[arg-type]
        member_count=member_count,
        generation_count=generation_count,
        role=role,  # type: ignore[arg-type]
        created_at=family.created_at.isoformat(),
        updated_at=family.updated_at.isoformat(),
    )


def serialize_photo(photo: PersonPhotoModel) -> PersonPhotoOut:
    return PersonPhotoOut(
        id=photo.id,
        url=photo.url,
        caption=photo.caption,
        uploaded_at=photo.uploaded_at.isoformat(),
    )


def serialize_person(person: PersonModel) -> PersonOut:
    return PersonOut(
        id=person.id,
        family_id=person.family_id,
        full_name=person.full_name,
        gender=person.gender,  # type: ignore[arg-type]
        birth_date=person.birth_date,
        death_date=person.death_date,
        birth_tithi=person.birth_tithi,
        death_tithi=person.death_tithi,
        is_deceased=bool(person.is_deceased or person.death_date or person.death_tithi),
        birthplace=person.birthplace,
        occupation=person.occupation,
        biography=person.biography,
        photo_url=person.photo_url,
        photos=[serialize_photo(ph) for ph in sorted(person.photos, key=lambda x: x.uploaded_at, reverse=True)],
        generation=person.generation,
        birth_order=person.birth_order,
    )


def serialize_relationship(rel: RelationshipModel) -> RelationshipOut:
    return RelationshipOut(
        id=rel.id,
        family_id=rel.family_id,
        source_person_id=rel.source_person_id,
        target_person_id=rel.target_person_id,
        type=rel.type,  # type: ignore[arg-type]
    )


def serialize_event(ev: FamilyEventModel) -> FamilyEventOut:
    try:
        related = json.loads(ev.related_person_ids_json)
        if not isinstance(related, list):
            related = []
    except json.JSONDecodeError:
        related = []
    return FamilyEventOut(
        id=ev.id,
        family_id=ev.family_id,
        title=ev.title,
        type=ev.type,  # type: ignore[arg-type]
        date=ev.date,
        description=ev.description,
        related_person_ids=related,
    )


def days_until_birthday(birth_date_str: str) -> int:
    try:
        born = date.fromisoformat(birth_date_str)
    except ValueError:
        return 999
    today = date.today()
    next_bday = date(today.year, born.month, min(born.day, 28 if born.month == 2 else 30 if born.month in {4, 6, 9, 11} else 31))
    if next_bday < today:
        next_bday = date(today.year + 1, next_bday.month, next_bday.day)
    return (next_bday - today).days
