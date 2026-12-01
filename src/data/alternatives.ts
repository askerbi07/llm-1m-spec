import type { Alternative, MeasurementItem, RiskBlock, SourceItem } from './types';

/** Раздел F — альтернативы по ROI. */
export const ALTERNATIVES: Alternative[] = [
  {
    rank: '1',
    title: 'NVMe ≥ 1–2 ТБ под горячий слой',
    impact: 'Загрузка модели ~160 с → 5–30 с; restore KV в разы быстрее; паки Strata без компромиссов',
    details:
      'На NVMe живут рабочие модели, Strata-паки, n-gram, hot-копия индекса (≤5 ГБ), kv-cold. HDD остаётся документами и архивом.',
    caveat: 'Выходит за фиксированное железо задачи; единственный апгрейд, который меняет узкие места полностью.',
    status: 'decision',
  },
  {
    rank: '2',
    title: 'Flash-Next как «длинная» модель + 27B для точных коротких задач',
    impact: '128–200k в активном окне при малом KV; 27B — для аналитики и кода',
    details: 'Разделение ролей снижает требования к KV-окну на длинных текстах и сохраняет качество на коротких.',
    caveat: 'Качество Flash ниже 27B на сложных рассуждениях; бенчмарки на AMD неизвестны (±50%).',
    status: 'estimate',
  },
  {
    rank: '3',
    title: 'ANN с компрессией (IVF-PQ / HNSW / sqlite-vec)',
    impact: 'Индекс меньше, нет сканирования шардов, retrieval быстрее',
    details: 'Собственный retrieval вместо неподтверждённой «Rust-версии Big RAG» (D4): LanceDB / sqlite-vec / HNSW.',
    caveat: 'Требует кода и golden-set для контроля hit@5.',
    status: 'decision',
  },
  {
    rank: '4',
    title: 'RAM 64 ГБ',
    impact: 'Все эксперты resident, больше page cache, индекс целиком в RAM',
    details: 'Снимает главный сценарий OOM для Strata и mmap-дубликата весов.',
    caveat: 'Апгрейд; не входит в фиксированное железо.',
    status: 'estimate',
  },
  {
    rank: '5',
    title: 'q4_0 / K8V4 KV и IQ4_XS весов',
    impact: '+50–100% к длине активного окна при том же VRAM',
    details: 'Квант KV Q4_0 ≈ 0.28 от FP16 по размеру (формула LAB); IQ4_XS уменьшает веса.',
    caveat: 'Обязательная проверка качества на golden-set; агрессивные кванты ломают длинные цепочки.',
    status: 'estimate',
  },
  {
    rank: '6',
    title: 'Спекулятивное декодирование',
    impact: '+20–50% tok/s на повторяющихся паттернах',
    details: 'Модель-помощник (например, inkling) предлагает токены, основная модель принимает их пачками.',
    caveat: 'Нужна доп. VRAM под вторую модель; выгода зависит от домена.',
    status: 'estimate',
  },
  {
    rank: '7',
    title: 'Short-stroking (первый раздел диска под горячие данные)',
    impact: '+25–30% последовательного чтения (заявлено в источниках класса)',
    details: 'Разметка раздела так, чтобы голова редко переходила между зонами.',
    caveat: 'Требует переразметки диска; не гарантия; только эксперимент после бэкапа.',
    status: 'unverified',
  },
  {
    rank: '8',
    title: 'Hot-копия индекса на SSD',
    impact: 'Cold retrieval приближается к warm; меньше случайных обращений к HDD',
    details: 'Копия ≤ 5 ГБ: заголовки, граф, frequently-used payload; синхронизация ночью.',
    caveat: 'Нужно место на SSD и политика синхронизации.',
    status: 'decision',
  },
];

/** Приложение C — источники. */
export const SOURCES: SourceItem[] = [
  {
    id: 's1',
    name: 'Strata',
    location: 'GitHub: Niko1221/Strata — README и docs/DETAILS.md',
    note: 'MCP-конфиг, лимиты, low-RAM, паки; сверять с версией сборки',
  },
  {
    id: 's2',
    name: 'Big RAG (плагин LM Studio)',
    location: 'LM Studio Hub и GitHub: ari99/lm_studio_big_rag_plugin — README',
    note: 'Каталог документов, векторное хранилище, настройки чанкинга',
  },
  {
    id: 's3',
    name: 'llama.cpp / llama-server',
    location: 'tools/server README',
    note: '--slot-save-path, /slots/ID?action=save|restore, --cache-reuse, --load-mode none, -fa, -ctk/-ctv',
  },
  {
    id: 's4',
    name: 'DiskLLM',
    location: 'README проекта',
    note: 'Патч llama.cpp: --kv-backend ssd; цель — экономия RAM на NVMe',
  },
  {
    id: 's5',
    name: 'nomic-embed-text-v1.5',
    location: 'Карточка модели (LM Studio Hub / Ollama / официальный репозиторий)',
    note: 'Префиксы search_document:/search_query:, размерность 768',
  },
  {
    id: 's6',
    name: 'LM Studio',
    location: 'Настройки модели в приложении',
    note: 'mmap, KV quant, GPU offload; поведение зависит от версии',
  },
];

