from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
from app.models.models import (
    AuditLog, Crop, Expense, Farm, Field, Harvest, IrrigationPlan, Notification, User,
)
from app.schemas.schemas import IrrigationPlanOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def _count(db: Session, model, user: User) -> int:
    return db.scalar(
        select(func.count()).select_from(model).where(model.user_id == user.id)
    ) or 0


@router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db),
                      user: User = Depends(get_current_user)):
    crops = db.scalars(select(Crop).where(Crop.user_id == user.id)).all()
    expenses = db.scalars(select(Expense).where(Expense.user_id == user.id)).all()
    harvests = db.scalars(select(Harvest).where(Harvest.user_id == user.id)).all()

    crop_status_counts: dict[str, int] = defaultdict(int)
    for crop in crops:
        crop_status_counts[crop.status] += 1
    expense_by_category: dict[str, float] = defaultdict(float)
    for expense in expenses:
        expense_by_category[expense.category] += expense.amount

    recent = db.scalars(
        select(AuditLog).where(AuditLog.user_id == user.id)
        .order_by(AuditLog.id.desc()).limit(10)
    ).all()
    upcoming = db.scalars(
        select(IrrigationPlan)
        .where(IrrigationPlan.user_id == user.id,
               IrrigationPlan.status == "scheduled",
               IrrigationPlan.scheduled_date >= date.today())
        .order_by(IrrigationPlan.scheduled_date)
        .limit(5)
    ).all()
    unread = db.scalar(
        select(func.count()).select_from(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
    ) or 0

    return {
        "total_farms": _count(db, Farm, user),
        "total_fields": _count(db, Field, user),
        "active_crops": sum(
            1 for crop in crops if crop.status not in ("harvested", "failed")
        ),
        "total_expenses": round(sum(e.amount for e in expenses), 2),
        "total_harvest_quantity": round(sum(h.quantity for h in harvests), 2),
        "recent_activities": [
            {
                "type": log.action,
                "description": log.details or f"{log.action} {log.entity}",
                "created_at": log.created_at.isoformat() if log.created_at else None,
            }
            for log in recent
        ],
        "expense_by_category": {
            key: round(value, 2) for key, value in expense_by_category.items()
        },
        "crop_status_counts": dict(crop_status_counts),
        "upcoming_irrigation": [
            IrrigationPlanOut.model_validate(plan).model_dump(mode="json")
            for plan in upcoming
        ],
        "notifications_unread": unread,
    }
