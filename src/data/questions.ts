import type { ClarifyingQuestion, FactcheckRow } from './types';

/** Раздел 01 — восемь вопросов. Ответы не блокируют проектирование. */
export const QUESTIONS: ClarifyingQuestion[] = [
  {
    id: 'q1',
    question: 'Какая ОС: Windows 11 или Linux (ROCm)?',
    whyItMatters:
      'От неё зависят команды терминала, драйвер GPU, утилиты анти-парковки и мониторинга, путь к дискам.',
    defaultAssumption:
      'Поддержать обе ОС: переключатель в UI, отдельные блоки команд, Linux — ROCm, Windows — Vulkan/ROCm-сборка.',
    impact: 'Раздел B (конфиги), скрипты переключения движков, раздел A (дерево каталогов).',
    status: 'assumption',
  },
  {
    id: 'q2',
    question: 'Есть ли системный SSD и какой он по размеру?',
    whyItMatters:
      'На SSD живут рабочие модели, Strata-паки, n-gram таблица и hot-копия индекса. Без SSD горячий слой упирается в HDD.',
    defaultAssumption:
      'Системный SSD есть; всё рабочее размещаем на нём. HDD — документы, индекс-payload, сводки, архив.',
    impact: 'Производительность загрузки моделей, cold retrieval, возможность запуска Strata.',
    status: 'assumption',
  },
  {
    id: 'q3',
    question: 'Какой профиль корпуса: код, документы, смешанный? Какой объём?',
    whyItMatters:
      'Определяет чанкинг (AST против заголовков), размер индекса, объём page cache и стратегию сводок.',
    defaultAssumption:
      'Смешанный корпус до ~1 ГБ: код, статьи, wiki. Чанкинг: код — по функциям, текст — по заголовкам, старт 768 токенов.',
    impact: 'Ingestion (§4.5), размер индекса, расчёт RAM под ANN.',
    status: 'assumption',
  },
  {
    id: 'q4',
    question: 'Язык корпуса и язык запросов?',
    whyItMatters:
      'Влияет на эмбеддер (приспособленность к русскому), на символов на токен и на бюджет инструментов.',
    defaultAssumption:
      'Русский и английский. nomic-embed-text-v1.5 с префиксами search_document:/search_query:; chars_per_token ≈ 3.',
    impact: 'TTFT, tool-budget, качество hit@5.',
    status: 'assumption',
  },
  {
    id: 'q5',
    question: 'Какова архитектура 27B (слои, KV-головы, head_dim)?',
    whyItMatters:
      'Без неё KV на токен — только оценка; от неё зависит, влезет ли окно 32k с Q8_0 в 22.4 ГБ.',
    defaultAssumption:
      'Не использовать архитектуру как факт: замерить КБ/токен из лога загрузки (llama_kv_cache: size = ...) и ввести в симулятор.',
    impact: 'Симулятор, выбор кванта KV, реальный максимум окна.',
    status: 'unverified',
  },
  {
    id: 'q6',
    question: 'Какая именно сборка/форк Strata и какие у неё docs?',
    whyItMatters:
      'Конфиг mcp_servers, лимиты и флаги (--draft-vocab, контекст 128k→200k) зависят от версии.',
    defaultAssumption:
      'Берём сборку с API :8080 и MCP-клиентом; всё сверяем с --help и docs конкретной версии перед применением.',
    impact: 'Раздел B (вкладка Strata), раздел C (коридоры Strata ±50%).',
    status: 'assumption',
  },
  {
    id: 'q7',
    question: 'Режим работы: интерактивный диалог, пакетная обработка или гибрид?',
    whyItMatters:
      'От этого зависят расписание ночных сводок, политика LRU для notes/ и kv-cold, нагрузка на HDD.',
    defaultAssumption:
      'Гибрид: интерактив днём, ночной пакетный прогон ingestion/сводок с append-only журналом.',
    impact: 'Раздел E (план), SMR-защита, квоты.',
    status: 'assumption',
  },
  {
    id: 'q8',
    question: 'Есть ли вторая копия документов (бэкап корпуса)?',
    whyItMatters:
      'Внешний HDD — единственная копия корпуса; один сбой USB/диска уничтожает индекс и документы вместе.',
    defaultAssumption:
      'Считать риск «единственной копии» активным: запланировать вторую копию (второй диск/облако) в разделе E.',
    impact: 'Раздел D (риски), план внедрения, политика notes/.',
    status: 'assumption',
  },
];

