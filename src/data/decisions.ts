import type { DecisionRecord } from './types';

/** Раздел 3 — Decision Register: единый источник истины. Не переоткрывать без новых данных. */
export const DECISIONS: DecisionRecord[] = [
  {
    id: 'D1',
    question: 'Что такое Strata?',
    decision:
      'Самостоятельный инференс-движок со своим API (:8080), MCP-клиентом и слоями VRAM/RAM/SSD. Не надстройка над LM Studio.',
    rationale: 'Версия A и docs Strata; версия B противоречит и отвергнута',
    status: 'decision',
    supersedes: 'утверждение версии B: «Strata — оркестратор поверх LM Studio»',
  },
  {
    id: 'D2',
    question: 'Может ли Strata использовать LM Studio как backend?',
    decision:
      'Только как отдельный опциональный профиль, если это подтверждено сборкой пользователя. По умолчанию — нет.',
    rationale: 'Нет подтверждения в исходниках',
    status: 'unverified',
  },
  {
    id: 'D3',
    question: 'Big RAG',
    decision: 'Этап 1 — только внутри LM Studio. Для обоих движков — переносимый hddrag-mcp.',
    rationale: 'Плагин Big RAG привязан к LM Studio',
    status: 'decision',
  },
  {
    id: 'D4',
    question: 'Rust-версия Big RAG',
    decision: 'Не утверждать. Если нужна скорость — писать свой retrieval на LanceDB / sqlite-vec / HNSW.',
    rationale: 'Источник не найден',
    status: 'unverified',
  },
  {
    id: 'D5',
    question: 'Флаги холодного KV',
    decision:
      'Только llama-server --slot-save-path + POST /slots/0?action=save|restore. Никаких --cache-disk / --prompt-cache-ro.',
    rationale: 'Проверено по README llama.cpp (tools/server)',
    status: 'decision',
    supersedes: '--cache-disk и --prompt-cache-ro из версии B',
  },
  {
    id: 'D6',
    question: 'KV на токен',
    decision:
      'Не фиксировать константой. Калькулятор принимает КБ/токен; значение берётся из реального лога загрузки.',
    rationale: 'Архитектура 27B неизвестна заранее; 192 МБ/1k — не факт',
    status: 'decision',
  },
  {
    id: 'D7',
    question: 'Когда cold-KV на HDD оправдан',
    decision: 'Только если restore ≤ 0.5 × recompute. Иначе — отключить.',
    rationale: 'Формула версии A; ratio = recompute / restore ≥ 2',
    status: 'decision',
  },
  {
    id: 'D8',
    question: 'Модели на HDD',
    decision:
      'Работать можно только при 100% offload и mmap OFF. Рабочие модели — на SSD; HDD — архив. Strata-паки — только SSD.',
    rationale: 'Docs + issue: случайные чтения н-gram таблицы на HDD невозможны',
    status: 'decision',
  },
  {
    id: 'D9',
    question: 'SMR у WD My Passport',
    decision: 'Считать вероятным, но не утверждать без модели. Запись проектировать append-only и редкую.',
    rationale: 'Обе исходные версии; конкретная модель не проверена',
    status: 'assumption',
  },
  {
    id: 'D10',
    question: 'Что такое «1M»',
    decision: 'Эффективный корпус, доступный через retrieval + сводки, а не размер KV.',
    rationale: '1M в активном KV физически невозможен: ≈32–190 ГБ KV для 27B',
    status: 'decision',
  },
  {
    id: 'D11',
    question: 'Операционная система',
    decision: 'Поддержать Windows 11 и Linux (ROCm). Переключатель в UI, команды не смешивать.',
    rationale: 'Версия B; обе ОС входят в рамки задачи',
    status: 'decision',
  },
  {
    id: 'D12',
    question: 'Симулятор',
    decision: 'Формулы + прозрачные допущения; никаких точных «фактов» без источника.',
    rationale: 'Версия A (формулы) + версия B (UX)',
    status: 'decision',
  },
  {
    id: 'D13',
    question: 'Два движка одновременно',
    decision: 'Запрещено: XOR по VRAM/RAM. Переключение скриптом с освобождением памяти.',
    rationale: '22.4 ГБ VRAM + 32 ГБ RAM не вмещают оба движка',
    status: 'decision',
  },
  {
    id: 'D14',
    question: 'Индекс',
    decision:
      'Гибрид: SQLite FTS5 (BM25) + ANN; слияние через RRF; payload на HDD, заголовки/граф — в RAM.',
    rationale: 'Обе версии; RAM-ограничение на полный векторный индекс',
    status: 'decision',
  },
  {
    id: 'D15',
    question: 'Сводки',
    decision: 'L1 файл → L2 каталог → L3 карта корпуса; ночная пакетная генерация; инкремент по хэшам.',
    rationale: 'Версия A',
    status: 'decision',
  },
  {
    id: 'D16',
    question: 'Экспорт документа',
    decision: 'Один и тот же источник данных для UI и Markdown.',
    rationale: 'Версия B; требование отсутствия дублирования',
    status: 'decision',
  },
];
