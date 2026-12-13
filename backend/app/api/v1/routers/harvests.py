from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import apply_updates, audit, get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Crop, Field, Harvest, User
from app.schemas.schemas import HarvestIn, HarvestOut, HarvestUpdateIn, MessageOut

router = APIRouter(prefix="/harvests", tags=["harvests"])


def _check_refs(db, user, field_id, crop_id):
    if field_id is not None:
        get_owned_or_404(db, Field, field_id, user, "Field")
    if crop_id is not None:
        get_owned_or_404(db, Crop, crop_id, user, "Crop")


@router.post("", response_model=HarvestOut, status_code=201)
def create_harvest(payload: HarvestIn, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    _check_refs(db, user, payload.field_id, payload.crop_id)
    harvest = Harvest(user_id=user.id, **payload.model_dump())
    db.add(harvest)
    db.flush()
    audit(db, user.id, "create", "harvest", harvest.id,
          details=f"Harvest {harvest.crop_name} {harvest.quantity} {harvest.unit} recorded")
    db.commit()
    db.refresh(harvest)
    return harvest


@router.get("", response_model=list[HarvestOut])
def list_harvests(db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    return db.scalars(
        select(Harvest).where(Harvest.user_id == user.id)
        .order_by(Harvest.harvest_date.desc(), Harvest.id.desc())
    ).all()


# Defined before /{harvest_id} so "analytics" is not captured as an id.
@router.get("/analytics")
def harvest_analytics(db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    harvests = db.scalars(select(Harvest).where(Harvest.user_id == user.id)).all()
    by_unit: dict[str, float] = defaultdict(float)
    by_crop: dict[tuple[str, str], dict] = {}
    monthly: dict[str, dict] = {}
    for harvest in harvests:
        by_unit[harvest.unit] += harvest.quantity
        key = (harvest.crop_name, harvest.unit)
        entry = by_crop.setdefault(key, {"crop_name": harvest.crop_name,
                                         "total": 0.0, "unit": harvest.unit,
                                         "count": 0})
        entry["total"] += harvest.quantity
        entry["count"] += 1
        month = harvest.harvest_date.strftime("%Y-%m")
        month_entry = monthly.setdefault(month, {"month": month, "total": 0.0,
                                                 "count": 0})
        month_entry["total"] += harvest.quantity
        month_entry["count"] += 1
    return {
        "total_quantity_by_unit": {k: round(v, 2) for k, v in by_unit.items()},
        "by_crop": [
            {**entry, "total": round(entry["total"], 2)}
            for entry in sorted(by_crop.values(), key=lambda e: e["crop_name"])
        ],
        "monthly": [
            {**entry, "total": round(entry["total"], 2)}
            for entry in sorted(monthly.values(), key=lambda e: e["month"])
        ],
    }


@router.get("/{harvest_id}", response_model=HarvestOut)
def get_harvest(harvest_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    return get_owned_or_404(db, Harvest, harvest_id, user, "Harvest")


@router.put("/{harvest_id}", response_model=HarvestOut)
def update_harvest(harvest_id: int, payload: HarvestUpdateIn,
                   db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    harvest = get_owned_or_404(db, Harvest, harvest_id, user, "Harvest")
    data = payload.model_dump(exclude_unset=True)
    _check_refs(db, user, data.get("field_id"), data.get("crop_id"))
    apply_updates(harvest, data)
    audit(db, user.id, "update", "harvest", harvest.id)
    db.commit()
    db.refresh(harvest)
    return harvest


@router.delete("/{harvest_id}", response_model=MessageOut)
def delete_harvest(harvest_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    harvest = get_owned_or_404(db, Harvest, harvest_id, user, "Harvest")
    audit(db, user.id, "delete", "harvest", harvest.id)
    db.delete(harvest)
    db.commit()
    return MessageOut(message="Harvest deleted successfully.")
