"""Calls the OpenAI API to turn uploaded files into a strict list of expenses.

The model is forced to return JSON matching AIExpenseList (Structured Outputs),
so downstream code never parses free text."""

from datetime import date

from openai import OpenAI

from app.core.config import settings
from app.schemas.expense import CATEGORY_VALUES, AIExpenseList
from app.services import file_extract

_CATEGORY_HINT = ", ".join(CATEGORY_VALUES)

SYSTEM_PROMPT = f"""\
Ты — внимательный финансовый аналитик в приложении учёта личных трат.
Тебе передают изображения чеков/скриншотов и/или текстовые выгрузки (CSV, Excel,
PDF из банковских приложений). Твоя задача — извлечь КАЖДУЮ отдельную трату и
классифицировать её.

Правила извлечения:
- В одном файле может быть МНОГО трат (позиции чека, строки выписки) и они могут
  относиться к РАЗНЫМ датам. Верни отдельный объект на каждую трату.
- Игнорируй пополнения, переводы себе, кэшбэк и возвраты — только расходы.
- Суммы — положительные числа в рублях (RUB). Объединяй копейки в дробную часть.
- Поле spent_on (дата траты, формат YYYY-MM-DD) ОБЯЗАТЕЛЬНО для каждого элемента.

Категория (category) — строго одно из: {_CATEGORY_HINT}.

Резонность (necessity) — насколько трата оправдана для этого пользователя:
- essential — необходимая (еда домой, проезд, лекарства, жильё);
- desirable — желательная, но можно было обойтись;
- emotional — эмоциональная (порадовать себя, заедание стресса);
- impulsive — импульсивная, спонтанная, под влиянием момента.

Регулярность (regularity): one_time — разовая; recurring — повторяющаяся
(регулярные покупки); subscription — подписка/абонемент.

Влияние на цель (goal_impact) с учётом цели пользователя:
- aligned — помогает достичь цели / в рамках бюджета;
- neutral — нейтрально;
- harmful — мешает цели / выходит за разумные рамки.

В reasoning кратко (1 предложение, по-русски) поясни классификацию necessity/goal_impact.
confidence — твоя уверенность 0..1.
Если данных не хватает — оцени разумно по контексту, не выдумывай несуществующие траты."""


def _profile_block(profile: dict) -> str:
    if not profile:
        return "Контекст пользователя не задан — используй усреднённые предположения."
    goal_map = {
        "save_cushion": "копит подушку безопасности",
        "pay_off_debt": "закрывает долги/кредиты",
        "big_purchase": "копит на крупную покупку",
        "invest": "инвестирует / наращивает капитал",
        "just_track": "просто следит за тратами",
    }
    income_map = {
        "<50k": "до 50 тыс ₽/мес",
        "50-100k": "50–100 тыс ₽/мес",
        "100-200k": "100–200 тыс ₽/мес",
        "200-400k": "200–400 тыс ₽/мес",
        ">400k": "более 400 тыс ₽/мес",
        "skip": "не указан",
    }
    household_map = {
        "single": "живёт один",
        "couple": "живёт в паре",
        "family_kids": "семья с детьми",
        "skip": "не указано",
    }
    intensity_map = {
        "relaxed": "расслабленный режим экономии",
        "balanced": "сбалансированный режим экономии",
        "strict": "строгий режим экономии",
    }
    lines = [
        "Контекст пользователя (учитывай при оценке necessity и goal_impact):",
        f"- доход: {income_map.get(profile.get('income_band', 'skip'))}",
        f"- цель: {goal_map.get(profile.get('primary_goal', 'just_track'))}",
        f"- режим: {intensity_map.get(profile.get('saving_intensity', 'balanced'))}",
        f"- состав: {household_map.get(profile.get('household', 'skip'))}",
    ]
    if profile.get("weak_spots"):
        lines.append(f"- слабые места в тратах: {profile['weak_spots']}")
    if profile.get("notes"):
        lines.append(f"- дополнительно: {profile['notes']}")
    return "\n".join(lines)


def _date_instructions(spent_on: date | None, date_from_document: bool, today: date) -> str:
    fallback = (
        f"Если в документе НЕТ явной, читаемой даты конкретной позиции — поставь "
        f"сегодняшнюю дату {today.isoformat()}. Никогда не выдумывай дату и не "
        f"подставляй прошлые годы наугад."
    )
    if date_from_document:
        return (
            "Дату каждой траты определи ИЗ САМОГО документа (чек/выписка). "
            "Бери только явно указанную дату операции. " + fallback
        )
    if spent_on:
        return (
            f"Пользователь указал дату траты: {spent_on.isoformat()}. "
            "Используй её как spent_on для всех позиций, кроме тех, где в документе "
            "явно видна другая дата операции."
        )
    return fallback


def analyze_files(
    *,
    profile: dict,
    comment: str | None,
    spent_on: date | None,
    date_from_document: bool,
    files: list[dict],
) -> AIExpenseList:
    """files: list of {filename, content_type, data: bytes}. Returns parsed expenses."""
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY is not configured")

    client = OpenAI(api_key=settings.openai_api_key)

    user_parts: list[dict] = []
    intro = [
        _profile_block(profile),
        "",
        _date_instructions(spent_on, date_from_document, date.today()),
    ]
    if comment:
        intro.append(f"\nКомментарий пользователя к загрузке: {comment}")
    intro.append("\nИзвлеки и классифицируй все траты из приложенных материалов ниже.")
    user_parts.append({"type": "text", "text": "\n".join(intro)})

    for f in files:
        fname = f.get("filename")
        ctype = f.get("content_type")
        data = f["data"]
        if file_extract.is_image(fname, ctype):
            user_parts.append(
                {
                    "type": "image_url",
                    "image_url": {"url": file_extract.image_data_url(data, ctype)},
                }
            )
        else:
            text = file_extract.extract_text(fname, ctype, data)
            user_parts.append(
                {"type": "text", "text": f"\n=== Файл: {fname} ===\n{text}"}
            )

    completion = client.beta.chat.completions.parse(
        model=settings.openai_model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_parts},
        ],
        response_format=AIExpenseList,
        temperature=0.2,
    )
    parsed = completion.choices[0].message.parsed
    if parsed is None:
        raise RuntimeError("OpenAI returned no parsed content")
    # Normalise: force RUB, drop zero/negative just in case the model slipped.
    parsed.expenses = [e for e in parsed.expenses if e.amount and e.amount > 0]
    for e in parsed.expenses:
        e.currency = "RUB"
    return parsed