/** Приложение B.3 + дополнения — фактчек. */
export const FACTCHECK: FactcheckRow[] = [
  {
    claim: 'Strata — надстройка/оркестратор поверх LM Studio (версия B)',
    found: 'Strata — самостоятельный инференс-движок со своим API; версия B противоречит docs',
    status: 'decision',
    ref: 'D1',
  },
  {
    claim: 'Strata умеет MCP и лимиты результатов',
    found: 'Да: mcp_servers, timeout_s, max_result_chars, max_rounds — по docs Strata',
    status: 'fact',
  },
  {
    claim: 'run-inkling-2-mini-sq-15 — пак SQ-15 (14.35 ГБ); для 24 ГБ есть SQ-20',
    found: 'Подтверждено описанием пака; SQ-20 = 19.37 ГБ',
    status: 'fact',
  },
  {
    claim: 'Flash-Next работает в low-RAM режиме',
    found: 'Q2_0/IQ2_XS/Coder: resident ~16–18 ГБ RAM + GPU; эксперты не только в VRAM',
    status: 'fact',
  },
  {
    claim: 'Strata-паки можно держать на внешнем HDD',
    found: 'Нельзя: n-gram таблица читается случайно; HDD (~90 IOPS) не тянет',
    status: 'fact',
  },
  {
    claim: 'Существует Rust-ускоренная версия Big RAG (LanceDB/Qdrant)',
    found: 'Источник не найден в обеих исходных версиях',
    status: 'unverified',
    ref: 'D4',
  },
  {
    claim: 'Флаг --cache-disk существует в LM Studio / llama.cpp',
    found: 'Не найдено. Проверенная альтернатива: --slot-save-path + /slots/ID?action=save|restore',
    status: 'unverified',
    ref: 'D5',
  },
  {
    claim: 'Флаг --prompt-cache-ro существует',
    found: 'Не найдено; использовать slot save/restore',
    status: 'unverified',
    ref: 'D5',
  },
  {
    claim: 'Официальный filesystem MCP поддерживает READ_ONLY=true',
    found: 'Не подтверждено. Решение: собственный read-only MCP или права ОС на каталог docs/',
    status: 'unverified',
  },
  {
    claim: 'DiskLLM',
    found: 'Патч llama.cpp с флагом --kv-backend ssd, цель — экономия RAM на NVMe (по README)',
    status: 'fact',
  },
  {
    claim: 'ARGUS — компонент архитектуры',
    found: 'Источник не найден; не включать в архитектуру',
    status: 'unverified',
  },
  {
    claim: '192 МБ KV на 1k токенов, 41 tok/s, 1150 prefill — факты',
    found: 'Это расчётные величины/оценки без источника; в merged маркируются ОЦЕНКА или ДОПУЩЕНИЕ',
    status: 'estimate',
    ref: 'D6',
  },
  {
    claim: 'WD My Passport 2 ТБ — конкретно SMR-модель',
    found: 'Вероятно для класса 2.5" Passport, но модель не проверена; проектировать append-only запись',
    status: 'assumption',
    ref: 'D9',
  },
  {
    claim: '1M токенов можно держать в активном KV и читать его с HDD при декодировании',
    found: 'Физически невозможно: ≈32–190 ГБ KV для 27B; HDD не участвует в горячем пути',
    status: 'decision',
    ref: 'D10',
  },
];
