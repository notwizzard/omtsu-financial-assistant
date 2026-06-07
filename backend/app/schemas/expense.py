from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import GoalImpact, Necessity, Regularity

# Fixed set of categories the AI must choose from (keeps analytics stable).
CATEGORY_VALUES = [
    "groceries",        # продукты
    "eating_out",       # кафе и рестораны
    "delivery",         # доставка еды
    "transport",        # транспорт и такси
    "housing",          # жильё и коммуналка
    "utilities_comms",  # связь и интернет
    "health",           # здоровье и аптека
    "beauty",           # красота и уход
    "clothing",         # одежда и обувь
    "electronics",      # техника и гаджеты
    "entertainment",    # развлечения и досуг
    "subscriptions",    # подписки и сервисы
    "education",        # образование
    "travel",           # путешествия
    "gifts",            # подарки и помощь
    "kids",             # дети
    "pets",             # питомцы
    "finance",          # комиссии, проценты, переводы
    "other",            # прочее
]


class AIExpenseItem(BaseModel):
    """Strict structure the AI must return per spend line. One uploaded file may
    yield many of these (a receipt with multiple items, or a bank statement)."""

    name: str = Field(..., description="Краткое наименование траты")
    merchant: str | None = Field(None, description="Продавец/мерчант, если есть")
    amount: float = Field(..., gt=0, description="Сумма траты в рублях, положительное число")
    currency: str = Field("RUB", description="Код валюты, всегда RUB для этого приложения")
    spent_on: date = Field(
        ..., description="Дата траты в формате YYYY-MM-DD. ОБЯЗАТЕЛЬНА для каждого элемента."
    )
    category: str = Field(..., description=f"Одна из категорий: {', '.join(CATEGORY_VALUES)}")
    necessity: Necessity = Field(..., description="Резонность траты")
    regularity: Regularity = Field(Regularity.one_time, description="Регулярность")
    goal_impact: GoalImpact = Field(GoalImpact.neutral, description="Влияние на финансовую цель")
    confidence: float = Field(0.5, ge=0, le=1, description="Уверенность модели 0..1")
    reasoning: str | None = Field(None, description="Кратко: почему такая классификация")


class AIExpenseList(BaseModel):
    """Top-level object the model returns (json_schema response format)."""

    expenses: list[AIExpenseItem]


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    merchant: str | None
    amount: float
    currency: str
    spent_on: date
    category: str
    necessity: Necessity
    regularity: Regularity
    goal_impact: GoalImpact
    confidence: float | None
    reasoning: str | None


class ExpenseUpdate(BaseModel):
    """Manual edit of a recognised expense. All fields optional — only sent ones change."""

    name: str | None = Field(None, min_length=1, max_length=512)
    merchant: str | None = Field(None, max_length=256)
    amount: float | None = Field(None, gt=0)
    spent_on: date | None = None
    category: str | None = None
    necessity: Necessity | None = None
    regularity: Regularity | None = None
    goal_impact: GoalImpact | None = None


class ExpensePage(BaseModel):
    items: list[ExpenseOut]
    total: int
    has_more: bool
