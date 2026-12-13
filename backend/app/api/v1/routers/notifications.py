from fastapi import APIRouter, Depends
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Notification, User
from app.schemas.schemas import MessageOut, NotificationOut

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationOut])
def list_notifications(db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    return db.scalars(
        select(Notification).where(Notification.user_id == user.id)
        .order_by(Notification.id.desc())
    ).all()


# Defined before /{notification_id}/read handling of a specific id is not
# required here because the paths differ, but keep read-all explicit.
@router.put("/read-all", response_model=MessageOut)
def mark_all_read(db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    db.commit()
    return MessageOut(message="All notifications marked as read.")


@router.put("/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: int, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    notification = get_owned_or_404(
        db, Notification, notification_id, user, "Notification"
    )
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return notification
