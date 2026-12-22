# API Reference (Personal Financial Planning)

## Текущий домен
REST API представляет собой набор JSON-эндпоинтов, предназначенных для управления профилями клиентов и выполнения расчетов PFP (Personal Financial Planning).
Большинство эндпоинтов требуют Bearer JWT токен `Authorization: Bearer <token>`.

## Публичная витрина Comon (лендинг)

- **URL**: `GET /api/pfp/comon/public-recommended`
- **Auth**: не требуется (без JWT и без `x-project-key`)
- **Назначение**: открытый read-only список текущих рекомендованных стратегий Comon для лендинга `bank-future.com`. Источник — живой каталог Comon `/api/v2/strategies?tags=recommended`. Снимок MySQL и `data/comonRecommendedStrategies.json` не используются.
- **Query / body**: нет
- **CORS**: `GET`/`OPTIONS`, без credentials. Для origin `https://bank-future.com` и `https://www.bank-future.com` origin отражается; для остальных origin — `*`.
- **Кэш**: в памяти процесса, 120 секунд.
- **Успех `200`**:
  ```json
  {
    "available": true,
    "source": "comon_live",
    "catalog": "recommended",
    "generated_at": "2026-12-22T12:00:00.000Z",
    "disclaimer_ru": "…",
    "count": 1,
    "items": [
      {
        "id": 120747,
        "name": "All Weather",
        "url": "https://www.comon.ru/strategies/120747",
        "min_sum": 335000,
        "risk_level": 3,
        "profit_365_days_percent": 9.54,
        "annual_average_profit_percent": 20.43,
        "follower_count": 34,
        "strategy_rating": 0,
        "tags": ["recommended"],
        "author": "M² System",
        "premium": false
      }
    ]
  }
  ```
- **Comon недоступен `503`**: `available: false`, `error: true`, `error_code` (`COMON_UNAVAILABLE` или `COMON_FORBIDDEN`), `message`, `count: 0`, `items: []`, дисклеймер сохраняется. Старый каталог не подставляется.
- Подробнее: [`docs/COMON_STRATEGIES_LK.md`](COMON_STRATEGIES_LK.md).

## Эндпоинты расчетов

### 1. Первичный расчет (First Run)
Универсальный эндпоинт для первичной оценки целей клиента и построения графиков.
- **URL**: `POST /api/clients/first-run`
- **Auth**: требуется (по JWT токену определяется Агент и Проект)
- **Body**:
  ```json
  {
      "client": {
          "total_liquid_capital": 500000,
          "avg_monthly_income": 120000,
          "birth_date": "1990-01-01",
          "sex": "M"
      },
      "goals": [
          {
              "name": "Пенсия (Пример)",
              "goal_type_id": 1,
              "risk_profile": "BALANCED"
          }
      ]
  }
  ```
- **Response**: Возвращает консолидированный финансовый план, графики капитала (по годам) и разбивку на классы активов. В разбивке по инструментам (`details.initial_instruments`, `details.monthly_instruments`, `summary.consolidated_portfolio.assets_allocation` и т.п.) у каждой строки при наличии продукта в БД есть **`product_type`** (код из `products.product_type`, например `BOND`, `STOCK`, `PDS`).

### 2. Перерасчет текущих целей
Пересчет отдельной цели или пачки целей на лету (например, если пользователь потянул ползунок срока или капитала в UI).
- **URL**: `PUT /api/clients/:id/recalculate`
- **Params**: `id` — ID клиента в БД.
- **Body**: Схоже с `first-run`, но может содержать `id` или `goal_id` для корректировки конкретных целей.
- **Response**: Обновленный финансовый план.

## Эндпоинты клиентов

- `GET /api/clients` — Получить список клиентов текущего агента.
- `GET /api/client/:id` — Получить полную карточку клиента вместе с его текущими целями. В `goals_summary` для инструментов консолидации и по целям дополняется **`product_type`** по имени продукта, если в сохранённом снимке поля ещё не было (обратная совместимость).
- `POST /api/clients` — Создать нового клиента вручную.
- `PUT /api/clients/:id` — Обновить данные клиента (ФИО, телефон).

## Эндпоинты калькуляторов (Интеграционные)
- `POST /api/calculators/home-owners` — Калькулятор страхования недвижимости.
- `POST /api/calculators/pds-cofinancing` — Математика программы долгосрочных сбережений (ПДС).

> **Note**: Полный список всех методов, моделей БД и детальную OpenAPI (Swagger) спецификацию можно запустить локально открыв роут `/api-docs` после старта сервера (`node src/server.js`).
