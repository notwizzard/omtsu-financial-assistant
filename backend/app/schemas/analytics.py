from datetime import date

from pydantic import BaseModel


class CategoryBucket(BaseModel):
    key: str
    label: str
    amount: float
    count: int
    share: float  # 0..1 of total


class NecessityBucket(BaseModel):
    key: str
    label: str
    amount: float
    count: int
    share: float


class TimePoint(BaseModel):
    date: date
    amount: float


class Signal(BaseModel):
    """A noteworthy change worth surfacing to the user."""

    level: str          # "info" | "warning" | "positive"
    title: str
    detail: str
    category: str | None = None
    change_pct: float | None = None


class AnalyticsRange(BaseModel):
    """Min/max spend date the user has any data for — lets the UI offer a period
    that actually contains data (e.g. when receipts carry old dates)."""

    min: date | None
    max: date | None
    count: int


class AnalyticsSummary(BaseModel):
    period_start: date
    period_end: date
    total: float
    count: int
    avg_check: float
    # Comparison vs the immediately preceding period of equal length
    prev_total: float
    total_change_pct: float | None

    by_category: list[CategoryBucket]
    by_necessity: list[NecessityBucket]
    by_regularity: list[CategoryBucket]
    by_goal_impact: list[CategoryBucket]
    timeseries: list[TimePoint]
    top_merchants: list[CategoryBucket]
    signals: list[Signal]
