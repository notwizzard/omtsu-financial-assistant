import uuid
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Expense
from app.schemas.analytics import (
    AnalyticsSummary,
    CategoryBucket,
    NecessityBucket,
    Signal,
    TimePoint,
)

CATEGORY_LABELS = {
    "groceries": "Продукты",
    "eating_out": "Кафе и рестораны",
    "delivery": "Доставка еды",
    "transport": "Транспорт",
    "housing": "Жильё",
    "utilities_comms": "Связь и интернет",
    "health": "Здоровье",
    "beauty": "Красота и уход",
    "clothing": "Одежда",
    "electronics": "Техника",
    "entertainment": "Развлечения",
    "subscriptions": "Подписки",
    "education": "Образование",
    "travel": "Путешествия",
    "gifts": "Подарки",
    "kids": "Дети",
    "pets": "Питомцы",
    "finance": "Финансы и комиссии",
    "other": "Прочее",
}
NECESSITY_LABELS = {
    "essential": "Необходимые",
    "desirable": "Желательные",
    "emotional": "Эмоциональные",
    "impulsive": "Импульсивные",
}
REGULARITY_LABELS = {
    "one_time": "Разовые",
    "recurring": "Повторяющиеся",
    "subscription": "Подписки",
}
GOAL_LABELS = {
    "aligned": "Приближают к цели",
    "neutral": "Нейтральные",
    "harmful": "Отдаляют от цели",
}


async def _fetch(
    db: AsyncSession,
    user_id: uuid.UUID,
    start: date,
    end: date,
    categories: list[str] | None,
    necessities: list[str] | None,
) -> list[Expense]:
    stmt = select(Expense).where(
        Expense.user_id == user_id,
        Expense.spent_on >= start,
        Expense.spent_on <= end,
    )
    if categories:
        stmt = stmt.where(Expense.category.in_(categories))
    if necessities:
        stmt = stmt.where(Expense.necessity.in_(necessities))
    res = await db.execute(stmt)
    return list(res.scalars().all())


def _bucketize(items, key_fn, labels, total) -> list[CategoryBucket]:
    agg_amount: dict[str, float] = defaultdict(float)
    agg_count: dict[str, int] = defaultdict(int)
    for it in items:
        k = key_fn(it)
        agg_amount[k] += float(it.amount)
        agg_count[k] += 1
    buckets = [
        CategoryBucket(
            key=k,
            label=labels.get(k, k),
            amount=round(v, 2),
            count=agg_count[k],
            share=round(v / total, 4) if total else 0,
        )
        for k, v in agg_amount.items()
    ]
    buckets.sort(key=lambda b: b.amount, reverse=True)
    return buckets


def _build_signals(
    current: list[Expense],
    previous: list[Expense],
    cur_total: float,
    prev_total: float,
) -> list[Signal]:
    signals: list[Signal] = []

    # Overall trend
    if prev_total > 0:
        change = (cur_total - prev_total) / prev_total
        if change >= 0.15:
            signals.append(
                Signal(
                    level="warning",
                    title="Траты выросли",
                    detail=f"Расходы выше прошлого периода на {round(change * 100)}%.",
                    change_pct=round(change * 100, 1),
                )
            )
        elif change <= -0.15:
            signals.append(
                Signal(
                    level="positive",
                    title="Траты снизились",
                    detail=f"Расходы ниже прошлого периода на {round(-change * 100)}%.",
                    change_pct=round(change * 100, 1),
                )
            )

    # Per-category dynamics
    def by_cat(items):
        d = defaultdict(float)
        for it in items:
            d[it.category] += float(it.amount)
        return d

    cur_cat, prev_cat = by_cat(current), by_cat(previous)
    for cat, cur_v in cur_cat.items():
        prev_v = prev_cat.get(cat, 0.0)
        if prev_v >= 1000 and cur_v >= 1000:
            change = (cur_v - prev_v) / prev_v
            if change >= 0.4:
                signals.append(
                    Signal(
                        level="warning",
                        title=f"Рост: {CATEGORY_LABELS.get(cat, cat)}",
                        detail=f"Категория выросла на {round(change * 100)}% к прошлому периоду.",
                        category=cat,
                        change_pct=round(change * 100, 1),
                    )
                )
        elif prev_v == 0 and cur_v >= 3000:
            signals.append(
                Signal(
                    level="info",
                    title=f"Новая статья: {CATEGORY_LABELS.get(cat, cat)}",
                    detail="В прошлом периоде трат в этой категории не было.",
                    category=cat,
                )
            )

    # Impulse/emotional share
    bad = sum(float(e.amount) for e in current if e.necessity.value in ("emotional", "impulsive"))
    if cur_total > 0 and bad / cur_total >= 0.3:
        signals.append(
            Signal(
                level="warning",
                title="Много необязательных трат",
                detail=(
                    f"{round(bad / cur_total * 100)}% расходов — эмоциональные или "
                    "импульсивные покупки."
                ),
                change_pct=round(bad / cur_total * 100, 1),
            )
        )

    harmful = sum(float(e.amount) for e in current if e.goal_impact.value == "harmful")
    if cur_total > 0 and harmful / cur_total >= 0.25:
        signals.append(
            Signal(
                level="info",
                title="Траты против цели",
                detail=f"{round(harmful / cur_total * 100)}% расходов отдаляют от вашей цели.",
            )
        )

    return signals


async def build_summary(
    db: AsyncSession,
    user_id: uuid.UUID,
    start: date,
    end: date,
    categories: list[str] | None = None,
    necessities: list[str] | None = None,
) -> AnalyticsSummary:
    current = await _fetch(db, user_id, start, end, categories, necessities)

    span = (end - start).days + 1
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=span - 1)
    previous = await _fetch(db, user_id, prev_start, prev_end, categories, necessities)

    total = round(sum(float(e.amount) for e in current), 2)
    prev_total = round(sum(float(e.amount) for e in previous), 2)
    count = len(current)

    # Timeseries (one point per day, zero-filled)
    per_day: dict[date, float] = defaultdict(float)
    for e in current:
        per_day[e.spent_on] += float(e.amount)
    timeseries = [
        TimePoint(date=start + timedelta(days=i), amount=round(per_day.get(start + timedelta(days=i), 0.0), 2))
        for i in range(span)
    ]

    by_category = _bucketize(current, lambda e: e.category, CATEGORY_LABELS, total)
    by_regularity = _bucketize(current, lambda e: e.regularity.value, REGULARITY_LABELS, total)
    by_goal = _bucketize(current, lambda e: e.goal_impact.value, GOAL_LABELS, total)

    nec_buckets_raw = _bucketize(current, lambda e: e.necessity.value, NECESSITY_LABELS, total)
    by_necessity = [
        NecessityBucket(key=b.key, label=b.label, amount=b.amount, count=b.count, share=b.share)
        for b in nec_buckets_raw
    ]

    merchants = _bucketize(
        [e for e in current if e.merchant],
        lambda e: e.merchant,
        {},
        total,
    )[:8]

    change_pct = (
        round((total - prev_total) / prev_total * 100, 1) if prev_total > 0 else None
    )

    return AnalyticsSummary(
        period_start=start,
        period_end=end,
        total=total,
        count=count,
        avg_check=round(total / count, 2) if count else 0,
        prev_total=prev_total,
        total_change_pct=change_pct,
        by_category=by_category,
        by_necessity=by_necessity,
        by_regularity=by_regularity,
        by_goal_impact=by_goal,
        timeseries=timeseries,
        top_merchants=merchants,
        signals=_build_signals(current, previous, total, prev_total),
    )
