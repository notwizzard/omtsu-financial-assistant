# ФинАссистент — AI финансовый ассистент (PWA)

Мобильный финансовый ассистент: загружаете чек / скриншот / выписку → ИИ
извлекает траты, классифицирует их и показывает аналитику. Устанавливается на
телефон как PWA («Добавить на главный экран»).

Монорепозиторий:

```
.
├── backend/    # FastAPI + SQLAlchemy(async) + Alembic + PostgreSQL
├── frontend/   # React + Vite + Mantine (PWA)
├── deploy/     # Ansible playbooks: прод-деплой за Caddy (авто-TLS)
└── docker-compose.yml   # локальный запуск
```

## Возможности

- **3 экрана:**
  1. **Добавить** — одна кнопка-дропзона: фото/файлы (можно несколько),
     необязательный комментарий, дата траты или галочка «дата из документа».
  2. **Аналитика** — удобные пресеты периода + произвольный диапазон, фильтр по
     категориям, графики (динамика, структура, резонность, влияние на цель),
     «сигналы» (рост категории, много импульсивных трат и т.п.) и список
     **операций** с дозагрузкой по кнопке. Любую трату можно отредактировать в
     один тап (категория / сумма / дата / резонность / …).
  3. **Ассистент** — чат с финансовым экспертом на базе OpenAI: каждое сообщение
     уходит в модель с историей диалога, профилем пользователя и сводкой его
     трат, поэтому ответы опираются на реальные данные.
- **Онбординг**: рассказывает, что можно загружать, и собирает контекст о
  пользователе (доход, цель, режим экономии) — он передаётся в промпт ИИ.
- **Device-based авторизация** без логина: клиент хранит `X-Device-Id` в
  localStorage.
- **Pipeline обработки:** загрузка → файл в **S3** → запись в **outbox** →
  фоновый процессор → **OpenAI** (vision + structured outputs) → строгий список
  трат в БД.

## Как работает анализ трат

1. `POST /api/uploads` сохраняет файлы в S3 и в одной транзакции пишет событие в
   `outbox_events` (транзакционный outbox).
2. Воркер (`app/worker/processor.py`, стартует в lifespan FastAPI) забирает
   событие `SELECT ... FOR UPDATE SKIP LOCKED`, скачивает файлы из S3 и зовёт
   OpenAI.
3. Модель `gpt-4o` вызывается через **Structured Outputs** (`response_format` =
   pydantic-схема `AIExpenseList`) — ответ гарантированно валидный JSON-список.
4. Каждая трата содержит: `name, merchant, amount, currency, spent_on, category,
   necessity, regularity, goal_impact, confidence, reasoning`. Поле `spent_on`
   обязательно для **каждой** позиции — файл может содержать траты за разные дни.

Классификация (4 оси):

| Ось | Значения |
|-----|----------|
| Резонность (`necessity`) | essential / desirable / emotional / impulsive |
| Категория (`category`) | groceries, eating_out, transport, … (19 шт.) |
| Регулярность (`regularity`) | one_time / recurring / subscription |
| Влияние на цель (`goal_impact`) | aligned / neutral / harmful |

## Быстрый старт (Docker)

Поднимает Postgres, бэкенд и фронтенд. S3 и ключ OpenAI берутся из корневого
`.env` (см. `.env.example`):

```bash
cp .env.example .env          # впишите OPENAI_API_KEY и S3_* (Timeweb/AWS/MinIO)
docker compose up --build
```

- Фронтенд: http://localhost:8080
- API + Swagger: http://localhost:8000/docs

Миграции применяются автоматически при старте бэкенда (`entrypoint.sh`).

> Docker-демон без Docker Desktop: на macOS можно использовать
> [Colima](https://github.com/abiosoft/colima) — `brew install colima docker
> docker-compose && colima start`, далее обычный `docker compose`.

## Локальная разработка

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env          # впишите S3_* и OPENAI_API_KEY
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173, /api проксируется на :8000
```

## Конфигурация (backend `.env`)

| Переменная | Назначение |
|-----------|-----------|
| `POSTGRES_*` | подключение к БД |
| `S3_ENDPOINT_URL` | endpoint S3 (пусто = AWS; для MinIO `http://minio:9000`) |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | доступ к S3 |
| `OPENAI_API_KEY` | ключ OpenAI |
| `OPENAI_MODEL` | модель для анализа (по умолчанию `gpt-4o`) |
| `OUTBOX_POLL_INTERVAL` | период опроса outbox, сек |

## API (основное)

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/api/users/me` | текущий пользователь (создаётся по `X-Device-Id`) |
| `PUT` | `/api/users/me/onboarding` | сохранить ответы онбординга |
| `POST` | `/api/uploads` | multipart: `files[]`, `comment?`, `spent_on?`, `date_from_document` |
| `GET` | `/api/uploads` | список загрузок со статусом обработки |
| `GET` | `/api/uploads/{id}` | загрузка + извлечённые траты |
| `GET` | `/api/analytics/summary` | агрегаты за период (`start`,`end`,`categories[]`) |
| `GET` | `/api/analytics/range` | мин/макс дата трат (для подсказки «пустой период») |
| `GET` | `/api/expenses` | список трат с пагинацией (`limit`,`offset`) |
| `PATCH` | `/api/expenses/{id}` | ручное редактирование траты |
| `GET` | `/api/chat/status` | доступность ассистента |
| `POST` | `/api/chat/message` | сообщение ассистенту (`message`, `history[]`) |

Все запросы передают заголовок `X-Device-Id`.

## PWA

`vite-plugin-pwa` генерирует манифест и service worker (`registerType:
autoUpdate`). Иконки в `frontend/public` сгенерированы скриптом
`scripts/gen_icons.py` (можно заменить на свои PNG 192/512).

## Замечания

- Для production: вынести воркер в отдельный процесс, добавить аутентификацию
  поверх device-id при необходимости, ограничить размер/типы файлов на edge.
- Чат не хранит историю на сервере — её передаёт клиент (часть), что упрощает
  MVP; при необходимости легко добавить персистентность диалогов.
