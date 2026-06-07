from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OnboardingProfile(BaseModel):
    """Minimal user context collected in onboarding and passed into the AI prompt
    so spend classification (especially necessity / goal impact) is personalised."""

    # Rough monthly income band — keeps it light, no exact figures required.
    income_band: Literal["<50k", "50-100k", "100-200k", "200-400k", ">400k", "skip"] = "skip"
    # Main financial goal the user is working toward.
    primary_goal: Literal[
        "save_cushion",      # накопить подушку безопасности
        "pay_off_debt",      # закрыть долги/кредиты
        "big_purchase",      # крупная покупка (авто, жильё, техника)
        "invest",            # инвестировать / нарастить капитал
        "just_track",        # просто следить за тратами
    ] = "just_track"
    # How aggressively they want to cut discretionary spend.
    saving_intensity: Literal["relaxed", "balanced", "strict"] = "balanced"
    household: Literal["single", "couple", "family_kids", "skip"] = "skip"
    # Free-text categories the user considers "weak spots" (e.g. "доставка еды, такси").
    weak_spots: str = Field(default="", max_length=500)
    # Free-text anything else they want the assistant to know.
    notes: str = Field(default="", max_length=1000)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    onboarded: bool
    profile: dict


class OnboardingUpdate(BaseModel):
    profile: OnboardingProfile
