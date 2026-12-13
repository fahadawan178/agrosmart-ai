from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import (
    apply_updates, audit, get_current_user, get_owned_or_404, notify,
)
from app.database.session import get_db
from app.models.models import Crop, Farm, Field, IrrigationPlan, IrrigationRecord, User
from app.schemas.schemas import (
    IrrigationPlanIn, IrrigationPlanOut, IrrigationPlanUpdateIn,
    IrrigationRecordIn, IrrigationRecordOut, IrrigationRecordUpdateIn, MessageOut,
)
from app.services import weather as weather_service

router = APIRouter(prefix="/irrigation", tags=["irrigation"])


def _check_field_crop(db, user, field_id, crop_id):
    if field_id is not None:
        get_owned_or_404(db, Field, field_id, user, "Field")
    if crop_id is not None:
        get_owned_or_404(db, Crop, crop_id, user, "Crop")


# ---- Plans ----
@router.post("/plans", response_model=IrrigationPlanOut, status_code=201)
def create_plan(payload: IrrigationPlanIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    _check_field_crop(db, user, payload.field_id, payload.crop_id)
    plan = IrrigationPlan(user_id=user.id, **payload.model_dump())
    db.add(plan)
    db.flush()
    audit(db, user.id, "create", "irrigation_plan", plan.id)
    notify(db, user.id, "Irrigation scheduled",
           f"Irrigation planned for {plan.scheduled_date} "
           f"({plan.method or 'method not set'}).", "irrigation")
    db.commit()
    db.refresh(plan)
    return plan


@router.get("/plans", response_model=list[IrrigationPlanOut])
def list_plans(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return db.scalars(
        select(IrrigationPlan).where(IrrigationPlan.user_id == user.id)
        .order_by(IrrigationPlan.scheduled_date, IrrigationPlan.id)
    ).all()


@router.get("/plans/{plan_id}", response_model=IrrigationPlanOut)
def get_plan(plan_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    return get_owned_or_404(db, IrrigationPlan, plan_id, user, "Irrigation plan")


@router.put("/plans/{plan_id}", response_model=IrrigationPlanOut)
def update_plan(plan_id: int, payload: IrrigationPlanUpdateIn,
                db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    plan = get_owned_or_404(db, IrrigationPlan, plan_id, user, "Irrigation plan")
    data = payload.model_dump(exclude_unset=True)
    _check_field_crop(db, user, data.get("field_id"), data.get("crop_id"))
    apply_updates(plan, data)
    audit(db, user.id, "update", "irrigation_plan", plan.id)
    db.commit()
    db.refresh(plan)
    return plan


@router.delete("/plans/{plan_id}", response_model=MessageOut)
def delete_plan(plan_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    plan = get_owned_or_404(db, IrrigationPlan, plan_id, user, "Irrigation plan")
    audit(db, user.id, "delete", "irrigation_plan", plan.id)
    db.delete(plan)
    db.commit()
    return MessageOut(message="Irrigation plan deleted successfully.")


# ---- Records ----
@router.post("/records", response_model=IrrigationRecordOut, status_code=201)
def create_record(payload: IrrigationRecordIn, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    _check_field_crop(db, user, payload.field_id, payload.crop_id)
    record = IrrigationRecord(user_id=user.id, **payload.model_dump())
    db.add(record)
    db.flush()
    audit(db, user.id, "create", "irrigation_record", record.id)
    notify(db, user.id, "Irrigation recorded",
           f"Irrigation of {record.water_quantity_liters or 0} liters recorded "
           f"for {record.irrigation_date}.", "irrigation")
    db.commit()
    db.refresh(record)
    return record


@router.get("/records", response_model=list[IrrigationRecordOut])
def list_records(db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    return db.scalars(
        select(IrrigationRecord).where(IrrigationRecord.user_id == user.id)
        .order_by(IrrigationRecord.irrigation_date.desc(), IrrigationRecord.id.desc())
    ).all()


@router.get("/records/{record_id}", response_model=IrrigationRecordOut)
def get_record(record_id: int, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    return get_owned_or_404(db, IrrigationRecord, record_id, user, "Irrigation record")


@router.put("/records/{record_id}", response_model=IrrigationRecordOut)
def update_record(record_id: int, payload: IrrigationRecordUpdateIn,
                  db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    record = get_owned_or_404(db, IrrigationRecord, record_id, user, "Irrigation record")
    data = payload.model_dump(exclude_unset=True)
    _check_field_crop(db, user, data.get("field_id"), data.get("crop_id"))
    apply_updates(record, data)
    audit(db, user.id, "update", "irrigation_record", record.id)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/records/{record_id}", response_model=MessageOut)
def delete_record(record_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    record = get_owned_or_404(db, IrrigationRecord, record_id, user, "Irrigation record")
    audit(db, user.id, "delete", "irrigation_record", record.id)
    db.delete(record)
    db.commit()
    return MessageOut(message="Irrigation record deleted successfully.")


# ---- Alerts ----
@router.get("/alerts")
def irrigation_alerts(farm_id: int | None = None, db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    if farm_id is not None:
        farm = get_owned_or_404(db, Farm, farm_id, user, "Farm")
    else:
        farm = db.scalars(
            select(Farm).where(Farm.user_id == user.id,
                               Farm.latitude.is_not(None),
                               Farm.longitude.is_not(None))
            .order_by(Farm.id)
        ).first()
    if farm is None or farm.latitude is None or farm.longitude is None:
        return {"alerts": [], "note": "Add latitude and longitude to a farm to get weather-based irrigation alerts."}
    try:
        forecast = weather_service.get_forecast(farm.latitude, farm.longitude)
    except weather_service.WeatherUnavailable:
        return {"alerts": [], "note": "Weather forecast is unavailable right now, so no irrigation alerts could be generated."}

    daily = forecast.get("daily") or []
    next_two = daily[:2]
    rain_next_two = sum(day.get("rainfall") or 0 for day in next_two)
    max_temp = max((day.get("temp_max") or 0 for day in next_two), default=0)
    alerts = []
    if rain_next_two > 10:
        alerts.append({
            "type": "delay_irrigation",
            "severity": "info",
            "message": f"About {round(rain_next_two, 1)} mm of rain is expected in the next 2 days. Consider delaying irrigation to save water.",
            "farm_id": farm.id,
        })
    elif max_temp >= 35 and rain_next_two < 2:
        alerts.append({
            "type": "irrigate_soon",
            "severity": "warning",
            "message": f"Hot weather (up to {max_temp}°C) with little rain expected. Consider irrigating soon, preferably early morning or evening.",
            "farm_id": farm.id,
        })
    elif rain_next_two < 2:
        alerts.append({
            "type": "monitor_soil_moisture",
            "severity": "info",
            "message": "Little rain is expected in the next 2 days. Check soil moisture and irrigate if the soil feels dry.",
            "farm_id": farm.id,
        })
    return {"alerts": alerts, "note": None, "farm_id": farm.id,
            "rainfall_next_2_days_mm": round(rain_next_two, 1)}
