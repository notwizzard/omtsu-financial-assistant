import uuid
from datetime import date as date_type

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile as FastAPIUploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models import Upload, UploadFile, User
from app.schemas.upload import UploadDetailOut, UploadOut
from app.services import s3
from app.services.outbox import EVENT_ANALYZE_UPLOAD, enqueue

router = APIRouter(prefix="/api/uploads", tags=["uploads"])

MAX_FILES = 10
MAX_SIZE = 15 * 1024 * 1024  # 15 MB per file


def _to_out(u: Upload) -> UploadOut:
    return UploadOut.model_validate(
        {
            "id": str(u.id),
            "comment": u.comment,
            "spent_on": u.spent_on,
            "date_from_document": u.date_from_document,
            "status": u.status,
            "error": u.error,
            "created_at": u.created_at,
            "processed_at": u.processed_at,
            "files": [
                {
                    "id": str(f.id),
                    "original_filename": f.original_filename,
                    "content_type": f.content_type,
                    "size_bytes": f.size_bytes,
                }
                for f in u.files
            ],
        }
    )


@router.post("", response_model=UploadOut, status_code=201)
async def create_upload(
    files: list[FastAPIUploadFile] = File(...),
    comment: str | None = Form(default=None),
    spent_on: date_type | None = Form(default=None),
    date_from_document: bool = Form(default=False),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UploadOut:
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")
    if len(files) > MAX_FILES:
        raise HTTPException(status_code=400, detail=f"Too many files (max {MAX_FILES})")
    if not date_from_document and spent_on is None:
        raise HTTPException(
            status_code=400,
            detail="Either provide spent_on or set date_from_document=true",
        )

    upload = Upload(
        user_id=user.id,
        comment=comment,
        spent_on=None if date_from_document else spent_on,
        date_from_document=date_from_document,
    )
    db.add(upload)
    await db.flush()  # get upload.id

    for f in files:
        data = await f.read()
        if len(data) > MAX_SIZE:
            raise HTTPException(
                status_code=400, detail=f"File {f.filename} exceeds 15 MB limit"
            )
        key = s3.build_key(user.id, upload.id, f.filename or "file")
        s3.put_object(key, data, f.content_type)
        db.add(
            UploadFile(
                upload_id=upload.id,
                s3_key=key,
                original_filename=f.filename,
                content_type=f.content_type,
                size_bytes=len(data),
            )
        )

    # Transactional outbox: enqueued in the SAME tx as the upload.
    await enqueue(
        db,
        event_type=EVENT_ANALYZE_UPLOAD,
        aggregate_type="upload",
        aggregate_id=upload.id,
    )

    await db.flush()
    await db.refresh(upload)
    return _to_out(upload)


@router.get("", response_model=list[UploadOut])
async def list_uploads(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UploadOut]:
    res = await db.execute(
        select(Upload).where(Upload.user_id == user.id).order_by(Upload.created_at.desc())
    )
    return [_to_out(u) for u in res.scalars().all()]


@router.get("/{upload_id}", response_model=UploadDetailOut)
async def get_upload(
    upload_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UploadDetailOut:
    res = await db.execute(
        select(Upload).where(Upload.id == upload_id, Upload.user_id == user.id)
    )
    upload = res.scalar_one_or_none()
    if upload is None:
        raise HTTPException(status_code=404, detail="Upload not found")

    base = _to_out(upload).model_dump()
    from app.models import Expense  # local import to avoid cycle at module load

    exp_res = await db.execute(
        select(Expense).where(Expense.upload_id == upload.id).order_by(Expense.spent_on)
    )
    base["expenses"] = [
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
        for e in exp_res.scalars().all()
    ]
    return UploadDetailOut.model_validate(base)
