import uuid
from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.enums import GoalImpact, Necessity, Regularity


class Expense(Base):
    """A single spend line item extracted by the AI from an uploaded file."""

    __tablename__ = "expenses"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    upload_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("uploads.id", ondelete="CASCADE"), index=True
    )

    # Core facts
    name: Mapped[str] = mapped_column(String(512))
    merchant: Mapped[str | None] = mapped_column(String(256), nullable=True)
    amount: Mapped[float] = mapped_column(Numeric(14, 2))
    currency: Mapped[str] = mapped_column(String(3), default="RUB")
    spent_on: Mapped[date] = mapped_column(Date, index=True)

    # Classification axes (filled by the AI)
    category: Mapped[str] = mapped_column(String(64), index=True)
    necessity: Mapped[Necessity] = mapped_column(
        Enum(Necessity, name="necessity"), index=True
    )
    regularity: Mapped[Regularity] = mapped_column(
        Enum(Regularity, name="regularity"), default=Regularity.one_time
    )
    goal_impact: Mapped[GoalImpact] = mapped_column(
        Enum(GoalImpact, name="goal_impact"), default=GoalImpact.neutral
    )

    confidence: Mapped[float | None] = mapped_column(Numeric(4, 3), nullable=True)
    reasoning: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    upload: Mapped["object"] = relationship("Upload", back_populates="expenses")
