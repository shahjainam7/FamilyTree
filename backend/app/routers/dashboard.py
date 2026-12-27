from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.helpers import days_until_birthday, serialize_family
from app.models import (
    ActivityModel,
    FamilyMembershipModel,
    InvitationModel,
    PersonModel,
    UserModel,
)
from app.schemas import ActivityItemOut, DashboardSummaryOut, UpcomingBirthdayOut
from app.security import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    memberships = (
        db.query(FamilyMembershipModel)
        .filter(FamilyMembershipModel.user_id == current_user.id)
        .all()
    )
    families = [serialize_family(m.family, m.role) for m in memberships if m.family]
    families.sort(key=lambda f: f.updated_at, reverse=True)
    family_ids = [f.id for f in families]
    family_name_map = {f.id: f.name for f in families}

    total_members = sum(f.member_count for f in families)
    total_generations = max((f.generation_count for f in families), default=0)

    pending_invitations = (
        db.query(InvitationModel)
        .filter(
            InvitationModel.family_id.in_(family_ids),
            InvitationModel.status == "pending",
        )
        .count()
        if family_ids
        else 0
    )

    activities = (
        db.query(ActivityModel)
        .filter(ActivityModel.family_id.in_(family_ids))
        .order_by(ActivityModel.timestamp.desc())
        .limit(6)
        .all()
        if family_ids
        else []
    )
    recent_activity = [
        ActivityItemOut(
            id=a.id,
            family_id=a.family_id,
            family_name=a.family_name,
            actor_name=a.actor_name,
            actor_initials=a.actor_initials,
            action=a.action,
            target=a.target,
            timestamp=a.timestamp.isoformat(),
            category=a.category,  # type: ignore[arg-type]
        )
        for a in activities
    ]

    living_persons = (
        db.query(PersonModel)
        .filter(
            PersonModel.family_id.in_(family_ids),
            PersonModel.birth_date.isnot(None),
            PersonModel.death_date.is_(None),
            PersonModel.is_deceased.is_(False),
        )
        .all()
        if family_ids
        else []
    )
    living_persons.sort(key=lambda p: days_until_birthday(p.birth_date or ""))
    upcoming_birthdays = [
        UpcomingBirthdayOut(
            person_id=p.id,
            full_name=p.full_name,
            family_id=p.family_id,
            family_name=family_name_map.get(p.family_id, "Family Tree"),
            birth_date=p.birth_date or "",
            photo_url=p.photo_url,
        )
        for p in living_persons[:4]
    ]

    return DashboardSummaryOut(
        total_families=len(families),
        total_members=total_members,
        total_generations=total_generations,
        pending_invitations=pending_invitations,
        recent_activity=recent_activity,
        upcoming_birthdays=upcoming_birthdays,
        families=families,
    )
