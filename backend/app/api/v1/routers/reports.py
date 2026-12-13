from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
from app.models.models import (
    Crop, Expense, Farm, Field, Harvest, IrrigationPlan, IrrigationRecord, User,
)
from app.services.reports import (
    CSV_REPORTS, PDF_REPORTS, build_csv, build_pdf, monthly_expense_summary,
)

router = APIRouter(prefix="/reports", tags=["reports"])


def build_summary(db: Session, user: User) -> dict:
    def count(model) -> int:
        return db.scalar(
            select(func.count()).select_from(model).where(model.user_id == user.id)
        ) or 0

    expenses = db.scalars(select(Expense).where(Expense.user_id == user.id)).all()
    harvests = db.scalars(select(Harvest).where(Harvest.user_id == user.id)).all()
    irrigation_records = db.scalars(
        select(IrrigationRecord).where(IrrigationRecord.user_id == user.id)
    ).all()

    expense_by_category: dict[str, float] = defaultdict(float)
    for expense in expenses:
        expense_by_category[expense.category] += expense.amount
    harvest_by_crop: dict[tuple[str, str], dict] = {}
    for harvest in harvests:
        entry = harvest_by_crop.setdefault(
            (harvest.crop_name, harvest.unit),
            {"crop_name": harvest.crop_name, "total": 0.0, "unit": harvest.unit,
             "count": 0},
        )
        entry["total"] += harvest.quantity
        entry["count"] += 1

    return {
        "total_farms": count(Farm),
        "total_fields": count(Field),
        "total_crops": count(Crop),
        "expenses": {
            "total": round(sum(e.amount for e in expenses), 2),
            "by_category": {k: round(v, 2) for k, v in expense_by_category.items()},
            "monthly": monthly_expense_summary(expenses),
        },
        "harvests": {
            "by_crop": [
                {**entry, "total": round(entry["total"], 2)}
                for entry in sorted(harvest_by_crop.values(),
                                    key=lambda e: e["crop_name"])
            ],
            "total_records": len(harvests),
        },
        "irrigation": {
            "plans_count": count(IrrigationPlan),
            "records_count": len(irrigation_records),
            "total_water_liters": round(
                sum(r.water_quantity_liters or 0 for r in irrigation_records), 2
            ),
        },
    }


@router.get("/summary")
def reports_summary(db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    return build_summary(db, user)


@router.get("/export.csv")
def export_csv(report_type: str = Query(default="expenses"),
               db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    if report_type not in CSV_REPORTS:
        raise HTTPException(
            status_code=400,
            detail=f"report_type must be one of: {', '.join(CSV_REPORTS)}.",
        )
    content = build_csv(db, user, report_type)
    return Response(
        content=content, media_type="text/csv",
        headers={"Content-Disposition":
                 f'attachment; filename="agrosmart-{report_type}.csv"'},
    )


@router.get("/export.pdf")
def export_pdf(report_type: str = Query(default="summary"),
               db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    if report_type not in PDF_REPORTS:
        raise HTTPException(
            status_code=400,
            detail=f"report_type must be one of: {', '.join(PDF_REPORTS)}.",
        )
    content = build_pdf(db, user, report_type, build_summary(db, user))
    return Response(
        content=content, media_type="application/pdf",
        headers={"Content-Disposition":
                 f'attachment; filename="agrosmart-{report_type}.pdf"'},
    )
