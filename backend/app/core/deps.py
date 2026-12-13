"""Shared FastAPI dependencies and ownership/audit helpers."""
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database.session import get_db
from app.models.models import AuditLog, Notification, User

_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Authentication required.")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return user


def get_owned_or_404(db: Session, model, object_id: int, user: User, label: str = "Resource"):
    """Fetch a row owned by `user`; other users' rows look like they don't exist."""
    obj = db.get(model, object_id)
    if obj is None or getattr(obj, "user_id", None) != user.id:
        raise HTTPException(status_code=404, detail=f"{label} not found.")
    return obj


def audit(db: Session, user_id: int | None, action: str, entity: str,
          entity_id: int | None = None, details: str | None = None) -> None:
    db.add(AuditLog(user_id=user_id, action=action, entity=entity,
                    entity_id=entity_id, details=details))


def notify(db: Session, user_id: int, title: str, message: str,
           type_: str = "info") -> None:
    db.add(Notification(user_id=user_id, title=title, message=message, type=type_))


def apply_updates(obj, data: dict) -> None:
    for key, value in data.items():
        setattr(obj, key, value)
