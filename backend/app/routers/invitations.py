from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.email_service import send_invitation_email, send_role_changed_email
from app.helpers import log_activity, new_id, require_family_access
from app.models import FamilyMembershipModel, InvitationModel, UserModel
from app.schemas import (
    CreateInvitationIn,
    FamilyMemberAccessOut,
    InvitationOut,
    UpdateMemberRoleIn,
)
from app.security import get_current_user

router = APIRouter(tags=["Invitations"])


def _serialize_invitation(inv: InvitationModel) -> InvitationOut:
    return InvitationOut(
        id=inv.id,
        family_id=inv.family_id,
        family_name=inv.family.name if inv.family else "Family Tree",
        email=inv.email,
        role=inv.role,  # type: ignore[arg-type]
        status=inv.status,  # type: ignore[arg-type]
        invited_by=inv.invited_by,
        sent_at=inv.sent_at.isoformat(),
    )


@router.get("/invitations", response_model=list[InvitationOut])
def list_invitations(
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family_ids = [
        m.family_id
        for m in db.query(FamilyMembershipModel)
        .filter(FamilyMembershipModel.user_id == current_user.id)
        .all()
    ]
    if not family_ids:
        return []

    invites = (
        db.query(InvitationModel)
        .filter(InvitationModel.family_id.in_(family_ids))
        .order_by(InvitationModel.sent_at.desc())
        .all()
    )
    return [_serialize_invitation(inv) for inv in invites]


@router.get("/invitations/incoming", response_model=list[InvitationOut])
def list_incoming_invitations(
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List pending invitations sent to the currently signed-in user's email."""
    user_email = current_user.email.strip().lower()
    invites = (
        db.query(InvitationModel)
        .filter(
            InvitationModel.email == user_email,
            InvitationModel.status == "pending",
        )
        .order_by(InvitationModel.sent_at.desc())
        .all()
    )
    return [_serialize_invitation(inv) for inv in invites]


@router.post("/invitations/{invitation_id}/decline", response_model=InvitationOut)
def decline_invitation(
    invitation_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Allow the invited user to decline a pending invitation."""
    inv = db.get(InvitationModel, invitation_id)
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found or has been cancelled.",
        )
    if current_user.email.strip().lower() != inv.email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only decline invitations sent to your own email address.",
        )
    inv.status = "declined"
    db.commit()
    db.refresh(inv)
    return _serialize_invitation(inv)


@router.get("/families/{family_id}/members", response_model=list[FamilyMemberAccessOut])
def list_family_members(
    family_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List active members and their roles for a family tree (readable by any member)."""
    family, _ = require_family_access(db, family_id, current_user)
    rows = (
        db.query(FamilyMembershipModel, UserModel)
        .join(UserModel, UserModel.id == FamilyMembershipModel.user_id)
        .filter(FamilyMembershipModel.family_id == family_id)
        .all()
    )
    role_rank = {"owner": 0, "admin": 1, "editor": 2, "viewer": 3}
    members = [
        FamilyMemberAccessOut(
            membership_id=membership.id,
            user_id=user.id,
            family_id=family.id,
            family_name=family.name,
            full_name=user.full_name,
            email=user.email,
            avatar_url=user.avatar_url,
            role=membership.role,  # type: ignore[arg-type]
        )
        for membership, user in rows
    ]
    members.sort(key=lambda m: (role_rank.get(m.role, 9), m.full_name.lower()))
    return members


@router.put(
    "/families/{family_id}/members/{membership_id}/role",
    response_model=FamilyMemberAccessOut,
)
def update_family_member_role(
    family_id: str,
    membership_id: str,
    payload: UpdateMemberRoleIn,
    background_tasks: BackgroundTasks,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update an active member's role (Owner and Admin only)."""
    family, _ = require_family_access(db, family_id, current_user, {"owner", "admin"})

    membership = (
        db.query(FamilyMembershipModel)
        .filter(
            FamilyMembershipModel.id == membership_id,
            FamilyMembershipModel.family_id == family_id,
        )
        .first()
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Family member access record not found.",
        )

    if membership.role == "owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The owner role cannot be modified.",
        )

    target_user = db.get(UserModel, membership.user_id)
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    old_role = membership.role
    membership.role = payload.role
    log_activity(
        db,
        family,
        current_user,
        f"changed role to {payload.role} for",
        target_user.full_name,
        "invitation",
    )
    db.commit()
    db.refresh(membership)

    if payload.notify_by_email and old_role != payload.role:
        background_tasks.add_task(
            send_role_changed_email,
            to_email=target_user.email,
            member_name=target_user.full_name,
            family_name=family.name,
            old_role=old_role,
            new_role=payload.role,
            changed_by=current_user.full_name,
        )

    return FamilyMemberAccessOut(
        membership_id=membership.id,
        user_id=target_user.id,
        family_id=family.id,
        family_name=family.name,
        full_name=target_user.full_name,
        email=target_user.email,
        avatar_url=target_user.avatar_url,
        role=membership.role,  # type: ignore[arg-type]
    )


@router.delete(
    "/families/{family_id}/members/{membership_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_family_member_access(
    family_id: str,
    membership_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove an active member's access from a family tree (Owner/Admin only)."""
    family, actor_role = require_family_access(
        db, family_id, current_user, {"owner", "admin"}
    )

    membership = (
        db.query(FamilyMembershipModel)
        .filter(
            FamilyMembershipModel.id == membership_id,
            FamilyMembershipModel.family_id == family_id,
        )
        .first()
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Family member access record not found.",
        )

    if membership.role == "owner":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The owner cannot be removed from their own family tree.",
        )

    if actor_role == "admin" and membership.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the owner can remove another admin.",
        )

    target_user = db.get(UserModel, membership.user_id)
    target_name = target_user.full_name if target_user else "member"

    # Also clean up accepted invite record for that email so they can be re-invited cleanly later
    if target_user:
        db.query(InvitationModel).filter(
            InvitationModel.family_id == family_id,
            InvitationModel.email == target_user.email.strip().lower(),
            InvitationModel.status == "accepted",
        ).delete(synchronize_session=False)

    log_activity(
        db,
        family,
        current_user,
        "removed access for",
        target_name,
        "invitation",
    )
    db.delete(membership)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/families/{family_id}/invitations",
    response_model=InvitationOut,
    status_code=status.HTTP_201_CREATED,
)
def send_invitation(
    family_id: str,
    payload: CreateInvitationIn,
    background_tasks: BackgroundTasks,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    family, _ = require_family_access(db, family_id, current_user, {"owner", "admin"})
    email = payload.email.strip().lower()

    if email == current_user.email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot invite yourself to a family tree.",
        )

    existing_user = db.query(UserModel).filter(UserModel.email == email).first()
    if existing_user:
        existing_membership = (
            db.query(FamilyMembershipModel)
            .filter(
                FamilyMembershipModel.family_id == family_id,
                FamilyMembershipModel.user_id == existing_user.id,
            )
            .first()
        )
        if existing_membership:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This user is already a member of this family tree.",
            )

    duplicate = (
        db.query(InvitationModel)
        .filter(
            InvitationModel.family_id == family_id,
            InvitationModel.email == email,
            InvitationModel.status == "pending",
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A pending invitation already exists for this email in this family tree.",
        )

    inv = InvitationModel(
        id=new_id("inv"),
        family_id=family_id,
        email=email,
        role=payload.role,
        status="pending",
        invited_by=current_user.full_name,
        sent_at=datetime.now(timezone.utc),
    )
    db.add(inv)
    log_activity(db, family, current_user, f"sent {payload.role} invitation to", email, "invitation")
    db.commit()
    db.refresh(inv)
    background_tasks.add_task(
        send_invitation_email,
        to_email=email,
        family_name=family.name,
        role=payload.role,
        invited_by=current_user.full_name,
        invitation_id=inv.id,
    )
    return _serialize_invitation(inv)


@router.get("/invitations/{invitation_id}/info")
def get_invitation_info(
    invitation_id: str,
    db: Session = Depends(get_db),
):
    """Public read-only invitation details for the accept-invitation page."""
    inv = db.get(InvitationModel, invitation_id)
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found or has been cancelled.",
        )
    account_exists = (
        db.query(UserModel).filter(UserModel.email == inv.email.lower()).first()
        is not None
    )
    return {
        "id": inv.id,
        "familyId": inv.family_id,
        "familyName": inv.family.name if inv.family else "Family Tree",
        "email": inv.email,
        "role": inv.role,
        "status": inv.status,
        "invitedBy": inv.invited_by,
        "sentAt": inv.sent_at.isoformat(),
        "accountExists": account_exists,
    }


