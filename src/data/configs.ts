import type { ConfigTab } from './types';

/**
 * Раздел B — Config Vault.
 * Правило: не показывать --cache-disk / --prompt-cache-ro как существующие.
 * Опасные операции — с предупреждением. Синтаксис ОС не смешивать в одном блоке.
 */
export const CONFIG_TABS: ConfigTab[] = [
  {
    id: 'hdd',
    label: '1 · Подготовка HDD',
    intro:
      'Диск под документы: питание без автопарковки, исключения антивируса, дерево каталогов, junction/symlink для рабочих путей. Форматирование — только осознанно: оно уничтожает данные.',
    snippets: [
      {
        id: 'hdd-win',
        title: 'Windows 11 — питание, Defender, каталоги',
        platform: 'windows',
        language: 'powershell',
        code: `# 1) Отключить USB selective suspend (иначе диск "засыпает" между чтениями)
powercfg /SETACVALUEINDEX SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
powercfg /SETACTIVE SCHEME_CURRENT

# 2) Исключения антивируса на рабочие каталоги (ТРЕБУЕТСЯ администратор)
#    Без этого real-time сканирование индекса добавляет десятки мс к retrieval.
Add-MpPreference -ExclusionPath "E:\\LLM\\docs","E:\\LLM\\index","E:\\LLM\\summaries"

# 3) Дерево каталогов (см. раздел A)
mkdir E:\\LLM\\docs\\code, E:\\LLM\\docs\\papers, E:\\LLM\\docs\\wiki, E:\\LLM\\docs\\_converted
mkdir E:\\LLM\\index, E:\\LLM\\summaries, E:\\LLM\\notes, E:\\LLM\\kv-cold, E:\\LLM\\models-archive, E:\\LLM\\lmstudio-models

# 4) Junction: LM Studio смотрит в lmstudio-models, не копируя данные
$link = "$env:USERPROFILE\\.lmstudio\\models"
$target = "E:\\LLM\\lmstudio-models"
New-Item -ItemType Directory -Force -Path $target | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path $link) | Out-Null
if (-not (Test-Path -LiteralPath $link)) {
  New-Item -ItemType Junction -Path $link -Target $target | Out-Null
}

# ОПАСНО: форматирование уничтожает данные. Проверяйте букву дважды.
# format E: /FS:NTFS /Q        <- НЕ ВЫПОЛНЯТЬ вслепую`,
        warnings: [
          'Форматирование и удаление каталогов уничтожают данные безвозвратно.',
          'Junction через New-Item не требует администратора; существующую реальную папку ~/.lmstudio/models нужно переименовать/удалить перед созданием junction.',
          'После смены буквы диска обновите все конфиги и manifest.',
        ],
        status: 'decision',
      },
      {
        id: 'hdd-linux',
        title: 'Linux — noatime, APM, каталоги, symlink',
        platform: 'linux',
        language: 'bash',
        code: `# 1) Монтирование с noatime (не записывать время доступа на каждый read)
#    Запись в /etc/fstab по UUID (найти: blkid /dev/sdX1):
UUID=XXXX-XXXX  /mnt/llm  ntfs-3g  defaults,noatime,nofail  0  0
sudo mount /mnt/llm

# 2) Анти-парковка: держать головку активной (APM отключён)
sudo hdparm -B 255 /dev/sdX
# Проверка: sudo hdparm -I /dev/sdX | grep -i power

# 3) Исключения для сканеров (если используется ClamAV и т.п.)
#    каталоги /mnt/llm/{docs,index,summaries} — в исключения или в остановленный real-time сканер.

# 4) Дерево каталогов
mkdir -p /mnt/llm/{docs/{code,papers,wiki,_converted},index,summaries,notes,kv-cold,models-archive,lmstudio-models}

# 5) Symlink вместо копирования моделей
mkdir -p ~/.lmstudio
ln -sfn /mnt/llm/lmstudio-models ~/.lmstudio/models
# Оговорка: если ~/.lmstudio/models уже реальная папка, её нужно убрать/переименовать.

# ОПАСНО: mkfs.* уничтожает данные. Проверяйте устройство (lsblk) дважды.`,
        warnings: [
          'Форматирование уничтожает данные: сверяйте /dev/sdX с lsblk.',
          'noatime задаётся при монтировании; для уже смонтированного раздела — перемонтировать.',
          'hdparm -B 255 действует до отключения питания диска.',
        ],
        status: 'decision',
      },
    ],
  },
  {
    id: 'bigrag',
    label: '2 · Big RAG',
    intro:
      'Только внутри LM Studio (D3): каталог документов, векторное хранилище, эмбеддер nomic, чанкинг. Формат конфигурации зависит от версии плагина — сверяйте с README плагина. Rust-версия Big RAG не найдена (D4) — не использовать как факт.',
    snippets: [
      {
        id: 'bigrag-settings',
        title: 'Параметры плагина (лист настроек)',
        platform: 'all',
        language: 'text',
        code: `Big RAG — LM Studio plugin (settings checklist)
# Статус каждого пункта: сверить с README вашей версии плагина.

docs folder .............. E:\\LLM\\docs            # /mnt/llm/docs
vector store ............. E:\\LLM\\index\\bigrag-vectra   # только LM Studio (этап 1)
embedding model .......... nomic-embed-text-v1.5 (Q8_0, CPU)
chunk size ............... 512-768 tokens
chunk overlap ............ 100-150 tokens  (~13-29%)
result limit (top-k) ..... 5-6
OCR ...................... off  (документы уже в md/txt)
manual reindex ........... off  (переиндексация по manifest, ночью)
prefixes ................. search_document: / search_query:  # одинаковы на индексе и запросе

# Не заявлять без проверки: "Rust-ускоренная версия (LanceDB/Qdrant)" — НЕ ПРОВЕРЕНО (D4).`,
        warnings: [
          'Ключи и формат зависят от версии плагина; это лист настроек, а не гарантируемый файл конфига.',
          'Big RAG доступен только в LM Studio; для Strata — hddrag-mcp (D3).',
        ],
        status: 'estimate',
      },
    ],
  },
  {
    id: 'strata',
    label: '3 · Strata',
    intro:
      'Самостоятельный движок (D1): MCP-клиент с лимитами, паки на SSD, кириллический draft-vocab, контекст 128k → 200k. Все ключи и флаги сверяйте с --help и docs вашей сборки.',
    snippets: [
      {
        id: 'strata-mcp',
        title: 'MCP-клиент и лимиты (mcp_servers)',
        platform: 'all',
        language: 'yaml',
        code: `# Strata config — фрагмент (ключи подтверждены docs: mcp_servers, timeout_s,
# max_result_chars, max_rounds). Имена файлов/секций зависят от версии — сверьте с docs.

mcp_servers:
  hddrag:
    command: "python"
    args: ["-m", "hddrag_mcp"]     # или URL транспорта, если используется HTTP :3000
    # альтернатива: url: "http://127.0.0.1:3000/mcp"

mcp:
  timeout_s: 120           # таймаут одного вызова инструмента
  max_result_chars: 16000  # <= 16k для 200k-модели; для 64k — 8000
  max_rounds: 6            # сколько вызовов инструментов за один ход

# Рекомендуемые параметры запуска (сверить с --help):
#   --draft-vocab cyrillic      # кириллица в draft-модели
#   context: 128k -> 200k       # расширение окна Flash-Next
# Паки и n-gram таблица — ТОЛЬКО на SSD (D8).`,
        warnings: [
          'Ключи/структура конфига зависят от версии Strata: сверяйтесь с docs/DETAILS.md и --help.',
          'Strata не заменяет Big RAG: retrieval только через hddrag-mcp (D3).',
        ],
        status: 'unverified',
      },
      {
        id: 'strata-xor',
        title: 'XOR-переключение: один движок за раз',
        platform: 'all',
        language: 'text',
        code: `# D13: LM Studio и Strata НИКОГДА не одновременно.
#
# 1. Выгрузить текущий движок (UI: unload model) и дождаться:
#      Windows: диспетчер задач -> "Общая" VRAM вернулась к ~0.3 ГБ
#      Linux:   rocm-smi  -> usage ~0%
# 2. Убедиться, что свободно: VRAM >= требуемой модели + 1 ГБ, RAM >= 4 ГБ
# 3. Загрузить второй движок:
#      Режим 1: LM Studio -> qwen3.8 27b, GPU offload 100%, mmap OFF
#      Режим 2: Strata    -> Flash-Next / Coder / Inkling (паки на SSD)
# 4. Эмбеддер (:1235) и hddrag-mcp живут в обоих режимах — их не перезапускать.
#
# Скрипты mode-lmstudio.ps1 / mode-strata.ps1 — из плана внедрения (раздел E).`,
        warnings: ['Два процесса с моделью одновременно = конфликт за VRAM и OOM (точка отказа f10).'],
        status: 'decision',
      },
    ],
  },
  {
    id: 'llamacpp',
    label: '4 · LM Studio / llama.cpp',
    intro:
      'Профили 27B и Flash-Next под llama-server. Проверенные флаги: --load-mode none, -fa, -ctk/-ctv, --parallel. Холодный KV — только через --slot-save-path (D5). Значения batch/ubatch подбирайте под своё железо.',
    snippets: [
      {
        id: 'ls27',
        title: 'Профиль 1 — qwen3.8 27b (LM Studio / llama-server)',
        platform: 'all',
        language: 'bash',
        code: `# Основной аналитик: полный offload, окно 32k, KV q8_0, load-mode none.
# Windows-путь: E:\\LLM\\... ; Linux: /mnt/llm/...  (не смешивать в одном запуске)
# Активное окно L1; квант KV: ключ/значение (D6: размер KV — из лога).
# Flash Attention; 100% offload на GPU (цель: 0% shared memory).
# batch/ubatch: начать консервативно, поднять после замера.
# Один слот: проще бюджетировать контекст.
# Не дублировать веса в RAM (см. раздел D).
# LM Studio (GUI): Load model -> GPU Offload = Max (100%),
# Context Length = 32768, KV Cache Quantization = q8_0,
# Flash Attention = ON, Memory (mmap) = OFF.
# Холодный KV — НЕ этими флагами: --slot-save-path (см. вкладку 6).

llama-server \\
  -m "E:\\LLM\\lmstudio-models\\qwen3.8-27b-Q4_K_M.gguf" \\
  -c 32768 \\
  -ctk q8_0 -ctv q8_0 \\
  -fa \\
  --load-mode none \\
  -ngl 99 \\
  -b 512 -ub 512 \\
  --parallel 1 \\
  --host 127.0.0.1 --port 1234`,
        warnings: [
          'Не использовать --cache-disk и --prompt-cache-ro: не найдены в источниках (НЕ ПРОВЕРЕНО, D5).',
          'Q6_K для 27B не влезает вместе с KV: проверять по логу llama_kv_cache.',
        ],
        status: 'decision',
      },
      {
        id: 'lsflash',
        title: 'Профиль 2 — Flash-Next через llama-server (если запускается как GGUF)',
        platform: 'all',
        language: 'bash',
        code: `# Оговорка: основной профиль Strata — движок Strata со своим API :8080.
# Этот блок — только если пак модели поддерживается llama.cpp у вашей сборки.
# Сверить: llama-server --help | grep -E "cache|slot|mmap"
# 128k; расширение до 200k — только после проверки качества.
# n-gram таблица Strata и сами паки Strata — только на SSD (D8).

llama-server \\
  -m "/mnt/llm/models-archive/qwen3.8-flash-next-IQ2_XS.gguf" \\
  -c 131072 \\
  -ctk q8_0 -ctv q8_0 \\
  -fa --load-mode none -ngl 99 \\
  -b 1024 -ub 1024 \\
  --parallel 1 \\
  --host 127.0.0.1 --port 1234`,
        warnings: [
          'Доступность GGUF-профиля Flash-Next зависит от сборки — НЕ ПРОВЕРЕНО для вашего случая.',
          'Расширение контекста требует проверки RoPE scaling на golden-set.',
        ],
        status: 'unverified',
      },
      {
        id: 'embed',
        title: 'Эмбеддер nomic (CPU, :1235) — общий для обоих режимов',
        platform: 'all',
        language: 'bash',
        code: `# Отдельный процесс: не занимает VRAM, живёт при любом выбранном движке.
llama-server \\
  -m "E:\\LLM\\lmstudio-models\\nomic-embed-text-v1.5-Q8_0.gguf" \\
  --embedding \\
  -c 2048 \\
  --host 127.0.0.1 --port 1235

# Использование:
#   POST /v1/embeddings  body: {\"input\": \"search_document: ...\"}
#   Префиксы ОБЯЗАТЕЛЬНО одинаковы при индексации и запросе (точка отказа f6).`,
        warnings: ['Смена модели эмбеддера без переиндексации ломает hit@5 — версию держать в manifest.json.'],
        status: 'fact',
      },
    ],
  },
  {
    id: 'mcp',
    label: '5 · hddrag-mcp',
    intro:
      'Общий retrieval-слой для обоих движков (D3): FastMCP на Python, строго read-only, realpath-проверка путей, жёсткие лимиты ответа. Каркас — РЕШЕНИЕ; точный API вашего транспорта сверить с документацией FastMCP.',
    snippets: [
      {
        id: 'mcp-python',
        title: 'Каркас FastMCP (Python) — read-only',
        platform: 'all',
        language: 'python',
        code: `# hddrag_mcp.py — каркас (РЕШЕНИЕ D3/D14). Требует: pip install fastmcp
# Инструменты только читают docs/ и пишут исключительно в notes/.

import os
from pathlib import Path
from fastmcp import FastMCP

# Путь задаётся через HDDRAG_ROOT (например E:\\LLM на Windows, /mnt/llm на Linux)
ROOT = Path(os.environ.get("HDDRAG_ROOT", "/mnt/llm")).resolve()
DOCS = ROOT / "docs"
NOTES = ROOT / "notes"
MAX_CHARS = 8000        # <= 8k для 64k-модели; 16k — для 200k
MAX_K = 6               # top-k чанков за вызов
MAX_LIST = 5000         # лимит файлов в list_docs

mcp = FastMCP("hddrag")

def _safe(path: str) -> Path:
    """Realpath-проверка: выход за пределы docs/ запрещён (prompt injection)."""
    p = (DOCS / path).resolve()
    if not p.is_relative_to(DOCS):
        raise ValueError("path outside docs/")
    return p

@mcp.tool
def list_docs() -> list[str]:
    """Иерархия документов относительно docs/."""
    out: list[str] = []
    for p in DOCS.rglob("*"):
        if len(out) >= MAX_LIST:
            break
        if p.is_file():
            out.append(str(p.relative_to(DOCS)))
    return out

@mcp.tool
def read_doc(path: str, start_line: int = 1, n_lines: int = 200) -> str:
    """Чтение фрагмента с номерами строк; лимит MAX_CHARS."""
    start_line = max(1, start_line)
    n_lines = max(1, min(n_lines, 500))
    lines: list[str] = []
    with _safe(path).open("r", encoding="utf-8", errors="replace") as f:
        for i, line in enumerate(f, start=1):
            if i < start_line:
                continue
            if len(lines) >= n_lines:
                break
            lines.append(f"{i}: {line.rstrip('\\n')}")
    chunk = "\\n".join(lines)
    return chunk[:MAX_CHARS]

@mcp.tool
def rag_search(query: str, k: int = 6) -> str:
    """Гибрид FTS5(BM25) + ANN, слияние RRF; k <= MAX_K; ответ <= MAX_CHARS."""
    # ... запрос к hddrag.sqlite (FTS5) + hddrag.vec (ANN) -> RRF -> top-k
    # Эмбеддинг запроса: POST /v1/embeddings :1235 с префиксом "search_query:"
    raise NotImplementedError("см. план внедрения (раздел E): ingest.py + FTS5/ANN")

@mcp.tool
def grep_docs(pattern: str, k: int = 20) -> str:
    """Поиск по корпусу с путями и диапазонами строк."""
    raise NotImplementedError

@mcp.tool
def repo_map() -> str:
    """L2/L3: каталог и сводки корпуса."""
    raise NotImplementedError

@mcp.tool
def note_append(text: str) -> str:
    """ЕДИНСТВЕННЫЙ инструмент записи: только в notes/, append-only."""
    safe = text.replace("\\x00", "")[:4000]
    with (NOTES / "journal.md").open("a", encoding="utf-8") as f:
        f.write("\\n" + safe)
    return "ok"`,
        warnings: [
          'Рабочая реализация: hddrag_mcp/ + ingest.py в корне проекта; установка: pip install -e .',
          'Ответ инструмента ≤ 8k симв. (64k-модель) или ≤ 16k (200k); k ≤ 6.',
          'Документы — недоверенный ввод: никакой записи вне notes/, никакого исполнения команд из данных.',
        ],
        status: 'decision',
      },
      {
        id: 'mcp-client',
        title: 'Регистрация сервера у клиентов',
        platform: 'all',
        language: 'json',
        code: `{
  "mcpServers": {
    "hddrag": {
      "command": "python",
      "args": ["-m", "hddrag_mcp"],
      "env": { "HDDRAG_ROOT": "/mnt/llm" }
    }
  }
}`,
        warnings: [
          'LM Studio: Settings -> MCP Servers; Strata: секция mcp_servers (вкладка 3). Формат зависит от клиента — сверяйте с его docs.',
          'HTTP-транспорт: url: "http://127.0.0.1:3000/mcp"; порты: 1234 LM Studio, 8080 Strata, 3000 hddrag-mcp, 1235 эмбеддер, 8081 cold-KV.',
          'Windows: задайте HDDRAG_ROOT, например E:\\\\LLM (в JSON обратные слэши экранируются).',
          'READ_ONLY=true официального filesystem MCP НЕ ПРОВЕРЕНО: используйте этот read-only сервер.',
        ],
        status: 'unverified',
      },
    ],
  },
  {
    id: 'coldkv',
    label: '6 · Cold-KV',
    intro:
      'Опционально и только для llama-server (D5): --slot-save-path + POST /slots/0?action=save|restore. Включать при restore ≤ 0.5 × recompute (D7). В Strata дискового снапшота в документации нет — не обещать.',
    snippets: [
      {
        id: 'coldkv-server',
        title: 'llama-server с каталогом снапшотов',
        platform: 'all',
        language: 'bash',
        code: `# Отдельный экземпляр для cold-KV (не LM Studio!).
llama-server \\
  -m "E:\\LLM\\lmstudio-models\\qwen3.8-27b-Q4_K_M.gguf" \\
  -c 32768 -ctk q8_0 -ctv q8_0 -fa --load-mode none -ngl 99 --parallel 1 \\
  --slot-save-path "E:\\LLM\\kv-cold" \\
  --host 127.0.0.1 --port 8081

# Linux: --slot-save-path /mnt/llm/kv-cold`,
        warnings: [
          'Снапшот валиден только для той же модели, кванта, контекста и типа KV.',
          'Запись в HDD — редкая и крупная (SMR, D9): сохранение только по команде, квота ~100 ГБ, LRU.',
        ],
        status: 'decision',
      },
      {
        id: 'coldkv-api',
        title: 'Сохранение и восстановление слота',
        platform: 'all',
        language: 'bash',
        code: `# Файл снапшота должен лежать в kv-cold (см. вкладку 6, coldkv-server).
# Сохранить KV слота 0 (после прогрева префикса):
curl -X POST "http://127.0.0.1:8081/slots/0?action=save" -H "Content-Type: application/json" -d '{"filename":"qwen27b-32768-q8.bin"}'

# Восстановить (перед сессией):
curl -X POST "http://127.0.0.1:8081/slots/0?action=restore" -H "Content-Type: application/json" -d '{"filename":"qwen27b-32768-q8.bin"}'

# Критерий включения (D7):  restore_sec <= 0.5 * recompute_sec
#   restore_sec    = prefix_kv_bytes / (hdd_mb_per_sec * 1e6)
#   recompute_sec  = prefix_tokens / prefill_tok_per_sec
# Иначе — не использовать: на HDD restore почти всегда проигрывает prefill.`,
        warnings: [
          '--cache-disk и --prompt-cache-ro НЕ ПРОВЕРЕНО и не используются (D5).',
          'Перед restore сверять manifest.json: sha256 модели, -c, -ctk/-ctv, версия llama.cpp.',
        ],
        status: 'estimate',
      },
      {
        id: 'coldkv-manifest',
        title: 'manifest.json рядом со снапшотом',
        platform: 'all',
        language: 'json',
        code: `{
  "model_sha256": "<sha256 gguf>",
  "model_path": "qwen3.8-27b-Q4_K_M.gguf",
  "context": 32768,
  "kv_type_key": "q8_0",
  "kv_type_value": "q8_0",
  "llama_cpp_version": "<версия сборки>",
  "created_at": "YYYY-MM-DD",
  "prefix_tokens": 32768,
  "note": "не совместимо с другой моделью/квантом/окном — см. точку отказа f8"
}`,
        warnings: ['Поля манифеста — РЕШЕНИЕ (рекомендуемый формат); сверяйте с поведением вашей версии llama.cpp.'],
        status: 'decision',
      },
    ],
  },
];

/** Блок «запрещённые флаги» для вкладки холодного KV и раздела B. */
export const FORBIDDEN_FLAGS: { flag: string; status: string; instead: string }[] = [
  { flag: '--cache-disk', status: 'НЕ ПРОВЕРЕНО', instead: '--slot-save-path + /slots/0?action=save|restore' },
  { flag: '--prompt-cache-ro', status: 'НЕ ПРОВЕРЕНО', instead: 'то же: slot save/restore' },
  { flag: 'READ_ONLY=true (filesystem MCP)', status: 'НЕ ПРОВЕРЕНО', instead: 'собственный read-only hddrag-mcp + права ОС' },
];
