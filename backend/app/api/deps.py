from fastapi import Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.models import User


async def get_current_user(
    x_device_id: str | None = Header(default=None, alias="X-Device-Id"),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Device-based auth: the client generates a UUID on first launch, stores it in
    localStorage and sends it as X-Device-Id. We upsert a User for it."""
    if not x_device_id or len(x_device_id) < 8:
        raise HTTPException(status_code=401, detail="Missing or invalid X-Device-Id header")

    res = await db.execute(select(User).where(User.device_id == x_device_id))
    user = res.scalar_one_or_none()
    if user is None:
        user = User(device_id=x_device_id, profile={}, onboarded=False)
        db.add(user)
        await db.flush()
    return user
