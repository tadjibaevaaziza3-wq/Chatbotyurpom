# 🔄 Инструкция по ежедневному обновлению трекера

> Этот файл — **готовый промпт для Claude Code**. Просто открой Claude Code в этом репозитории и напиши:
>
> ```
> прочитай ai-repos-tracker/update.md и выполни обновление
> ```
>
> Либо запусти `/loop 24h обнови AI-репо-трекер` — будет обновляться раз в сутки автоматически.

---

## 📋 Шаги для Claude (выполнять в этом порядке)

### Шаг 1. Получить сегодняшнюю дату
```bash
date +%Y-%m-%d
```
Запомни как `TODAY`.

### Шаг 2. Параллельно собрать данные

Запусти **в одном сообщении одновременно** (parallel tool calls):

**A) GitHub Search API — топ по звёздам, активные:**
```
mcp__github__search_repositories
  query: "AI agent claude OR chatgpt OR llm in:name,description,topics stars:>500 pushed:>${TODAY-60days}"
  sort: stars
  order: desc
  perPage: 25
```

**B) GitHub Search API — топик ai-agents:**
```
mcp__github__search_repositories
  query: "topic:ai-agents stars:>1000"
  sort: stars
  order: desc
  perPage: 25
```

**C) GitHub Search API — самые новые горячие:**
```
mcp__github__search_repositories
  query: "claude-code OR claude-skills OR mcp-server in:topics stars:>500"
  sort: stars
  order: desc
  perPage: 25
```

**D) (опционально) Firecrawl — GitHub Trending:**
```
mcp__bc76844d-...__firecrawl_scrape
  url: https://github.com/trending?since=daily
  formats: ["markdown"]
  onlyMainContent: true
```

### Шаг 3. Объединить, дедуплицировать, отфильтровать
- Убрать дубликаты по `full_name`
- Отфильтровать архивные (`archived: true`) — оставить, но пометить ⚠️
- Отсортировать по `stargazers_count` ↓
- Взять топ-25 для основного списка + топ-26..35 для дополнительной таблицы
- Пометить:
  - 🆕 NEW — если `created_at` < 90 дней от `TODAY`
  - 🔥 HOT — если репо имеет очень высокий `forks_count / age` (рост)
  - ⚠️ ARCHIVED — если архивный

### Шаг 4. Сгенерировать русские описания
Для каждого репо напиши **1-3 предложения по-русски**, объясняя:
- Что это (фреймворк / SDK / готовый агент / коллекция / SaaS)
- Для каких задач AI-агентов он подходит
- В чём фишка/уникальность

### Шаг 5. Записать снапшот
Создай файл `daily/${TODAY}.md` по шаблону [`daily/2026-05-09.md`](./daily/2026-05-09.md). Структура:
- Заголовок с датой
- Легенда
- Топ-25 с подробными карточками
- Топ-26+ компактной таблицей
- Раздел «Тренды дня» (2-5 буллетов)

### Шаг 6. Обновить `LATEST.md`
- Поменяй дату текущего выпуска
- Поменяй ссылку на `daily/${TODAY}.md`
- Перепиши блок «Топ-5 за ${TODAY}» свежими данными

### Шаг 7. Обновить `daily/INDEX.md`
Добавь **новую строку сверху таблицы**:
```
| ${TODAY} | [`${TODAY}.md`](./${TODAY}.md) | repo-name (⭐ Xk) | Краткая заметка о тренде дня |
```

### Шаг 8. Коммит + пуш
```bash
git add ai-repos-tracker/
git commit -m "ai-repos-tracker: ежедневный снапшот ${TODAY}"
git push -u origin claude/daily-repo-tracker-j5Kct
```

---

## 🎯 Параметры фильтрации (можно подкручивать)

| Параметр | Текущее значение | Как изменить |
|---|---|---|
| Минимум звёзд | 500 | Поменяй `stars:>500` в запросах |
| Окно "недавно" | 60 дней | Поменяй `pushed:>` дату |
| Размер топа | 25 + 10 | Поменяй `perPage` и логику отбора |
| Окно "NEW" | 90 дней | Логика в Шаге 3 |
| Темы поиска | claude, chatgpt, llm, ai-agents | Запросы в Шаге 2 |

---

## 🤖 Включить полный автомат через `/loop`

В Claude Code на этом репозитории выполни:

```
/loop 24h прочитай ai-repos-tracker/update.md и выполни обновление трекера
```

Тогда раз в 24 часа Claude Code сам:
1. Прочтёт этот файл
2. Сходит на GitHub через MCP + Firecrawl
3. Сгенерирует свежий снапшот
4. Закоммитит и запушит

---

## 🆘 Если что-то сломалось

- **GitHub MCP не отвечает** → используй только Firecrawl: `firecrawl_scrape https://github.com/trending` + `firecrawl_search "site:github.com AI agent stars"`
- **Слишком много дубликатов** → расширь фильтры по `topic:`
- **Описания получились скучными** → попроси Claude переписать ярче, упоминая конкретные фишки проекта
