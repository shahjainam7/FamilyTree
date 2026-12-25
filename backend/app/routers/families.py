from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.helpers import (
    log_activity,
    new_id,
    require_family_access,
    serialize_event,
    serialize_family,
    serialize_person,
    serialize_relationship,
)
from app.models import FamilyMembershipModel, FamilyTreeModel, UserModel
from app.schemas import CreateFamilyIn, FamilyTreeOut, UpdateFamilyIn
from app.security import get_current_user

router = APIRouter(prefix="/families", tags=["Families"])


@router.get("", response_model=list[FamilyTreeOut])
def list_families(
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    memberships = (
        db.query(FamilyMembershipModel)
        .filter(FamilyMembershipModel.user_id == current_user.id)
        .all()
    )
    results = [serialize_family(m.family, m.role) for m in memberships if m.family]
    results.sort(key=lambda item: item.updated_at, reverse=True)
    return results


@router.post("", response_model=FamilyTreeOut, status_code=status.HTTP_201_CREATED)
def create_family(
    payload: CreateFamilyIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    family = FamilyTreeModel(
        id=new_id("fam"),
        name=payload.name.strip(),
        description=payload.description.strip(),
        origin_location=payload.origin_location.strip() if payload.origin_location else None,
        accent_tone=payload.accent_tone,
        owner_id=current_user.id,
        created_at=now,
        updated_at=now,
    )
    db.add(family)
    db.flush()
    db.add(
        FamilyMembershipModel(
            id=new_id("mem"),
            family_id=family.id,
            user_id=current_user.id,
            role="owner",
        )
    )
    log_activity(db, family, current_user, "created family tree", family.name, "tree")
    db.commit()
    db.refresh(family)
    return serialize_family(family, "owner")


@router.get("/{family_id}", response_model=FamilyTreeOut)
def get_family(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, role = require_family_access(db, family_id, current_user)
    return serialize_family(family, role)


@router.put("/{family_id}", response_model=FamilyTreeOut)
def update_family(
    family_id: str,
    payload: UpdateFamilyIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, role = require_family_access(db, family_id, current_user, {"owner", "admin"})

    if payload.name is not None:
        family.name = payload.name.strip()
    if payload.description is not None:
        family.description = payload.description.strip()
    if payload.origin_location is not None:
        family.origin_location = payload.origin_location.strip() or None
    if payload.accent_tone is not None:
        family.accent_tone = payload.accent_tone
    family.updated_at = datetime.now(timezone.utc)

    log_activity(db, family, current_user, "updated workspace details for", family.name, "tree")
    db.commit()
    db.refresh(family)
    return serialize_family(family, role)


@router.delete("/{family_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_family(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(db, family_id, current_user, {"owner"})
    db.delete(family)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{family_id}/tree")
def get_family_tree_graph(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, role = require_family_access(db, family_id, current_user)
    return {
        "family": serialize_family(family, role),
        "persons": [serialize_person(p) for p in family.persons],
        "relationships": [serialize_relationship(r) for r in family.relationships],
        "events": [serialize_event(ev) for ev in family.events],
    }
