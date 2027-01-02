import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.config import UPLOAD_DIR
from app.database import get_db
from app.helpers import (
    log_activity,
    new_id,
    require_family_access,
    serialize_event,
    serialize_person,
    serialize_photo,
    serialize_relationship,
)
from app.models import (
    FamilyEventModel,
    PersonModel,
    PersonPhotoModel,
    RelationshipModel,
    UserModel,
)
from app.schemas import (
    CreateEventIn,
    CreatePersonIn,
    CreateRelationshipIn,
    FamilyEventOut,
    PersonOut,
    PersonPhotoOut,
    RelationshipOut,
    UpdateEventIn,
    UpdatePersonIn,
)
from app.security import get_current_user

router = APIRouter(tags=["Persons, Relationships & Events"])


# --- Persons ---
@router.get("/families/{family_id}/persons", response_model=list[PersonOut])
def list_persons(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(db, family_id, current_user)
    persons = sorted(
        family.persons,
        key=lambda p: (
            p.generation,
            0 if p.birth_order is not None else 1,
            p.birth_order if p.birth_order is not None else 9999,
            0 if p.birth_date else 1,
            p.birth_date or "",
            p.full_name.lower(),
        ),
    )
    return [serialize_person(p) for p in persons]


@router.post(
    "/families/{family_id}/persons",
    response_model=PersonOut,
    status_code=status.HTTP_201_CREATED,
)
def create_person(
    family_id: str,
    payload: CreatePersonIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(
        db, family_id, current_user, {"owner", "admin", "editor"}
    )
    person = PersonModel(
        id=new_id("p"),
        family_id=family_id,
        full_name=payload.full_name.strip(),
        gender=payload.gender,
        birth_date=payload.birth_date or None,
        death_date=payload.death_date or None,
        birth_tithi=payload.birth_tithi.strip() if payload.birth_tithi else None,
        death_tithi=payload.death_tithi.strip() if payload.death_tithi else None,
        is_deceased=bool(payload.is_deceased or payload.death_date or payload.death_tithi),
        birthplace=payload.birthplace.strip() if payload.birthplace else None,
        occupation=payload.occupation.strip() if payload.occupation else None,
        biography=payload.biography.strip() if payload.biography else None,
        photo_url=payload.photo_url or None,
        generation=payload.generation,
        birth_order=payload.birth_order,
    )
    db.add(person)
    db.flush()
    if payload.photo_url:
        db.add(
            PersonPhotoModel(
                id=new_id("photo"),
                person_id=person.id,
                url=payload.photo_url,
                caption=f"{person.full_name} portrait",
            )
        )
    family.updated_at = datetime.now(timezone.utc)
    log_activity(db, family, current_user, "added family member", person.full_name, "member")
    db.commit()
    db.refresh(person)
    return serialize_person(person)


@router.get("/persons/{person_id}", response_model=PersonOut)
def get_person(
    person_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    person = db.get(PersonModel, person_id)
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family member not found.")
    require_family_access(db, person.family_id, current_user)
    return serialize_person(person)


@router.put("/persons/{person_id}", response_model=PersonOut)
def update_person(
    person_id: str,
    payload: UpdatePersonIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    person = db.get(PersonModel, person_id)
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family member not found.")
    family, _ = require_family_access(
        db, person.family_id, current_user, {"owner", "admin", "editor"}
    )

    if payload.full_name is not None:
        person.full_name = payload.full_name.strip()
    if payload.gender is not None:
        person.gender = payload.gender
    if payload.birth_date is not None:
        person.birth_date = payload.birth_date or None
    if payload.death_date is not None:
        person.death_date = payload.death_date or None
        if person.death_date:
            person.is_deceased = True
    if payload.birth_tithi is not None:
        person.birth_tithi = payload.birth_tithi.strip() or None
    if payload.death_tithi is not None:
        person.death_tithi = payload.death_tithi.strip() or None
        if person.death_tithi:
            person.is_deceased = True
    if payload.is_deceased is not None:
        person.is_deceased = payload.is_deceased
        if not payload.is_deceased:
            person.death_date = None
            person.death_tithi = None
    if payload.birthplace is not None:
        person.birthplace = payload.birthplace.strip() or None
    if payload.occupation is not None:
        person.occupation = payload.occupation.strip() or None
    if payload.biography is not None:
        person.biography = payload.biography.strip() or None
    if payload.photo_url is not None:
        person.photo_url = payload.photo_url or None
    if payload.generation is not None:
        person.generation = payload.generation
    if "birth_order" in payload.model_fields_set:
        person.birth_order = payload.birth_order

    family.updated_at = datetime.now(timezone.utc)
    log_activity(db, family, current_user, "updated profile of", person.full_name, "member")
    db.commit()
    db.refresh(person)
    return serialize_person(person)


@router.delete("/persons/{person_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_person(
    person_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    person = db.get(PersonModel, person_id)
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family member not found.")
    family, _ = require_family_access(
        db, person.family_id, current_user, {"owner", "admin", "editor"}
    )

    db.query(RelationshipModel).filter(
        (RelationshipModel.source_person_id == person_id)
        | (RelationshipModel.target_person_id == person_id)
    ).delete(synchronize_session=False)

    family.updated_at = datetime.now(timezone.utc)
    log_activity(db, family, current_user, "removed member", person.full_name, "member")
    db.delete(person)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/persons/{person_id}/photos", response_model=PersonPhotoOut, status_code=status.HTTP_201_CREATED)
def upload_person_photo(
    person_id: str,
    request: Request,
    file: UploadFile = File(...),
    caption: str = Form(default=""),
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    person = db.get(PersonModel, person_id)
    if not person:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family member not found.")
    family, _ = require_family_access(
        db, person.family_id, current_user, {"owner", "admin", "editor"}
    )

    suffix = Path(file.filename or "photo.png").suffix.lower() or ".png"
    if suffix not in {".png", ".jpg", ".jpeg", ".webp"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported image format.")

    filename = f"{new_id('img')}{suffix}"
    dest = UPLOAD_DIR / filename
    with dest.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    url = f"{str(request.base_url).rstrip('/')}/uploads/{filename}"
    photo = PersonPhotoModel(
        id=new_id("photo"),
        person_id=person_id,
        url=url,
        caption=caption.strip() or (file.filename or "Family photo"),
    )
    if not person.photo_url:
        person.photo_url = url
    db.add(photo)
    log_activity(db, family, current_user, "uploaded a photo for", person.full_name, "member")
    db.commit()
    db.refresh(photo)
    return serialize_photo(photo)


# --- Relationships ---
@router.get("/families/{family_id}/relationships", response_model=list[RelationshipOut])
def list_relationships(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(db, family_id, current_user)
    return [serialize_relationship(r) for r in family.relationships]


@router.post(
    "/families/{family_id}/relationships",
    response_model=RelationshipOut,
    status_code=status.HTTP_201_CREATED,
)
def add_relationship(
    family_id: str,
    payload: CreateRelationshipIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(
        db, family_id, current_user, {"owner", "admin", "editor"}
    )
    if payload.source_person_id == payload.target_person_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A person cannot be linked to themselves.",
        )

    # Prevent duplicate edges in the database (check both directions for spouses)
    existing = (
        db.query(RelationshipModel)
        .filter(
            RelationshipModel.family_id == family_id,
            RelationshipModel.type == payload.type,
            RelationshipModel.source_person_id == payload.source_person_id,
            RelationshipModel.target_person_id == payload.target_person_id,
        )
        .first()
    )
    if not existing and payload.type in {"spouse", "former_spouse"}:
        existing = (
            db.query(RelationshipModel)
            .filter(
                RelationshipModel.family_id == family_id,
                RelationshipModel.type == payload.type,
                RelationshipModel.source_person_id == payload.target_person_id,
                RelationshipModel.target_person_id == payload.source_person_id,
            )
            .first()
        )
    if existing:
        return serialize_relationship(existing)

    rel = RelationshipModel(
        id=new_id("r"),
        family_id=family_id,
        source_person_id=payload.source_person_id,
        target_person_id=payload.target_person_id,
        type=payload.type,
    )
    db.add(rel)
    db.flush()

    # When linking two spouses, automatically connect any child that currently
    # has ONLY one of them as a parent so both parents share the child in the DB
    # and the tree renders the child from the center union heart.
    if payload.type == "spouse":
        pair = (payload.source_person_id, payload.target_person_id)
        for current_parent_id, other_parent_id in (
            (pair[0], pair[1]),
            (pair[1], pair[0]),
        ):
            parent_edges = (
                db.query(RelationshipModel)
                .filter(
                    RelationshipModel.family_id == family_id,
                    RelationshipModel.source_person_id == current_parent_id,
                    RelationshipModel.type.in_(
                        ["parent_child", "adoptive_parent", "step_parent"]
                    ),
                )
                .all()
            )
            for edge in parent_edges:
                child_id = edge.target_person_id
                # Only auto-link if the child does not already have a second parent
                existing_parents = (
                    db.query(RelationshipModel)
                    .filter(
                        RelationshipModel.family_id == family_id,
                        RelationshipModel.target_person_id == child_id,
                        RelationshipModel.type.in_(
                            ["parent_child", "adoptive_parent", "step_parent"]
                        ),
                    )
                    .all()
                )
                if len(existing_parents) == 1 and existing_parents[0].source_person_id == current_parent_id:
                    already_linked = any(
                        p.source_person_id == other_parent_id for p in existing_parents
                    )
                    if not already_linked and other_parent_id != child_id:
                        db.add(
                            RelationshipModel(
                                id=new_id("r"),
                                family_id=family_id,
                                source_person_id=other_parent_id,
                                target_person_id=child_id,
                                type="parent_child",
                            )
                        )

    family.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(rel)
    return serialize_relationship(rel)


@router.delete("/relationships/{relationship_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_relationship(
    relationship_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rel = db.get(RelationshipModel, relationship_id)
    if not rel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Relationship not found.")
    require_family_access(db, rel.family_id, current_user, {"owner", "admin", "editor"})
    db.delete(rel)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Events ---
@router.get("/families/{family_id}/events", response_model=list[FamilyEventOut])
def list_events(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(db, family_id, current_user)
    events = sorted(family.events, key=lambda ev: ev.date, reverse=True)
    return [serialize_event(ev) for ev in events]


@router.post(
    "/families/{family_id}/events",
    response_model=FamilyEventOut,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    family_id: str,
    payload: CreateEventIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(
        db, family_id, current_user, {"owner", "admin", "editor"}
    )
    ev = FamilyEventModel(
        id=new_id("ev"),
        family_id=family_id,
        title=payload.title.strip(),
        type=payload.type,
        date=payload.date,
        description=payload.description.strip() if payload.description else None,
        related_person_ids_json=json.dumps(payload.related_person_ids),
    )
    db.add(ev)
    log_activity(db, family, current_user, "recorded event", ev.title, "event")
    db.commit()
    db.refresh(ev)
    return serialize_event(ev)


@router.put("/events/{event_id}", response_model=FamilyEventOut)
def update_event(
    event_id: str,
    payload: UpdateEventIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ev = db.get(FamilyEventModel, event_id)
    if not ev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    family, _ = require_family_access(
        db, ev.family_id, current_user, {"owner", "admin", "editor"}
    )
    if payload.title is not None:
        ev.title = payload.title.strip()
    if payload.type is not None:
        ev.type = payload.type
    if payload.date is not None:
        ev.date = payload.date
    if payload.description is not None:
        ev.description = payload.description.strip() or None
    if payload.related_person_ids is not None:
        ev.related_person_ids_json = json.dumps(payload.related_person_ids)

    log_activity(db, family, current_user, "updated event", ev.title, "event")
    db.commit()
    db.refresh(ev)
    return serialize_event(ev)


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ev = db.get(FamilyEventModel, event_id)
    if not ev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
    family, _ = require_family_access(
        db, ev.family_id, current_user, {"owner", "admin", "editor"}
    )
    log_activity(db, family, current_user, "removed event", ev.title, "event")
    db.delete(ev)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
