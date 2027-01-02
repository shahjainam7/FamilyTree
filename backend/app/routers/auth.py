from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.email_service import send_password_reset_email
from app.helpers import log_activity, new_id
from app.models import FamilyMembershipModel, InvitationModel, UserModel
from app.schemas import (
    AuthSessionOut,
    ForgotPasswordIn,
    LoginIn,
    RegisterIn,
    UpdateProfileIn,
    UserOut,
)
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _to_user_out(user: UserModel) -> UserOut:
    return UserOut(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        avatar_url=user.avatar_url,
        title=user.title,
    )


@router.post("/register", response_model=AuthSessionOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(UserModel).filter(UserModel.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = UserModel(
        id=new_id("user"),
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        title="Family Archivist",
    )
    db.add(user)
    db.flush()

    # Auto-accept any pending invitations for this email so the new user
    # immediately has access to every family tree they were invited to.
    pending_invites = (
        db.query(InvitationModel)
        .filter(
            InvitationModel.email == email,
            InvitationModel.status == "pending",
        )
        .all()
    )
    for inv in pending_invites:
        inv.status = "accepted"
        exists = (
            db.query(FamilyMembershipModel)
            .filter(
                FamilyMembershipModel.family_id == inv.family_id,
                FamilyMembershipModel.user_id == user.id,
            )
            .first()
        )
        if not exists:
            db.add(
                FamilyMembershipModel(
                    id=new_id("mem"),
                    family_id=inv.family_id,
                    user_id=user.id,
                    role=inv.role,
                )
            )
            if inv.family:
                log_activity(
                    db,
                    inv.family,
                    user,
                    f"joined as {inv.role} in",
                    inv.family.name,
                    "invitation",
                )

    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return AuthSessionOut(access_token=token, user=_to_user_out(user))


@router.post("/login", response_model=AuthSessionOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(UserModel).filter(UserModel.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id)
    return AuthSessionOut(access_token=token, user=_to_user_out(user))


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordIn, background_tasks: BackgroundTasks):
    email = payload.email.strip().lower()
    background_tasks.add_task(send_password_reset_email, to_email=email)
    return {
        "message": f"If an account exists for {email}, reset instructions have been queued."
    }


@router.get("/me", response_model=UserOut)
def get_me(current_user: UserModel = Depends(get_current_user)):
    return _to_user_out(current_user)


@router.put("/me", response_model=UserOut)
def update_me(
    payload: UpdateProfileIn,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if "title" in payload.model_fields_set:
        current_user.title = payload.title.strip() if payload.title else None
    if "avatar_url" in payload.model_fields_set:
        current_user.avatar_url = payload.avatar_url or None

    db.commit()
    db.refresh(current_user)
    return _to_user_out(current_user)
