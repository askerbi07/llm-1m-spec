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
node smoke.mjs    # smoke-тест собранного файла (Playwright): 41 проверка
node smoke2.mjs   # edge-cases симулятора + адаптив: 6 проверок
```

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

## Разделы

`00` Резюме · `01` Вопросы · `02` Фактчек + D1–D16 · `LAB` Симулятор ·
`A` Схема и потоки · `B` Config Vault · `C` Производительность ·
`D` Ограничения и риски · `E` План с чек-листом · `F` Альтернативы и источники

## Статусы достоверности

`ФАКТ` · `ОЦЕНКА` · `ДОПУЩЕНИЕ` · `НЕ ПРОВЕРЕНО` · `РЕШЕНИЕ` — каждое утверждение помечено.

## Экспорт

Кнопка «скачать .md» / «копировать MD» → `SPEC-LLM-1M-HDD-merged-v3.md`,
генерируется из тех же данных (`src/data/export.ts`).

---

# hddrag-mcp // локальный RAG

`hddrag_mcp` — минимальный локальный RAG поверх документного корпуса на HDD:
**stdio MCP-сервер** (JSON-RPC 2.0) + CLI индексации. Без зависимостей, Python ≥ 3.10.

## Раскладка корпуса

```
<root>/docs/                 # документы: md/txt/json/yaml/исходники
<root>/index/hddrag.sqlite   # индекс: чанки + FTS5 + векторы + meta
```

`<root>` = `HDDRAG_ROOT` (по умолчанию `E:\LLM` на Windows, `/mnt/llm` иначе).

## Принцип работы

- **чанкинг** — по границам строк (~2400 символов, перекрытие ~400), точные номера строк;
- **поиск** — гибрид: FTS5 (bm25) + векторный (cosine), слияние RRF, детерминированный tie-break;
- **эмбеддинги** — OpenAI-совместимый `/v1/embeddings` (LM Studio, `nomic-embed-text-v1.5`),
  батчами; при недоступности backend — детерминированный hash-фолбэк,
  поиск деградирует до FTS, ничего не падает;
- **инкрементальность** — переиндексируются только изменившиеся файлы (sha256),
  пропавшие с диска автоматически уходят из индекса (`prune`);
- **безопасность** — пути ограничены `docs/`, FTS-запросы экранируются.

## Команды

```bash
python ingest.py --root /mnt/llm            # индексация docs/
python ingest.py --root /mnt/llm --stats    # статистика индекса
python ingest.py --root /mnt/llm --prune-only
python -m hddrag_mcp                        # запуск MCP-сервера (stdio)

python -m unittest discover                 # тесты (57); pytest тоже их собирает
```

## MCP-инструменты

`list_docs` · `read_doc` · `rag_search` · `grep_docs` · `ingest` · `delete_doc` · `prune` · `stats`,
плюс ресурсы `hddrag://docs/<path>` (`resources/list`, `resources/read`).

Подключение к Claude Desktop / Cursor:

```json
{
  "mcpServers": {
    "hddrag": {
      "command": "python",
      "args": ["-m", "hddrag_mcp"],
      "env": { "HDDRAG_ROOT": "/mnt/llm", "HDDRAG_EMBED_URL": "http://127.0.0.1:1235/v1/embeddings" }
    }
  }
}
```

Переменные: `HDDRAG_ROOT` — корпус; `HDDRAG_EMBED_URL` — embeddings endpoint;
`HDDRAG_ALLOW_HASH=1` — hash-эмбеддинги без backend.
