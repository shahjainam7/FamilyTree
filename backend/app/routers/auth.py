from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.helpers import new_id
from app.models import UserModel
from app.schemas import (
    AuthSessionOut,
    ForgotPasswordIn,
    LoginIn,
    RegisterIn,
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
def forgot_password(payload: ForgotPasswordIn):
    return {
        "message": f"If an account exists for {payload.email.strip().lower()}, reset instructions have been queued."
    }


@router.get("/me", response_model=UserOut)
def get_me(current_user: UserModel = Depends(get_current_user)):
    return _to_user_out(current_user)
