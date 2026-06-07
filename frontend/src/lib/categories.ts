// Mirrors backend app/schemas/expense.py CATEGORY_VALUES and analytics labels.

export interface CategoryMeta {
  key: string;
  label: string;
  color: string; // Mantine color name
  emoji: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { key: "groceries", label: "Продукты", color: "green", emoji: "🛒" },
  { key: "eating_out", label: "Кафе и рестораны", color: "orange", emoji: "🍽️" },
  { key: "delivery", label: "Доставка еды", color: "red", emoji: "🛵" },
  { key: "transport", label: "Транспорт", color: "blue", emoji: "🚕" },
  { key: "housing", label: "Жильё", color: "indigo", emoji: "🏠" },
  { key: "utilities_comms", label: "Связь и интернет", color: "cyan", emoji: "📶" },
  { key: "health", label: "Здоровье", color: "pink", emoji: "💊" },
  { key: "beauty", label: "Красота и уход", color: "grape", emoji: "💅" },
  { key: "clothing", label: "Одежда", color: "violet", emoji: "👕" },
  { key: "electronics", label: "Техника", color: "gray", emoji: "💻" },
  { key: "entertainment", label: "Развлечения", color: "yellow", emoji: "🎬" },
  { key: "subscriptions", label: "Подписки", color: "teal", emoji: "🔁" },
  { key: "education", label: "Образование", color: "lime", emoji: "📚" },
  { key: "travel", label: "Путешествия", color: "blue", emoji: "✈️" },
  { key: "gifts", label: "Подарки", color: "red", emoji: "🎁" },
  { key: "kids", label: "Дети", color: "pink", emoji: "🧸" },
  { key: "pets", label: "Питомцы", color: "orange", emoji: "🐾" },
  { key: "finance", label: "Финансы и комиссии", color: "dark", emoji: "🏦" },
  { key: "other", label: "Прочее", color: "gray", emoji: "•" },
];

const byKey = new Map(CATEGORIES.map((c) => [c.key, c]));

export function category(key: string): CategoryMeta {
  return byKey.get(key) ?? { key, label: key, color: "gray", emoji: "•" };
}

export const NECESSITY: Record<string, { label: string; color: string; emoji: string }> = {
  essential: { label: "Необходимая", color: "teal", emoji: "✅" },
  desirable: { label: "Желательная", color: "blue", emoji: "🙂" },
  emotional: { label: "Эмоциональная", color: "orange", emoji: "💛" },
  impulsive: { label: "Импульсивная", color: "red", emoji: "⚡" },
};

export const REGULARITY: Record<string, { label: string; emoji: string }> = {
  one_time: { label: "Разовая", emoji: "1️⃣" },
  recurring: { label: "Повторяющаяся", emoji: "🔂" },
  subscription: { label: "Подписка", emoji: "🔁" },
};

export const GOAL_IMPACT: Record<string, { label: string; color: string }> = {
  aligned: { label: "Приближает к цели", color: "teal" },
  neutral: { label: "Нейтрально", color: "gray" },
  harmful: { label: "Отдаляет от цели", color: "red" },
};

// Chart palette (hex) keyed by category for stable colors in charts.
export const CHART_COLORS: Record<string, string> = {
  groceries: "#40c057",
  eating_out: "#fd7e14",
  delivery: "#fa5252",
  transport: "#228be6",
  housing: "#4263eb",
  utilities_comms: "#15aabf",
  health: "#e64980",
  beauty: "#be4bdb",
  clothing: "#7048e8",
  electronics: "#868e96",
  entertainment: "#fab005",
  subscriptions: "#12b886",
  education: "#82c91e",
  travel: "#1c7ed6",
  gifts: "#f03e3e",
  kids: "#f06595",
  pets: "#ff922b",
  finance: "#495057",
  other: "#adb5bd",
};