/** Приложение D — обязательные замеры пользователя. */
export const MEASUREMENTS: MeasurementItem[] = [
  { id: 'm1', what: 'Скорость HDD: seq read/write, 4K QD1', how: 'CrystalDiskMark / winsat disk / fio' },
  { id: 'm2', what: 'KV КБ/токен из лога загрузки модели', how: 'Строка llama_kv_cache: size = ... в логе' },
  { id: 'm3', what: 'Prefill и decode на 4k / 16k / 32k', how: 'Прогоны с фиксированным префиксом' },
  { id: 'm4', what: 'VRAM: dedicated vs shared', how: 'Диспетчер задач / rocm-smi / nvidia-smi' },
  { id: 'm5', what: 'RAM: свободно при загруженной модели', how: 'Мониторинг в момент пиковой нагрузки' },
  { id: 'm6', what: 'Retrieval: cold/warm, hit@5 на golden-set', how: 'bench.py, 30–50 вопросов' },
  { id: 'm7', what: 'Restore KV против recompute', how: 'Тайминг /slots/0?action=restore и prefill' },
  { id: 'm8', what: 'Поведение после 10–20 минут простоя', how: 'Наблюдение: парковка/спин-даун диска' },
  { id: 'm9', what: 'SMR-поведение при длительной записи', how: 'Тест записи 10+ минут, график SMART' },
  { id: 'm10', what: 'Совместимость версий Strata / Big RAG / llama.cpp', how: 'Сверка конфигов с --help и docs' },
];

/** Раздел D — блоки ограничений и рисков. */
export const RISK_BLOCKS: RiskBlock[] = [
  {
    id: 'r-impossible',
    title: 'Физически нельзя',
    items: [
      '1M токенов в активном KV: ≈32–190 ГБ KV для 27B — не в 22.4 ГБ и не в 32 ГБ RAM',
      'Декодирование с HDD: внимание читает весь KV на каждый токен; HDD не участвует в горячем пути',
      'Два движка одновременно: VRAM 22.4 ГБ и RAM 32 ГБ не вмещают LM Studio-27B и Strata-Flash вместе (XOR)',
      'Strata-паки на HDD: n-gram таблица читается случайно (~90 IOPS не хватает)',
      '27B в Q6_K вместе с KV и буферами в 22.4 ГБ — не влезает',
      'Unsloth UD-Q4_K_XL Flash-Next в 32 ГБ RAM — не помещается при рабочем столе и эмбеддере',
    ],
  },
  {
    id: 'r-ram',
    title: 'Дефицит RAM',
    items: [
      'mmap-дубликат весов: при mmap ON копия ~0.8–0.9 × веса дублирует VRAM-веса в RAM',
      'Индекс + эмбеддер + page cache конкурируют с процессом движка',
      'Решение: no-mmap, компактный ANN, hot-копия индекса на SSD, мониторинг свободных ≥ 4 ГБ',
    ],
  },
  {
    id: 'r-smr',
    title: 'SMR-диск (ДОПУЩЕНИЕ)',
    items: [
      'Write cliff: через несколько минут мелкой записи скорость падает в десятки раз',
      'Проектировать запись как append-only и редкую: журналы, ночные пакеты, крупные блоки',
      'Квоты и LRU для notes/ и kv-cold; мониторинг SMART; вторая копия корпуса обязательна',
    ],
  },
  {
    id: 'r-vram',
    title: 'VRAM spill и переполнение окна',
    items: [
      'Spill в shared memory: веса/KV уходят в RAM через PCIe — decode падает кратно',
      'Контроль «Выделенная/Общая» в диспетчере задач; цель — 0% shared',
      'Вывод инструментов заполняет окно быстрее текста: лимиты MCP, компакция при 70–72%',
    ],
  },
  {
    id: 'r-ops',
    title: 'Операционные риски',
    items: [
      'Prompt injection из документов: корпус — недоверенный ввод; запись только в notes/, без исполнения команд из данных',
      'Context rot: длинные сессии деградируют — сводки и компакция важнее сырого префикса',
      'Единственная копия корпуса на внешнем HDD: бэкап обязателен',
      'USB-питание и парковка: отключить suspend, фиксировать букву/монтирование, проверять после простоя',
    ],
  },
];

/** Обязательные оговорки UI (§8.3). */
export const DISCLAIMERS: string[] = [
  'Цифры tok/s и TTFT — оценки; замените замерами из раздела E.',
  'Параметры Strata и Big RAG зависят от версии; сверьте с документацией и --help.',
  'Форматирование или удаление диска уничтожает данные — проверяйте букву и путь дважды.',
  'Корпус — единственная копия? Сделайте бэкап перед любыми операциями записи.',
  'Документы — недоверенный ввод; инструменты записи работают только в notes/.',
];
