from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import apply_updates, audit, get_current_user, get_owned_or_404
from app.database.session import get_db
from app.models.models import Expense, Farm, User
from app.schemas.schemas import ExpenseIn, ExpenseOut, ExpenseUpdateIn, MessageOut
from app.services.reports import monthly_expense_summary

router = APIRouter(prefix="/expenses", tags=["expenses"])


@router.post("", response_model=ExpenseOut, status_code=201)
def create_expense(payload: ExpenseIn, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    if payload.farm_id is not None:
        get_owned_or_404(db, Farm, payload.farm_id, user, "Farm")
    expense = Expense(user_id=user.id, **payload.model_dump())
    db.add(expense)
    db.flush()
    audit(db, user.id, "create", "expense", expense.id,
          details=f"Expense {expense.category} {expense.amount} recorded")
    db.commit()
    db.refresh(expense)
    return expense


@router.get("", response_model=list[ExpenseOut])
def list_expenses(category: str | None = None, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    query = select(Expense).where(Expense.user_id == user.id)
    if category is not None:
        query = query.where(Expense.category == category)
    return db.scalars(query.order_by(Expense.expense_date.desc(), Expense.id.desc())).all()


# Defined before /{expense_id} so "summary" is not captured as an id.
@router.get("/summary/monthly")
def monthly_summary(db: Session = Depends(get_db),
                    user: User = Depends(get_current_user)):
    expenses = db.scalars(
        select(Expense).where(Expense.user_id == user.id)
    ).all()
    return monthly_expense_summary(expenses)


@router.get("/{expense_id}", response_model=ExpenseOut)
def get_expense(expense_id: int, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    return get_owned_or_404(db, Expense, expense_id, user, "Expense")


@router.put("/{expense_id}", response_model=ExpenseOut)
def update_expense(expense_id: int, payload: ExpenseUpdateIn,
                   db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    expense = get_owned_or_404(db, Expense, expense_id, user, "Expense")
    data = payload.model_dump(exclude_unset=True)
    if data.get("farm_id") is not None:
        get_owned_or_404(db, Farm, data["farm_id"], user, "Farm")
    apply_updates(expense, data)
    audit(db, user.id, "update", "expense", expense.id)
    db.commit()
    db.refresh(expense)
    return expense


@router.delete("/{expense_id}", response_model=MessageOut)
def delete_expense(expense_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    expense = get_owned_or_404(db, Expense, expense_id, user, "Expense")
    audit(db, user.id, "delete", "expense", expense.id)
    db.delete(expense)
    db.commit()
    return MessageOut(message="Expense deleted successfully.")
