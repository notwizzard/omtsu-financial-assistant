from typing import Literal

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    # Recent conversation history (client-held); the server trims it further.
    history: list[ChatMessage] = Field(default_factory=list)


class ChatMessageOut(BaseModel):
    role: str
    content: str
