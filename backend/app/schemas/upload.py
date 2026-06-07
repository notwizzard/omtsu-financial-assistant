from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import UploadStatus
from app.schemas.expense import ExpenseOut


class UploadFileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    original_filename: str | None
    content_type: str | None
    size_bytes: int | None


class UploadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    comment: str | None
    spent_on: date | None
    date_from_document: bool
    status: UploadStatus
    error: str | None
    created_at: datetime
    processed_at: datetime | None
    files: list[UploadFileOut] = []


class UploadDetailOut(UploadOut):
    expenses: list[ExpenseOut] = []
