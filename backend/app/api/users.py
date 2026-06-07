from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.db import get_db
from app.models import User
from app.schemas.user import OnboardingUpdate, UserOut

router = APIRouter(prefix="/api/users", tags=["users"])


def _to_out(user: User) -> UserOut:
    return UserOut(id=str(user.id), onboarded=user.onboarded, profile=user.profile or {})


@router.get("/me", response_model=UserOut)
async def get_me(user: User = Depends(get_current_user)) -> UserOut:
    return _to_out(user)


@router.put("/me/onboarding", response_model=UserOut)
async def update_onboarding(
    payload: OnboardingUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserOut:
    user.profile = payload.profile.model_dump()
    user.onboarded = True
    db.add(user)
    await db.flush()
    return _to_out(user)