@router.post("/invitations/{invitation_id}/accept", response_model=InvitationOut)
def accept_invitation(
    invitation_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Accept an invitation for the signed-in user and grant family tree membership."""
    inv = db.get(InvitationModel, invitation_id)
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found or has been cancelled.",
        )

    if current_user.email.strip().lower() != inv.email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This invitation was sent to {inv.email}. Please sign in with that email address.",
        )

    family = inv.family
    if inv.status != "accepted":
        inv.status = "accepted"

    existing_membership = (
        db.query(FamilyMembershipModel)
        .filter(
            FamilyMembershipModel.family_id == inv.family_id,
            FamilyMembershipModel.user_id == current_user.id,
        )
        .first()
    )
    if not existing_membership:
        db.add(
            FamilyMembershipModel(
                id=new_id("mem"),
                family_id=inv.family_id,
                user_id=current_user.id,
                role=inv.role,
            )
        )
        if family:
            log_activity(
                db,
                family,
                current_user,
                f"accepted {inv.role} invitation to",
                family.name,
                "invitation",
            )

    db.commit()
    db.refresh(inv)
    return _serialize_invitation(inv)


@router.post("/invitations/{invitation_id}/resend", response_model=InvitationOut)
def resend_invitation(
    invitation_id: str,
    background_tasks: BackgroundTasks,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = db.get(InvitationModel, invitation_id)
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    family, _ = require_family_access(db, inv.family_id, current_user, {"owner", "admin"})
    inv.sent_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(inv)
    background_tasks.add_task(
        send_invitation_email,
        to_email=inv.email,
        family_name=family.name,
        role=inv.role,
        invited_by=current_user.full_name,
        invitation_id=inv.id,
    )
    return _serialize_invitation(inv)


@router.delete("/invitations/{invitation_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_invitation(
    invitation_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    inv = db.get(InvitationModel, invitation_id)
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    family, _ = require_family_access(db, inv.family_id, current_user, {"owner", "admin"})
    log_activity(db, family, current_user, "cancelled invitation for", inv.email, "invitation")
    db.delete(inv)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
