from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import apply_updates, audit, get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Crop, CropVariety, Field, User
from app.schemas.schemas import (
    CropIn, CropOut, CropUpdateIn, CropVarietyIn, CropVarietyOut, MessageOut,
)

router = APIRouter(prefix="/crops", tags=["crops"])


# Varieties routes are defined before /{crop_id} so "varieties" is not
# captured as a crop id.
@router.get("/varieties", response_model=list[CropVarietyOut])
def list_varieties(db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    return db.scalars(select(CropVariety).order_by(CropVariety.id)).all()


@router.post("/varieties", response_model=CropVarietyOut, status_code=201)
def create_variety(payload: CropVarietyIn, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    variety = CropVariety(**payload.model_dump())
    db.add(variety)
    db.flush()
    audit(db, user.id, "create", "crop_variety", variety.id)
    db.commit()
    db.refresh(variety)
    return variety


def _check_variety(db: Session, variety_id: int | None) -> None:
    if variety_id is not None and db.get(CropVariety, variety_id) is None:
        raise HTTPException(status_code=404, detail="Crop variety not found.")


@router.post("", response_model=CropOut, status_code=201)
def create_crop(payload: CropIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    get_owned_or_404(db, Field, payload.field_id, user, "Field")
    _check_variety(db, payload.variety_id)
    crop = Crop(user_id=user.id, **payload.model_dump())
    db.add(crop)
    db.flush()
    audit(db, user.id, "create", "crop", crop.id, details=f"Crop '{crop.name}' created")
    db.commit()
    db.refresh(crop)
    return crop


@router.get("", response_model=list[CropOut])
def list_crops(field_id: int | None = None, status: str | None = None,
               db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    query = select(Crop).where(Crop.user_id == user.id)
    if field_id is not None:
        query = query.where(Crop.field_id == field_id)
    if status is not None:
        query = query.where(Crop.status == status)
    return db.scalars(query.order_by(Crop.id)).all()


@router.get("/{crop_id}", response_model=CropOut)
def get_crop(crop_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    return get_owned_or_404(db, Crop, crop_id, user, "Crop")


@router.put("/{crop_id}", response_model=CropOut)
def update_crop(crop_id: int, payload: CropUpdateIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    crop = get_owned_or_404(db, Crop, crop_id, user, "Crop")
    data = payload.model_dump(exclude_unset=True)
    if data.get("field_id") is not None:
        get_owned_or_404(db, Field, data["field_id"], user, "Field")
    _check_variety(db, data.get("variety_id"))
    apply_updates(crop, data)
    audit(db, user.id, "update", "crop", crop.id)
    db.commit()
    db.refresh(crop)
    return crop


@router.delete("/{crop_id}", response_model=MessageOut)
def delete_crop(crop_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    crop = get_owned_or_404(db, Crop, crop_id, user, "Crop")
    audit(db, user.id, "delete", "crop", crop.id)
    db.delete(crop)
    db.commit()
    return MessageOut(message="Crop deleted successfully.")
