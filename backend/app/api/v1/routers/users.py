from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import apply_updates, audit, get_current_user, require_admin
from app.database.session import get_db
from app.models.models import User
from app.schemas.schemas import MessageOut, RoleUpdateIn, UserOut, UserUpdateIn

router = APIRouter(prefix="/users", tags=["users"])


@router.put("/me", response_model=UserOut)
def update_me(payload: UserUpdateIn, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    apply_updates(user, payload.model_dump(exclude_unset=True))
    audit(db, user.id, "update", "user", user.id)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/me", response_model=MessageOut)
def delete_me(db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    audit(db, None, "delete", "user", user.id, details=f"Account {user.email} deleted")
    db.delete(user)
    db.commit()
    return MessageOut(message="Account deleted successfully.")


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db),
               admin: User = Depends(require_admin)):
    return db.scalars(select(User).order_by(User.id)).all()


@router.put("/{user_id}/role", response_model=UserOut)
def update_role(user_id: int, payload: RoleUpdateIn, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found.")
    target.role = payload.role
    audit(db, admin.id, "role_change", "user", target.id,
          details=f"Role set to {payload.role}")
    db.commit()
    db.refresh(target)
    return target
