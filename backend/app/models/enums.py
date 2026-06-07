import enum


class Necessity(str, enum.Enum):
    """How justified the spend is — the core 'reasonableness' axis."""

    essential = "essential"      # необходимая
    desirable = "desirable"      # желательная
    emotional = "emotional"      # эмоциональная
    impulsive = "impulsive"      # импульсивная


class Regularity(str, enum.Enum):
    one_time = "one_time"        # разовая
    recurring = "recurring"      # повторяющаяся
    subscription = "subscription"  # подписка


class GoalImpact(str, enum.Enum):
    aligned = "aligned"          # приближает к цели
    neutral = "neutral"          # нейтрально
    harmful = "harmful"          # отдаляет от цели


class UploadStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    done = "done"
    failed = "failed"


class OutboxStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    done = "done"
    failed = "failed"
