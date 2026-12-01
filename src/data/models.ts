import type { ModelProfile } from './types';

/**
 * Приложение B.2 — модели-плейсхолдеры.
 * Размеры весов для Strata-паков — ориентиры; подставьте реальный размер файла пака.
 * KV на токен намеренно не задан: замеряется из лога загрузки (D6).
 */
export const MODELS: ModelProfile[] = [
  {
    id: 'qwen27b',
    name: 'qwen3.8 27b',
    engine: 'lmstudio',
    role: 'Основной аналитик (короткие точные задачи, рассуждения)',
    nativeContext: 32768,
    weightsGB: { Q4_K_M: 16.35, Q5_K_M: 19.1, Q6_K: 22.6, IQ4_XS: 15.4 },
    kvKBPerTokenFp16: undefined,
    recommendedContext: 32768,
    recommendedKvQuant: 'Q8_0',
    notes: [
      'Q4_K_M ≈ 16.2–16.5 ГБ (ОЦЕНКА по классу кванта)',
      'Q6_K не влезает в 22.4 ГБ вместе с KV и буферами — D: не использовать',
      'KV на токен замерить из лога: llama_kv_cache: size = ...',
      'Окно 32k; расширение до 49–64k — только с проверкой качества и RoPE scaling',
    ],
    status: 'estimate',
  },
  {
    id: 'flashnext',
    name: 'qwen3.8 flash next',
    engine: 'strata',
    role: 'Длинная модель: 128k → 200k в активном окне',
    nativeContext: 131072,
    weightsGB: { Q2_0: 17.5, IQ2_XS: 16.5 },
    kvKBPerTokenFp16: undefined,
    recommendedContext: 131072,
    recommendedKvQuant: 'Q8_0',
    notes: [
      'Low-RAM resident: эксперты (~16–18 ГБ RAM) + горячий KV/attention в VRAM',
      'n-gram таблица и паки — только на SSD (ФАКТ: чтение случайное)',
      'Размер пака уточнить по файлу; значения выше — ориентир (ОЦЕНКА)',
      'Бенчмарки Strata на AMD неизвестны: коридор ±50%',
    ],
    status: 'estimate',
  },
  {
    id: 'flashcoder',
    name: 'qwen3.8 flash next coder',
    engine: 'strata',
    role: 'Код: 200k окно, IQ1_M',
    nativeContext: 204800,
    weightsGB: { IQ1_M: 15.0 },
    kvKBPerTokenFp16: undefined,
    recommendedContext: 204800,
    recommendedKvQuant: 'Q8_0',
    notes: [
      'Качество ниже полной Flash-Next (более агрессивный квант)',
      '91.3% SWE-bench — заявление авторов, НЕ ПРОВЕРЕНО для этой сборки',
      'Размер пака замерить; 15.0 ГБ — ориентир (ОЦЕНКА)',
    ],
    status: 'unverified',
  },
  {
    id: 'inkling',
    name: 'run-inkling-2-mini-sq-15',
    engine: 'strata',
    role: 'Саб-агент и сводки, лёгкий вариант, окно 64k',
    nativeContext: 65536,
    weightsGB: { 'SQ-15': 14.35, 'SQ-20': 19.37 },
    kvKBPerTokenFp16: undefined,
    recommendedContext: 65536,
    recommendedKvQuant: 'Q8_0',
    notes: [
      'SQ-15 = 14.35 ГБ, рассчитан на 16 ГБ (ФАКТ по описанию пака)',
      'SQ-20 = 19.37 ГБ — вариант под 24 ГБ VRAM',
    ],
    status: 'fact',
  },
  {
    id: 'nomic',
    name: 'nomic-embed-text-v1.5',
    engine: 'cpu',
    role: 'Эмбеддинги запросов и документов, :1235, ~150 МБ RAM',
    nativeContext: 2048,
    weightsGB: { Q8_0: 0.15 },
    kvKBPerTokenFp16: undefined,
    recommendedContext: 2048,
    recommendedKvQuant: 'FP16',
    notes: [
      'Префиксы строго одинаковы на индексации и на запросе: search_document: / search_query:',
      'Размерность 768; запуск: llama-server --embedding на CPU',
    ],
    status: 'fact',
  },
];

/** Пресеты для симулятора. */
export interface SimPreset {
  presetId: string;
  label: string;
  weightsGB: number;
  weightQuants: string[];
  defaultQuant: string;
  window: number;
  native?: number;
  baseDecode: { low: number; high: number };
  engine: 'lmstudio' | 'strata';
}

export const SIM_PRESETS: SimPreset[] = [
  {
    presetId: 'qwen27b',
    label: 'qwen3.8 27b (LM Studio)',
    weightsGB: 16.35,
    weightQuants: ['Q4_K_M', 'Q5_K_M', 'Q6_K', 'IQ4_XS'],
    defaultQuant: 'Q4_K_M',
    window: 32768,
    native: 32768,
    baseDecode: { low: 24, high: 38 },
    engine: 'lmstudio',
  },
  {
    presetId: 'flashnext',
    label: 'qwen3.8 flash next (Strata)',
    weightsGB: 16.5,
    weightQuants: ['IQ2_XS', 'Q2_0'],
    defaultQuant: 'IQ2_XS',
    window: 131072,
    native: 131072,
    baseDecode: { low: 40, high: 70 },
    engine: 'strata',
  },
  {
    presetId: 'flashcoder',
    label: 'flash next coder (Strata)',
    weightsGB: 15.0,
    weightQuants: ['IQ1_M'],
    defaultQuant: 'IQ1_M',
    window: 204800,
    native: 204800,
    baseDecode: { low: 40, high: 60 },
    engine: 'strata',
  },
  {
    presetId: 'inkling',
    label: 'inkling-2-mini SQ-15 (Strata)',
    weightsGB: 14.35,
    weightQuants: ['SQ-15', 'SQ-20'],
    defaultQuant: 'SQ-15',
    window: 65536,
    native: 65536,
    baseDecode: { low: 45, high: 75 },
    engine: 'strata',
  },
];

export const KV_QUANTS = ['FP16', 'Q8_0', 'Q4_0'] as const;
export type KvQuant = (typeof KV_QUANTS)[number];

/** kv_quant_factor из Приложения A. */
export const KV_QUANT_FACTOR: Record<KvQuant, number> = {
  FP16: 1.0,
  Q8_0: 0.53,
  Q4_0: 0.28,
};
