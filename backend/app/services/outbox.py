import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import OutboxEvent

EVENT_ANALYZE_UPLOAD = "upload.analyze"


async def enqueue(
    db: AsyncSession,
    *,
    event_type: str,
    aggregate_type: str,
    aggregate_id: uuid.UUID,
    payload: dict | None = None,
) -> OutboxEvent:
    event = OutboxEvent(
        event_type=event_type,
        aggregate_type=aggregate_type,
        aggregate_id=aggregate_id,
        payload=payload or {},
    )
    db.add(event)
    return event
