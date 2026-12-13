from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import apply_updates, audit, get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Farm, User
from app.schemas.schemas import FarmIn, FarmOut, FarmUpdateIn, MessageOut

router = APIRouter(prefix="/farms", tags=["farms"])


@router.post("", response_model=FarmOut, status_code=201)
def create_farm(payload: FarmIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    farm = Farm(user_id=user.id, **payload.model_dump())
    db.add(farm)
    db.flush()
    audit(db, user.id, "create", "farm", farm.id, details=f"Farm '{farm.name}' created")
    db.commit()
    db.refresh(farm)
    return farm


@router.get("", response_model=list[FarmOut])
def list_farms(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.scalars(
        select(Farm).where(Farm.user_id == user.id).order_by(Farm.id)
    ).all()


@router.get("/{farm_id}", response_model=FarmOut)
def get_farm(farm_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    return get_owned_or_404(db, Farm, farm_id, user, "Farm")


@router.put("/{farm_id}", response_model=FarmOut)
def update_farm(farm_id: int, payload: FarmUpdateIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    farm = get_owned_or_404(db, Farm, farm_id, user, "Farm")
    apply_updates(farm, payload.model_dump(exclude_unset=True))
    audit(db, user.id, "update", "farm", farm.id)
    db.commit()
    db.refresh(farm)
    return farm


@router.delete("/{farm_id}", response_model=MessageOut)
def delete_farm(farm_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    farm = get_owned_or_404(db, Farm, farm_id, user, "Farm")
    audit(db, user.id, "delete", "farm", farm.id)
    db.delete(farm)
    db.commit()
    return MessageOut(message="Farm deleted successfully.")
