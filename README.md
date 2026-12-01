# SPEC-LLM-1M-HDD // REV 3.0

Интерактивный инженерный документ: **«Эффективный контекст до 1M токенов на локальных LLM»**.

Собран по мастер-спеку 3.0 (объединённая версия): фактчек + Decision Register версии A, UX/симулятор/экспорт версии B, без запрещённых утверждений из §8.2.

## Стек

React 19 · TypeScript (strict) · Vite 7 · Tailwind CSS 4 · lucide-react · vite-plugin-singlefile

Сборка — один файл `dist/index.html`, работает offline, без бэкенда и внешних API.

## Команды

```bash
npm install
npx tsc -b        # типы, strict
npm run build     # tsc -b && vite build → dist/index.html
npm run dev       # dev-сервер

# Тесты (браузер не нужен — jsdom + vitest)
npm test          # фронтенд: 10 интеграционных проверок (зеркало smoke.mjs)
npm run test:py   # бэкенд hddrag-mcp: 8 функциональных тестов (эмбеддинг по хэшу, без сети)

# Полные smoke-тесты (требуют Playwright + установленный Chromium)
node smoke.mjs    # smoke-тест собранного файла: 41 проверка
node smoke2.mjs   # edge-cases симулятора + адаптив: 6 проверок
```

> Фронтенд-тесты в `tests/app.test.tsx` дублируют ключевые проверки `smoke.mjs`
> (разделы, навигация, режимы симулятора, вкладки конфигов, чек-лист, экспорт,
> отсутствие китайских артефактов) и запускаются в jsdom — без браузера.

## Структура

```
src/
  data/          # единый источник истины: типы, железо, модели, решения,
                 # фактчек, конфиги, метрики, план, риски, альтернативы,
                 # источники, формулы симулятора, экспорт Markdown (D16)
  components/    # layout (Header/Sidebar), ui-примитивы,
                 # Simulator, Topology, ConfigVault, Roadmap, MarkdownExporter
  sections/      # 00 резюме · 01 вопросы · 02 фактчек · A схема ·
                 # C производительность · D риски · E план · F альтернативы
```

UI и Markdown-экспорт читают одни и те же структуры данных — дублирования текста нет.

## hddrag-mcp (RAG-бэкенд)

Локальный retrieval-слой поверх HDD-корпуса. MCP-сервер (stdio/HTTP), строго read-only
по отношению к `docs/`, единственная точка записи — append-only `notes/`. Без сети работает
с хэш-эмбеддингом (`HDDRAG_ALLOW_HASH=1`); в проде — эмбеддер nomic на `:1235`.

Инструменты: `list_docs`, `read_doc`, `rag_search` (FTS5 BM25 + ANN, слияние RRF),
`grep_docs`, `stats`, `repo_map` (read-only карта корпуса), `note_read`, `note_append`.

```bash
pip install -e .                       # установка пакета hddrag-mcp
python -m hddrag_mcp.ingest --allow-hash --root /mnt/llm   # индексация
python -m hddrag_mcp                  # MCP-сервер (JSON-RPC по stdin)
HDDRAG_ALLOW_HASH=1 python -m hddrag_mcp   # без внешнего эмбеддера
```

## Разделы

`00` Резюме · `01` Вопросы · `02` Фактчек + D1–D16 · `LAB` Симулятор ·
`A` Схема и потоки · `B` Config Vault · `C` Производительность ·
`D` Ограничения и риски · `E` План с чек-листом · `F` Альтернативы и источники

## Статусы достоверности

`ФАКТ` · `ОЦЕНКА` · `ДОПУЩЕНИЕ` · `НЕ ПРОВЕРЕНО` · `РЕШЕНИЕ` — каждое утверждение помечено.

## Экспорт

Кнопка «скачать .md» / «копировать MD» → `SPEC-LLM-1M-HDD-merged-v3.md`,
генерируется из тех же данных (`src/data/export.ts`).
