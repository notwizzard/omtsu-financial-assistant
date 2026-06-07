import logging

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.db import get_db
from app.models import User
from app.schemas.chat import ChatMessageOut, ChatRequest
from app.services import chat as chat_service

router = APIRouter(prefix="/api/chat", tags=["chat"])
log = logging.getLogger("chat")


@router.get("/status")
async def chat_status() -> dict:
    return {"available": bool(settings.openai_api_key)}


@router.post("/message", response_model=ChatMessageOut)
async def send_message(
    payload: ChatRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ChatMessageOut:
    if not settings.openai_api_key:
        raise HTTPException(status_code=503, detail="Ассистент временно недоступен")
    try:
        history = [m.model_dump() for m in payload.history]
        reply = await chat_service.answer(db, user, payload.message, history)
    except Exception as exc:  # noqa: BLE001
        log.exception("chat failed")
        raise HTTPException(status_code=502, detail="Не удалось получить ответ ассистента") from exc
    return ChatMessageOut(role="assistant", content=reply)
