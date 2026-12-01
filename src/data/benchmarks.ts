import type { BottleneckRow, BenchmarkRow, MetricRow } from './types';

/** Приложение B.4 — коридоры производительности. Все значения ОЦЕНКА. */
export const BENCHMARKS: BenchmarkRow[] = [
  {
    effectiveContext: '64k',
    activeVramTokens: '≤32k',
    decodeTokSec: '27B: 24–38 · Flash: 45–75',
    ttftRag: '2–18 с',
    ttftRaw: '0.5–4 мин',
    ttftColdRestore: 'см. симулятор: restore vs recompute',
    vramUsed: 'веса 16.35 + KV q8_0 32k ≈ 3.3 = 19.7 ГБ; + буфер ≈ 21.2 ГБ',
    verdict: 'Рабочий режим; сырой префикс в пределах окна',
    status: 'estimate',
  },
  {
    effectiveContext: '128k',
    activeVramTokens: '≤32k (27B) / ≤128k (Flash)',
    decodeTokSec: '27B: 24–38 · Flash: 40–70',
    ttftRag: '2–20 с',
    ttftRaw: '1–3 мин / OOM на 27B',
    ttftColdRestore: 'выгодно только при ratio ≥ 2',
    vramUsed: '27B: прежний; Flash: внимание + горячий KV',
    verdict: 'Flash лучше по окну; 27B требует RAG',
    status: 'estimate',
  },
  {
    effectiveContext: '256k',
    activeVramTokens: '≤32k',
    decodeTokSec: '27B: 24–38 · Flash: 40–60',
    ttftRag: '2–25 с',
    ttftRaw: 'невозможно / OOM',
    ttftColdRestore: 'restore обычно проигрывает prefill на HDD',
    vramUsed: 'окно не растёт — растёт корпус',
    verdict: 'Сводки L1–L3 обязательны',
    status: 'estimate',
  },
  {
    effectiveContext: '1M',
    activeVramTokens: '≤32k',
    decodeTokSec: '27B: 24–38 · Flash: 40–60',
    ttftRag: '2–30 с',
    ttftRaw: 'физически невозможно',
    ttftColdRestore: 'анти-паттерн: не использовать',
    vramUsed: 'не зависит от размера корпуса',
    verdict: 'Только гибридный RAG + иерархические сводки',
    status: 'estimate',
  },
];

/** Раздел C — узкие места HDD. */
export const HDD_BOTTLENECKS: BottleneckRow[] = [
  {
    operation: 'Загрузка модели 16.35 ГБ с HDD',
    cost: '~155–190 с при 85–115 МБ/с (ОЦЕНКА)',
    risk: 'Долгий cold-start; парковка диска удлиняет первый read',
    mitigation: 'Рабочие модели на SSD; с HDD — только при 100% offload и mmap OFF',
    status: 'estimate',
  },
  {
    operation: 'Индексация корпуса (запись эмбеддингов)',
    cost: 'Последовательная запись блоками по 5–10 тыс. чанков',
    risk: 'SMR write cliff при мелких частых записях',
    mitigation: 'Append-only журнал, большие блоки, ночное окно, редкие пересборки',
    status: 'decision',
  },
  {
    operation: 'Retrieval cold (чтение чанков с HDD)',
    cost: 'k ≤ 6 случайных чтений: ~90 IOPS → десятки мс на чтение + передача (ОЦЕНКА)',
    risk: 'TTFT растёт; антивирус сканирует индекс',
    mitigation: 'Hot-копия индекса на SSD, исключения Defender/антивируса, page cache',
    status: 'estimate',
  },
  {
    operation: 'Retrieval warm (page cache)',
    cost: '≤ 0.3 с (целевая метрика)',
    risk: 'Индекс не влезает в page cache → уходит на диск',
    mitigation: 'Компактный ANN в RAM, hot-копия, ограничение payload',
    status: 'estimate',
  },
  {
    operation: 'Restore cold-KV с HDD',
    cost: 'prefix_kv_bytes / скорость HDD (формула в LAB)',
    risk: 'На HDD почти всегда ≥ recompute; невыгодно (D7)',
    mitigation: 'Включать только при ratio ≥ 2; иначе NVMe или выключить',
    status: 'decision',
  },
  {
    operation: 'Активное чтение KV с HDD на каждый токен (анти-паттерн)',
    cost: 'kv_total_gb × 1000 / hdd_mb_s секунд на токен → единицы tok/s',
    risk: 'Катастрофически низкая скорость декодирования; USB latency',
    mitigation: 'ЗАПРЕЩЕНО. KV только в VRAM; HDD не участвует в decode-цикле',
    status: 'decision',
  },
];

/** Целевые метрики приёмки (§5.2 C / E.3). */
export const TARGET_METRICS: MetricRow[] = [
  { metric: 'TTFT p50 (RAG-запрос)', target: '≤ 15 с', how: 'Лог сервера / скрипт bench.py, 30 запросов', status: 'estimate' },
  { metric: 'TTFT p95', target: '≤ 40 с', how: 'Тот же прогон, перцентиль 95', status: 'estimate' },
  { metric: 'Decode 27B', target: '≥ 24 tok/s', how: 'Замер на 4k/16k/32k контексте', status: 'estimate' },
  { metric: 'Decode Flash-Next', target: '≥ 40 tok/s', how: 'Замер Strata на 16k', status: 'estimate' },
  { metric: 'Prefill 27B', target: '≥ 450 ток/с', how: 'Прогон префикса 4k токенов', status: 'estimate' },
  { metric: 'Prefill Flash', target: '≥ 1000 ток/с', how: 'Прогон префикса 4k токенов', status: 'estimate' },
  { metric: 'Качество retrieval', target: 'hit@5 ≥ 0.8 (этап 2: ≥ 0.7)', how: 'Golden-set 30–50 вопросов', status: 'decision' },
  { metric: 'Retrieval warm / cold', target: '≤ 0.3 с / ≤ 3 с', how: 'Замер до и после прогрева page cache', status: 'estimate' },
  { metric: 'Доля tool-токенов', target: '≤ 30% контекста', how: 'Подсчёт символов результатов / 3', status: 'estimate' },
  { metric: 'Restore vs recompute', target: 'restore ≤ 0.5 × prefill', how: 'Симулятор + реальный замер restore', status: 'decision' },
  { metric: 'HDD avg read latency', target: '≤ 25 мс', how: 'CrystalDiskMark / winsat disk / fio', status: 'estimate' },
  { metric: 'VRAM shared (spill)', target: '≈ 0%', how: 'Диспетчер задач: Выделенная vs Общая', status: 'decision' },
  { metric: 'Свободная RAM', target: '≥ 4 ГБ под нагрузкой', how: 'Мониторинг при загруженном движке', status: 'estimate' },
];
