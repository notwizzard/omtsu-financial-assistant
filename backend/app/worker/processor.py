"""Outbox processor. Polls outbox_events, and for 'upload.analyze' jobs:
download files from S3 → call OpenAI → persist Expense rows. Runs as an asyncio
task started in the FastAPI lifespan, so no extra process is needed for the MVP."""

import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import AsyncSessionLocal
from app.models import Expense, OutboxEvent, Upload, UploadFile
from app.models.enums import OutboxStatus, UploadStatus
from app.services import s3
from app.services.openai_analyzer import analyze_files
from app.services.outbox import EVENT_ANALYZE_UPLOAD

log = logging.getLogger("outbox")

_stop = asyncio.Event()


async def _claim_next(db: AsyncSession) -> OutboxEvent | None:
    """Atomically claim one pending event (SKIP LOCKED keeps workers from colliding)."""
    now = datetime.now(timezone.utc)
    stmt = (
        select(OutboxEvent)
        .where(
            OutboxEvent.status == OutboxStatus.pending,
            OutboxEvent.available_at <= now,
        )
        .order_by(OutboxEvent.available_at)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    res = await db.execute(stmt)
    event = res.scalar_one_or_none()
    if event is None:
        return None
    event.status = OutboxStatus.processing
    event.attempts += 1
    await db.flush()
    return event


async def _handle_analyze_upload(db: AsyncSession, upload_id) -> None:
    res = await db.execute(select(Upload).where(Upload.id == upload_id))
    upload = res.scalar_one_or_none()
    if upload is None:
        log.warning("upload %s not found, skipping", upload_id)
        return

    upload.status = UploadStatus.processing
    await db.flush()

    files_res = await db.execute(
        select(UploadFile).where(UploadFile.upload_id == upload_id)
    )
    upload_files = list(files_res.scalars().all())

    # Pull bytes from S3 (blocking boto3 → run in a thread)
    payload_files = []
    for uf in upload_files:
        data = await asyncio.to_thread(s3.get_object_bytes, uf.s3_key)
        payload_files.append(
            {
                "filename": uf.original_filename,
                "content_type": uf.content_type,
                "data": data,
            }
        )

    from app.models import User

    u_res = await db.execute(select(User).where(User.id == upload.user_id))
    user = u_res.scalar_one()

    # OpenAI call (blocking SDK → thread)
    result = await asyncio.to_thread(
        analyze_files,
        profile=user.profile or {},
        comment=upload.comment,
        spent_on=upload.spent_on,
        date_from_document=upload.date_from_document,
        files=payload_files,
    )

    for item in result.expenses:
        db.add(
            Expense(
                user_id=upload.user_id,
                upload_id=upload.id,
                name=item.name,
                merchant=item.merchant,
                amount=item.amount,
                currency="RUB",
                spent_on=item.spent_on,
                category=item.category,
                necessity=item.necessity,
                regularity=item.regularity,
                goal_impact=item.goal_impact,
                confidence=item.confidence,
                reasoning=item.reasoning,
            )
        )

    upload.status = UploadStatus.done
    upload.processed_at = datetime.now(timezone.utc)
    upload.error = None
    await db.flush()
    log.info("upload %s analyzed: %d expenses", upload_id, len(result.expenses))


async def _process_one() -> bool:
    """Returns True if an event was processed (so the loop can poll again quickly)."""
    async with AsyncSessionLocal() as db:
        try:
            event = await _claim_next(db)
            if event is None:
                await db.commit()
                return False
        except Exception:
            await db.rollback()
            return False

        event_id = event.id
        try:
            if event.event_type == EVENT_ANALYZE_UPLOAD:
                await _handle_analyze_upload(db, event.aggregate_id)
            else:
                log.warning("unknown event_type %s", event.event_type)

            event.status = OutboxStatus.done
            event.processed_at = datetime.now(timezone.utc)
            event.last_error = None
            await db.commit()
            return True
        except Exception as exc:  # noqa: BLE001
            await db.rollback()
            log.exception("event %s failed", event_id)
            await _mark_failure(event_id, str(exc))
            return True


async def _mark_failure(event_id, error: str) -> None:
    """Separate session so the failure record survives the rolled-back work tx."""
    async with AsyncSessionLocal() as db:
        res = await db.execute(select(OutboxEvent).where(OutboxEvent.id == event_id))
        event = res.scalar_one_or_none()
        if event is None:
            return
        if event.attempts >= settings.outbox_max_attempts:
            event.status = OutboxStatus.failed
            event.last_error = error
            # Mark the related upload as failed too.
            await db.execute(
                update(Upload)
                .where(Upload.id == event.aggregate_id)
                .values(status=UploadStatus.failed, error=error[:1000])
            )
        else:
            # Exponential-ish backoff before retry.
            delay = min(60, 2 ** event.attempts)
            event.status = OutboxStatus.pending
            event.available_at = datetime.now(timezone.utc) + timedelta(seconds=delay)
            event.last_error = error
        await db.commit()


async def run_worker() -> None:
    log.info("outbox worker started (interval=%ss)", settings.outbox_poll_interval)
    while not _stop.is_set():
        try:
            processed = await _process_one()
        except Exception:  # noqa: BLE001
            log.exception("worker loop error")
            processed = False
        if not processed:
            try:
                await asyncio.wait_for(_stop.wait(), timeout=settings.outbox_poll_interval)
            except asyncio.TimeoutError:
                pass


def stop_worker() -> None:
    _stop.set()
