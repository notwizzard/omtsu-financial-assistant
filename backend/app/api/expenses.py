import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models import Expense, User
from app.schemas.expense import CATEGORY_VALUES, ExpenseOut, ExpensePage, ExpenseUpdate

router = APIRouter(prefix="/api/expenses", tags=["expenses"])


def _to_out(e: Expense) -> ExpenseOut:
    return ExpenseOut.model_validate(
        {
            "id": str(e.id),
            "name": e.name,
            "merchant": e.merchant,
            "amount": float(e.amount),
            "currency": e.currency,
            "spent_on": e.spent_on,
            "category": e.category,
            "necessity": e.necessity,
            "regularity": e.regularity,
            "goal_impact": e.goal_impact,
            "confidence": float(e.confidence) if e.confidence is not None else None,
            "reasoning": e.reasoning,
        }
    )


def _filtered(stmt, user_id, start, end, categories, necessities):
    stmt = stmt.where(Expense.user_id == user_id)
    if start:
        stmt = stmt.where(Expense.spent_on >= start)
    if end:
        stmt = stmt.where(Expense.spent_on <= end)
    if categories:
        stmt = stmt.where(Expense.category.in_(categories))
    if necessities:
        stmt = stmt.where(Expense.necessity.in_(necessities))
    return stmt


@router.get("", response_model=ExpensePage)
async def list_expenses(
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    categories: list[str] | None = Query(default=None),
    necessities: list[str] | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExpensePage:
    base = _filtered(select(Expense), user.id, start, end, categories, necessities)

    total = await db.scalar(
        _filtered(select(func.count(Expense.id)), user.id, start, end, categories, necessities)
    )
    rows = await db.execute(
        base.order_by(Expense.spent_on.desc(), Expense.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    items = [_to_out(e) for e in rows.scalars().all()]
    return ExpensePage(items=items, total=total or 0, has_more=offset + len(items) < (total or 0))


@router.patch("/{expense_id}", response_model=ExpenseOut)
async def update_expense(
    expense_id: uuid.UUID,
    payload: ExpenseUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ExpenseOut:
    res = await db.execute(
        select(Expense).where(Expense.id == expense_id, Expense.user_id == user.id)
    )
    expense = res.scalar_one_or_none()
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")

    data = payload.model_dump(exclude_unset=True)
    if "category" in data and data["category"] not in CATEGORY_VALUES:
        raise HTTPException(status_code=422, detail="Unknown category")

    for field, value in data.items():
        setattr(expense, field, value)
    # A user edit overrides the AI guess — mark it as fully confident.
    if data:
        expense.confidence = 1.0
    db.add(expense)
    await db.flush()
    return _to_out(expense)
