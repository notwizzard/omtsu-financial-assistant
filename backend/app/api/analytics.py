from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models import Expense, User
from app.schemas.analytics import AnalyticsRange, AnalyticsSummary
from app.schemas.expense import ExpenseOut
from app.services import analytics

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/range", response_model=AnalyticsRange)
async def data_range(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AnalyticsRange:
    res = await db.execute(
        select(
            func.min(Expense.spent_on),
            func.max(Expense.spent_on),
            func.count(Expense.id),
        ).where(Expense.user_id == user.id)
    )
    mn, mx, cnt = res.one()
    return AnalyticsRange(min=mn, max=mx, count=cnt or 0)


@router.get("/summary", response_model=AnalyticsSummary)
async def summary(
    start: date = Query(...),
    end: date = Query(...),
    categories: list[str] | None = Query(default=None),
    necessities: list[str] | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AnalyticsSummary:
    return await analytics.build_summary(
        db, user.id, start, end, categories or None, necessities or None
    )


@router.get("/expenses", response_model=list[ExpenseOut])
async def list_expenses(
    start: date = Query(...),
    end: date = Query(...),
    categories: list[str] | None = Query(default=None),
    necessities: list[str] | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[ExpenseOut]:
    stmt = select(Expense).where(
        Expense.user_id == user.id,
        Expense.spent_on >= start,
        Expense.spent_on <= end,
    )
    if categories:
        stmt = stmt.where(Expense.category.in_(categories))
    if necessities:
        stmt = stmt.where(Expense.necessity.in_(necessities))
    stmt = stmt.order_by(Expense.spent_on.desc(), Expense.created_at.desc())

    res = await db.execute(stmt)
    return [
        ExpenseOut.model_validate(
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
        for e in res.scalars().all()
    ]
