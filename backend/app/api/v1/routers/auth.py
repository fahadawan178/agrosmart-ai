from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import audit, get_current_user
from app.core.rate_limit import rate_limit
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.database.session import get_db
from app.models.models import PasswordResetToken, RefreshToken, User
from app.schemas.schemas import (
    ForgotPasswordIn,
    LoginIn,
    MessageOut,
    RefreshIn,
    RegisterIn,
    ResetPasswordIn,
    TokenOut,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"],
                   dependencies=[Depends(rate_limit(100))])


def _issue_tokens(db: Session, user: User) -> TokenOut:
    raw_refresh = generate_opaque_token()
    db.add(RefreshToken(
        user_id=user.id,
        hashed_token=hash_token(raw_refresh),
        expires_at=datetime.now(timezone.utc)
        + timedelta(days=settings.refresh_token_expire_days),
    ))
    db.commit()
    return TokenOut(
        access_token=create_access_token(user.id, user.role),
        refresh_token=raw_refresh,
        token_type="bearer",
        user=UserOut.model_validate(user),
    )


def _valid_refresh_token(db: Session, raw: str) -> RefreshToken | None:
    record = db.scalars(
        select(RefreshToken).where(RefreshToken.hashed_token == hash_token(raw))
    ).first()
    if record is None or record.revoked:
        return None
    expires = record.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        return None
    return record


@router.post("/register", response_model=TokenOut, status_code=201)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    existing = db.scalars(select(User).where(User.email == payload.email)).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email is already registered.")
    user = User(
        name=payload.name, email=payload.email,
        hashed_password=hash_password(payload.password),
        phone=payload.phone, language=payload.language, role="farmer",
    )
    db.add(user)
    db.flush()
    audit(db, user.id, "register", "user", user.id)
    db.commit()
    db.refresh(user)
    return _issue_tokens(db, user)


@router.post("/login", response_model=TokenOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.scalars(select(User).where(User.email == payload.email)).first()
    if user is None or not user.is_active or not verify_password(
        payload.password, user.hashed_password
    ):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    audit(db, user.id, "login", "user", user.id)
    db.commit()
    return _issue_tokens(db, user)


@router.post("/refresh", response_model=TokenOut)
def refresh(payload: RefreshIn, db: Session = Depends(get_db)):
    record = _valid_refresh_token(db, payload.refresh_token)
    if record is None:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")
    user = db.get(User, record.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")
    record.revoked = True  # rotate: old token can never be used again
    db.commit()
    return _issue_tokens(db, user)


@router.post("/logout", response_model=MessageOut)
def logout(payload: RefreshIn, db: Session = Depends(get_db)):
    record = db.scalars(
        select(RefreshToken).where(
            RefreshToken.hashed_token == hash_token(payload.refresh_token)
        )
    ).first()
    if record is not None:
        record.revoked = True
        audit(db, record.user_id, "logout", "user", record.user_id)
        db.commit()
    return MessageOut(message="Logged out successfully.")


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.scalars(select(User).where(User.email == payload.email)).first()
    response = {"message": "If this email is registered, a password reset link has been sent."}
    if user is not None:
        raw = generate_opaque_token()
        db.add(PasswordResetToken(
            user_id=user.id, hashed_token=hash_token(raw),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        ))
        db.commit()
        # Development convenience only: no email service is bundled, so the
        # token is returned outside production to allow local testing.
        if not settings.is_production:
            response["reset_token"] = raw
    return response


@router.post("/reset-password", response_model=MessageOut)
def reset_password(payload: ResetPasswordIn, db: Session = Depends(get_db)):
    record = db.scalars(
        select(PasswordResetToken).where(
            PasswordResetToken.hashed_token == hash_token(payload.token)
        )
    ).first()
    expires = record.expires_at if record else None
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if record is None or record.used or expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    user = db.get(User, record.user_id)
    if user is None:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    user.hashed_password = hash_password(payload.new_password)
    record.used = True
    for token in db.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user.id)
    ).all():
        token.revoked = True
    audit(db, user.id, "password_reset", "user", user.id)
    db.commit()
    return MessageOut(message="Password reset successfully.")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
