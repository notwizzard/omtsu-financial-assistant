"""Conversational financial assistant. Each turn is sent to OpenAI with a
financial-expert system prompt plus fresh context: the user's onboarding profile
and a compact summary of their recent spending analytics."""

from datetime import date, timedelta

from openai import OpenAI
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import User
from app.services import analytics

SYSTEM_PROMPT = """\
Ты — личный финансовый эксперт и ассистент в приложении «ФинАссистент».
Общайся как живой, доброжелательный консультант: по-русски, кратко и по делу,
без занудства и воды. Помогай пользователю понимать свои траты, находить, где он
переплачивает, и двигаться к финансовым целям.

Правила:
- Опирайся на данные пользователя ниже (профиль и сводка трат). Не выдумывай
  цифры, которых там нет. Если данных не хватает — честно скажи и предложи, что
  загрузить.
- Давай конкретные, выполнимые советы; где уместно — приводи суммы из сводки.
- Не давай гарантий доходности и не выдавай советы за индивидуальную
  инвестиционную рекомендацию.
- Форматируй ответ коротко: 1–4 абзаца или маркированный список."""

GOAL_LABELS = {
    "save_cushion": "копит подушку безопасности",
    "pay_off_debt": "закрывает долги/кредиты",
    "big_purchase": "копит на крупную покупку",
    "invest": "инвестирует / наращивает капитал",
    "just_track": "просто следит за тратами",
}
INCOME_LABELS = {
    "<50k": "до 50 тыс ₽/мес",
    "50-100k": "50–100 тыс ₽/мес",
    "100-200k": "100–200 тыс ₽/мес",
    "200-400k": "200–400 тыс ₽/мес",
    ">400k": "более 400 тыс ₽/мес",
    "skip": "не указан",
}
INTENSITY_LABELS = {
    "relaxed": "расслабленный",
    "balanced": "сбалансированный",
    "strict": "строгий",
}
HISTORY_LIMIT = 12


def _profile_text(profile: dict) -> str:
    if not profile:
        return "Профиль пользователя: не заполнен."
    lines = [
        "Профиль пользователя:",
        f"- доход: {INCOME_LABELS.get(profile.get('income_band', 'skip'), 'не указан')}",
        f"- цель: {GOAL_LABELS.get(profile.get('primary_goal', 'just_track'))}",
        f"- режим экономии: {INTENSITY_LABELS.get(profile.get('saving_intensity', 'balanced'))}",
    ]
    if profile.get("weak_spots"):
        lines.append(f"- слабые места: {profile['weak_spots']}")
    if profile.get("notes"):
        lines.append(f"- заметки: {profile['notes']}")
    return "\n".join(lines)


def _summary_text(summary) -> str:
    if summary.count == 0:
        return "Сводка трат: пока нет данных о тратах за последние 90 дней."
    cats = ", ".join(
        f"{b.label} {round(b.amount)}₽ ({round(b.share * 100)}%)"
        for b in summary.by_category[:6]
    )
    nec = ", ".join(f"{b.label} {round(b.share * 100)}%" for b in summary.by_necessity)
    parts = [
        f"Сводка трат за последние 90 дней (с {summary.period_start} по {summary.period_end}):",
        f"- всего потрачено: {round(summary.total)}₽ за {summary.count} операций, "
        f"средний чек {round(summary.avg_check)}₽",
        f"- по категориям: {cats}",
        f"- резонность: {nec}",
    ]
    if summary.total_change_pct is not None:
        parts.append(f"- изменение к прошлому периоду: {summary.total_change_pct:+.0f}%")
    if summary.signals:
        sig = "; ".join(f"{s.title} — {s.detail}" for s in summary.signals[:4])
        parts.append(f"- важные сигналы: {sig}")
    if summary.top_merchants:
        merch = ", ".join(f"{m.label} {round(m.amount)}₽" for m in summary.top_merchants[:5])
        parts.append(f"- крупнейшие получатели: {merch}")
    return "\n".join(parts)


async def build_context(db: AsyncSession, user: User) -> str:
    end = date.today()
    start = end - timedelta(days=90)
    summary = await analytics.build_summary(db, user.id, start, end)
    return f"{_profile_text(user.profile or {})}\n\n{_summary_text(summary)}"


def _call_openai(system: str, history: list[dict], message: str) -> str:
    client = OpenAI(api_key=settings.openai_api_key)
    messages = [{"role": "system", "content": system}]
    for m in history[-HISTORY_LIMIT:]:
        role = m.get("role")
        content = (m.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": message})

    completion = client.chat.completions.create(
        model=settings.openai_model_text,
        messages=messages,
        temperature=0.5,
        max_tokens=600,
    )
    return completion.choices[0].message.content or ""


async def answer(db: AsyncSession, user: User, message: str, history: list[dict]) -> str:
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY is not configured")
    import asyncio

    context = await build_context(db, user)
    system = f"{SYSTEM_PROMPT}\n\n=== ДАННЫЕ ПОЛЬЗОВАТЕЛЯ ===\n{context}"
    return await asyncio.to_thread(_call_openai, system, history, message)
