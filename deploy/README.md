# deploy/ — Ansible деплой ФинАссистента

Поднимает на удалённом сервере (Ubuntu/Debian) весь стек через Docker Compose:

```
            ┌──────────── Caddy (80/443, авто-TLS) ────────────┐
internet ─► │  https://<domain>  ──► frontend (nginx, SPA)      │
            │                          └─ /api ──► backend       │
            └───────────────────────────────────┬───────────────┘
                                                 ▼
                                           db (PostgreSQL)
```

- **Caddy** терминирует HTTPS и сам выпускает/обновляет TLS-сертификаты
  (Let's Encrypt / ZeroSSL) — из коробки, без cron и certbot.
- **frontend** (nginx) отдаёт собранную PWA и проксирует `/api` на backend.
- **backend** — FastAPI + outbox-воркер. **db** — PostgreSQL с volume.

## Что где лежит

| | |
|---|---|
| `inventory.example.ini` | шаблон инвентаря (сервер, `domain`, `acme_email`) |
| `group_vars/all.yml` | несекретные настройки (пути, имя проекта) |
| `env/*.env.example` | **шаблоны** прод-переменных (коммитятся) |
| `env/*.env` | **реальные секреты** — лежат локально, в git **не** попадают |
| `roles/common` | установка Docker Engine + Compose plugin |
| `roles/app` | доставка кода, рендер compose/Caddyfile, запуск стека |

> Требование выполнено: продовые `.env` хранятся локально в `deploy/env/`,
> в репозитории — только `*.example`. См. `deploy/.gitignore`.

## Подготовка (один раз)

1. Установить Ansible и зависимости:
   ```bash
   pip install ansible
   cd deploy
   ansible-galaxy collection install -r requirements.yml
   ```
2. Инвентарь и переменные:
   ```bash
   cp inventory.example.ini inventory.ini      # вписать IP, domain, acme_email
   cp env/db.env.example      env/db.env        # задать пароль БД
   cp env/backend.env.example env/backend.env   # S3, OpenAI, тот же пароль БД
   ```
3. DNS: A/AAAA-запись `domain` должна указывать на сервер (нужно для выпуска TLS).
4. На сервере должен быть доступ по SSH (ключ) под пользователем из инвентаря.

## Деплой

```bash
cd deploy
ansible-playbook playbooks/site.yml
```

Плейбук идемпотентен: повторный запуск синхронизирует код, пересоберёт изменённые
образы и перезапустит только то, что поменялось. Первый прогон ставит Docker.

Проверка синтаксиса без сервера:
```bash
ansible-playbook playbooks/site.yml --syntax-check
```

## Полезное

```bash
# Логи на сервере
ssh <user>@<host> 'cd /opt/finassistant && docker compose -f docker-compose.prod.yml logs -f backend'

# Перезапуск/обновление вручную
ssh <user>@<host> 'cd /opt/finassistant && docker compose -f docker-compose.prod.yml up -d --build'
```

## Обновление приложения

Закоммитили изменения в `backend/` или `frontend/` → просто снова:
```bash
ansible-playbook playbooks/site.yml
```

## Замечания по безопасности

- `env/*.env` и `inventory.ini` в `.gitignore` — не коммитьте секреты.
- Порты `5432`/backend наружу не публикуются: доступны только внутри Docker-сети,
  снаружи открыты лишь 80/443 (Caddy).
- Рекомендуется отдельный непривилегированный deploy-пользователь и firewall
  (ufw), разрешающий только 22/80/443.
