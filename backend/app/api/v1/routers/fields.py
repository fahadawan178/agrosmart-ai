from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import apply_updates, audit, get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Farm, Field, User
from app.schemas.schemas import FieldIn, FieldOut, FieldUpdateIn, MessageOut

router = APIRouter(prefix="/fields", tags=["fields"])


@router.post("", response_model=FieldOut, status_code=201)
def create_field(payload: FieldIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    get_owned_or_404(db, Farm, payload.farm_id, user, "Farm")
    field = Field(user_id=user.id, **payload.model_dump())
    db.add(field)
    db.flush()
    audit(db, user.id, "create", "field", field.id, details=f"Field '{field.name}' created")
    db.commit()
    db.refresh(field)
    return field


@router.get("", response_model=list[FieldOut])
def list_fields(farm_id: int | None = None, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    query = select(Field).where(Field.user_id == user.id)
    if farm_id is not None:
        query = query.where(Field.farm_id == farm_id)
    return db.scalars(query.order_by(Field.id)).all()


@router.get("/{field_id}", response_model=FieldOut)
def get_field(field_id: int, db: Session = Depends(get_db),
              user: User = Depends(get_current_user)):
    return get_owned_or_404(db, Field, field_id, user, "Field")


@router.put("/{field_id}", response_model=FieldOut)
def update_field(field_id: int, payload: FieldUpdateIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    field = get_owned_or_404(db, Field, field_id, user, "Field")
    data = payload.model_dump(exclude_unset=True)
    if data.get("farm_id") is not None:
        get_owned_or_404(db, Farm, data["farm_id"], user, "Farm")
    apply_updates(field, data)
    audit(db, user.id, "update", "field", field.id)
    db.commit()
    db.refresh(field)
    return field


@router.delete("/{field_id}", response_model=MessageOut)
def delete_field(field_id: int, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    field = get_owned_or_404(db, Field, field_id, user, "Field")
    audit(db, user.id, "delete", "field", field.id)
    db.delete(field)
    db.commit()
    return MessageOut(message="Field deleted successfully.")
