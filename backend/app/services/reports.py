"""CSV and PDF report generation from the user's own records."""
import csv
import io
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import Crop, Expense, Farm, Harvest, IrrigationRecord, User

CSV_REPORTS = ("expenses", "harvests", "irrigation", "crops", "farms")
PDF_REPORTS = ("summary", "expenses", "harvests")


def _rows(db: Session, model, user: User):
    return db.scalars(
        select(model).where(model.user_id == user.id).order_by(model.id)
    ).all()


def build_csv(db: Session, user: User, report_type: str) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    if report_type == "expenses":
        writer.writerow(["id", "farm_id", "category", "amount", "expense_date", "description"])
        for e in _rows(db, Expense, user):
            writer.writerow([e.id, e.farm_id or "", e.category, e.amount,
                             e.expense_date, e.description or ""])
    elif report_type == "harvests":
        writer.writerow(["id", "field_id", "crop_id", "crop_name", "harvest_date",
                         "quantity", "unit", "notes"])
        for h in _rows(db, Harvest, user):
            writer.writerow([h.id, h.field_id or "", h.crop_id or "", h.crop_name,
                             h.harvest_date, h.quantity, h.unit, h.notes or ""])
    elif report_type == "irrigation":
        writer.writerow(["id", "field_id", "crop_id", "irrigation_date",
                         "water_quantity_liters", "method", "notes"])
        for r in _rows(db, IrrigationRecord, user):
            writer.writerow([r.id, r.field_id, r.crop_id or "", r.irrigation_date,
                             r.water_quantity_liters or "", r.method or "", r.notes or ""])
    elif report_type == "crops":
        writer.writerow(["id", "field_id", "variety_id", "name", "category",
                         "planting_date", "expected_harvest_date", "growth_stage",
                         "status", "notes"])
        for c in _rows(db, Crop, user):
            writer.writerow([c.id, c.field_id, c.variety_id or "", c.name,
                             c.category or "", c.planting_date or "",
                             c.expected_harvest_date or "", c.growth_stage or "",
                             c.status, c.notes or ""])
    elif report_type == "farms":
        writer.writerow(["id", "name", "location", "latitude", "longitude",
                         "size_acres", "soil_type", "irrigation_source"])
        for f in _rows(db, Farm, user):
            writer.writerow([f.id, f.name, f.location or "", f.latitude or "",
                             f.longitude or "", f.size_acres or "",
                             f.soil_type or "", f.irrigation_source or ""])
    return buffer.getvalue()


def build_pdf(db: Session, user: User, report_type: str, summary: dict) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4,
                            topMargin=18 * mm, bottomMargin=18 * mm,
                            leftMargin=18 * mm, rightMargin=18 * mm,
                            title=f"AgroSmart AI {report_type} report")
    styles = getSampleStyleSheet()
    story = [
        Paragraph("AgroSmart AI Report", styles["Title"]),
        Paragraph(f"Report type: {report_type} &nbsp;|&nbsp; Farmer: {user.name}",
                  styles["Normal"]),
        Spacer(1, 6 * mm),
    ]

    def add_table(headers, rows):
        data = [headers] + [[str(cell) for cell in row] for row in rows]
        table = Table(data, repeatRows=1, hAlign="LEFT")
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1b5e20")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(table)
        story.append(Spacer(1, 6 * mm))

    if report_type == "summary":
        story.append(Paragraph("Farm Summary", styles["Heading2"]))
        add_table(["Metric", "Value"], [
            ["Total farms", summary["total_farms"]],
            ["Total fields", summary["total_fields"]],
            ["Total crops", summary["total_crops"]],
            ["Total expenses", summary["expenses"]["total"]],
            ["Irrigation records", summary["irrigation"]["records_count"]],
            ["Irrigation water (liters)", summary["irrigation"]["total_water_liters"]],
        ])
        story.append(Paragraph("Expenses by Category", styles["Heading2"]))
        add_table(["Category", "Amount"],
                  sorted(summary["expenses"]["by_category"].items()) or [["—", 0]])
        story.append(Paragraph("Harvests by Crop", styles["Heading2"]))
        add_table(["Crop", "Total", "Unit"],
                  [[h["crop_name"], h["total"], h["unit"]]
                   for h in summary["harvests"]["by_crop"]] or [["—", 0, ""]])
    elif report_type == "expenses":
        story.append(Paragraph("Expenses", styles["Heading2"]))
        add_table(["Date", "Category", "Amount", "Description"],
                  [[e.expense_date, e.category, e.amount, e.description or ""]
                   for e in _rows(db, Expense, user)] or [["—", "—", 0, ""]])
    elif report_type == "harvests":
        story.append(Paragraph("Harvests", styles["Heading2"]))
        add_table(["Date", "Crop", "Quantity", "Unit"],
                  [[h.harvest_date, h.crop_name, h.quantity, h.unit]
                   for h in _rows(db, Harvest, user)] or [["—", "—", 0, ""]])

    doc.build(story)
    return buffer.getvalue()


def monthly_expense_summary(expenses) -> list[dict]:
    grouped: dict[str, dict] = {}
    for expense in expenses:
        month = expense.expense_date.strftime("%Y-%m")
        entry = grouped.setdefault(month, {"month": month, "total": 0.0,
                                           "by_category": defaultdict(float)})
        entry["total"] += expense.amount
        entry["by_category"][expense.category] += expense.amount
    return [
        {"month": e["month"], "total": round(e["total"], 2),
         "by_category": {k: round(v, 2) for k, v in e["by_category"].items()}}
        for e in sorted(grouped.values(), key=lambda item: item["month"])
    ]
