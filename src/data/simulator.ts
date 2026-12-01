import { KV_QUANT_FACTOR, SIM_PRESETS, type KvQuant } from './models';

/** Формулы Приложения A — текст для UI и экспорта. */
export const FORMULAS: { title: string; body: string }[] = [
  {
    title: 'KV на токен',
    body: `bytes_per_token = kv_kb_per_token_fp16 * 1024 * kv_quant_factor
kv_quant_factor: FP16 = 1.0, Q8_0 ≈ 0.53, Q4_0 ≈ 0.28
kv_total_gb = bytes_per_token * context_tokens / 1e9`,
  },
  {
    title: 'VRAM',
    body: `free_vram = usable_vram - weights_gb - compute_overhead_gb
max_context = floor(free_vram * 1e9 / bytes_per_token)
overflow = max(0, kv_total_gb - free_vram)`,
  },
  {
    title: 'Cold-KV',
    body: `restore_sec = prefix_kv_bytes / (hdd_mb_per_sec * 1e6)
recompute_sec = prefix_tokens / prefill_tok_per_sec
ratio = recompute_sec / restore_sec
enable_cold_kv = ratio >= 2   (эквивалентно restore ≤ 0.5 × recompute, D7)`,
  },
  {
    title: 'Декодирование (потолок по пропускной способности)',
    body: `theoretical_tok_s = memory_bandwidth_gbs / (weights_gb + kv_bytes_read_per_token)
realistic_tok_s = theoretical_tok_s * efficiency (0.5–0.65)
kv_bytes_read_per_token = kv_total_gb  (внимание читает весь KV на токен)`,
  },
  {
    title: 'Декодирование (рабочая оценка: база × штрафы)',
    body: `ctx_penalty = (weights_gb + kv_at_4k) / (weights_gb + kv_total_gb)
spill_penalty = effective_bandwidth / 960
decode ≈ base_tok_s * ctx_penalty * spill_penalty
в режиме naive_hdd_swap: decode = min(выше, hdd_mb_s / (kv_total_gb * 1000))`,
  },
  {
    title: 'TTFT',
    body: `ttft ≈ retrieval_sec + prefill_tokens / prefill_tok_per_sec + queue
retrieval_sec(warm) ≈ embed + ann + cache_hit   (~0.1–0.3 с, ОЦЕНКА)
retrieval_sec(cold) ≈ embed + ann + iops_reads/hdd_iops + chunk_bytes/hdd_speed
prefill_tokens(RAG) ≈ system + k * chunk_tokens   (k ≤ 6, chunk 768)`,
  },
  {
    title: 'Бюджет инструментов',
    body: `tool_budget_tokens ≈ max_result_chars * rounds / chars_per_token
chars_per_token ≈ 2.5–3 для RU/кода (консервативно 3)
лимиты hddrag-mcp: ответ ≤ 8k симв. (64k) / ≤ 16k (200k), k ≤ 6`,
  },
  {
    title: 'RAM',
    body: `ram_used = os_apps + engine + embedder + ann_headers + mmap_duplicate + spill
mmap_duplicate ≈ weights_gb * 0.8–0.9, если mmap ON; ≈ 0.3–0.5 ГБ, если OFF`,
  },
];

/** Константы-допущения симулятора (все — ДОПУЩЕНИЕ/ОЦЕНКА, видны в UI). */
export const SIM_CONSTANTS = {
  usableVram: 22.4,
  memBw: 960,
  ramBwSpill: 70,
  hddIops: 90,
  osApps: 6,
  embedder: 0.15,
  annHeaders: 1.0,
  engineLm: 0.5,
  engineStrata: 17,
  effLow: 0.5,
  effHigh: 0.65,
  charsPerToken: 3,
  kChunks: 6,
  chunkTokens: 768,
  systemTokens: 2048,
  refWindow: 4096,
  mmapOnFactor: 0.85,
  mmapOffGb: 0.4,
  retrievalWarmSec: 0.25,
  queueSec: 0.5,
} as const;

export type SimMode = 'pure_rag' | 'rag_cold_prefix' | 'naive_hdd_swap';

export const SIM_MODES: { id: SimMode; label: string; hint: string }[] = [
  { id: 'pure_rag', label: 'Чистый RAG', hint: 'HDD только в retrieval; decode в VRAM' },
  { id: 'rag_cold_prefix', label: 'RAG + cold-KV', hint: 'Restore префикса на старте (D5/D7)' },
  { id: 'naive_hdd_swap', label: 'Анти-паттерн', hint: 'KV читается с HDD на каждый токен — запрещён' },
];

export interface SimInputs {
  presetId: string;
  weightQuant: string;
  weightsGB: number;
  kvQuant: KvQuant;
  kvKbPerTokenFp16: number;
  window: number;
  corpus: number;
  hddMBs: number;
  prefill: number;
  prefixTokens?: number;
  usableVram: number;
  mode: SimMode;
  noMmap: boolean;
  computeOverheadGB: number;
  retrievalWarm: boolean;
}

export interface SimResult {
  bytesPerToken: number;
  kvPerTokenKB: number;
  kvGB: number;
  freeVram: number;
  maxContext: number;
  overflow: number;
  effectiveWindow: number;
  vramSegments: { label: string; gb: number; cls: string }[];
  ramSegments: { label: string; gb: number; cls: string }[];
  ramUsed: number;
  ramLimit: number;
  decodeLow: number;
  decodeHigh: number;
  ceilingTokS: number;
  naiveTokS: number;
  spillGB: number;
  spillRatio: number;
  ttftSec: number;
  ttftLabel: string;
  restoreSec: number;
  recomputeSec: number;
  ratio: number;
  coldKvViable: boolean;
  hddInDecode: '0%' | 'активен';
  corpusKvGB: number;
  verdicts: { tone: 'ok' | 'warn' | 'bad'; text: string }[];
  warnings: string[];
}

const fmt = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '—');

export function computeSim(i: SimInputs): SimResult {
  const C = SIM_CONSTANTS;
  const preset = SIM_PRESETS.find((p) => p.presetId === i.presetId) ?? SIM_PRESETS[0];
  const factor = KV_QUANT_FACTOR[i.kvQuant];

  // --- KV ---
  const bytesPerToken = Math.max(0, i.kvKbPerTokenFp16) * 1024 * factor;
  const kvGB = (bytesPerToken * i.window) / 1e9;
  const kvAt4k = (bytesPerToken * C.refWindow) / 1e9;
  const corpusKvGB = (bytesPerToken * i.corpus) / 1e9;

  // --- VRAM ---
  const freeVram = i.usableVram - i.weightsGB - i.computeOverheadGB;
  const maxContext = bytesPerToken > 0 ? Math.max(0, Math.floor((freeVram * 1e9) / bytesPerToken)) : 0;
  const overflow = Math.max(0, kvGB - Math.max(0, freeVram));
  const effectiveWindow = Math.min(i.window, maxContext);
  const kvGBEff = (bytesPerToken * effectiveWindow) / 1e9;

  // --- Spill ---
  const spillGB = Math.max(0, i.weightsGB + i.computeOverheadGB - i.usableVram);
  const spillRatio = i.weightsGB > 0 ? Math.min(1, spillGB / i.weightsGB) : 0;
  const effBW = C.memBw * (1 - spillRatio) + C.ramBwSpill * spillRatio;

  // --- Decode ---
  const ceilingTokS = i.weightsGB + kvGBEff > 0 ? effBW / (i.weightsGB + kvGBEff) : 0;
  const ctxPenalty = i.weightsGB + kvAt4k > 0 ? (i.weightsGB + kvAt4k) / (i.weightsGB + kvGBEff) : 1;
  const spillPenalty = effBW / C.memBw;
  const baseLow = preset.baseDecode.low;
  const baseHigh = preset.baseDecode.high;
  let decodeLow = baseLow * ctxPenalty * spillPenalty;
  let decodeHigh = baseHigh * ctxPenalty * spillPenalty;
  const naiveTokS = kvGBEff > 0 ? i.hddMBs / (kvGBEff * 1000) : 0;
  if (i.mode === 'naive_hdd_swap') {
    decodeLow = Math.min(decodeLow, naiveTokS);
    decodeHigh = Math.min(decodeHigh, naiveTokS);
  }

  // --- Cold-KV ---
  const prefixTokens = Math.max(0, Math.min(i.prefixTokens ?? 0, i.window));
  const prefixKvGB = (bytesPerToken * prefixTokens) / 1e9;
  const fullKvRestoreSec = i.hddMBs > 0 ? (kvGBEff * 1e9) / (i.hddMBs * 1e6) : Number.NaN;
  const restoreSec =
    prefixTokens > 0 && i.hddMBs > 0 ? (prefixKvGB * 1e9) / (i.hddMBs * 1e6) : Number.NaN;
  const recomputeSec = prefixTokens > 0 && i.prefill > 0 ? prefixTokens / i.prefill : Number.NaN;
  const ratio =
    Number.isFinite(restoreSec) && Number.isFinite(recomputeSec) && restoreSec > 0
      ? recomputeSec / restoreSec
      : Number.NaN;
  const coldKvViable = Number.isFinite(ratio) && ratio >= 2;

  // --- Retrieval / TTFT ---
  const retrievedTokens = C.kChunks * C.chunkTokens;
  const coldRetrieval =
    0.05 + (40 + 2 * C.kChunks) / C.hddIops + (C.kChunks * C.chunkTokens * 3) / 1000 / i.hddMBs;
  const retrievalSec = i.retrievalWarm ? C.retrievalWarmSec : coldRetrieval;
  const prefillTokens = C.systemTokens + retrievedTokens;
  const prefillSec = i.prefill > 0 ? prefillTokens / i.prefill : 0;

  let ttftSec: number;
  let ttftLabel: string;
  if (i.mode === 'pure_rag') {
    ttftSec = retrievalSec + prefillSec + C.queueSec;
    ttftLabel = 'RAG: retrieval + prefill (system + 6 чанков) + очередь';
  } else if (i.mode === 'rag_cold_prefix') {
    ttftSec = retrievalSec + restoreSec + prefillSec * 0.2 + C.queueSec;
    ttftLabel = 'Cold-prefix: restore KV префикса + retrieval + минимальный prefill';
  } else {
    ttftSec = fullKvRestoreSec + prefillSec + C.queueSec;
    ttftLabel = 'Анти-паттерн: чтение всего KV с HDD перед стартом + prefill';
  }

  // --- RAM ---
  const engineGB = preset.engine === 'strata' ? C.engineStrata : C.engineLm;
  const mmapDuplicate = i.noMmap ? C.mmapOffGb : i.weightsGB * C.mmapOnFactor;
  const ramUsed = C.osApps + engineGB + C.embedder + C.annHeaders + mmapDuplicate + spillGB;
  const ramLimit = 32;

  // --- Сегменты полос ---
  const vramSegments = [
    { label: 'Веса', gb: i.weightsGB, cls: 'bg-sky-500' },
    { label: 'Буфер', gb: i.computeOverheadGB, cls: 'bg-cyan-500/70' },
    { label: `KV ${Math.round(effectiveWindow / 1024)}k`, gb: kvGBEff, cls: 'bg-emerald-500/80' },
    { label: 'Spill', gb: spillGB, cls: 'bg-amber-500' },
  ];
  const ramSegments = [
    { label: 'ОС/приложения', gb: C.osApps, cls: 'bg-slate-500' },
    { label: preset.engine === 'strata' ? 'Эксперты Strata' : 'Движок', gb: engineGB, cls: 'bg-sky-500' },
    { label: 'Эмбеддер+ANN', gb: C.embedder + C.annHeaders, cls: 'bg-cyan-500/70' },
    { label: i.noMmap ? 'mmap (OFF→0.4)' : 'mmap-дубликат', gb: mmapDuplicate, cls: i.noMmap ? 'bg-emerald-600' : 'bg-amber-500' },
    { label: 'Spill', gb: spillGB, cls: 'bg-rose-500' },
  ];

  // --- Вердикты ---
  const verdicts: SimResult['verdicts'] = [];
  const warnings: string[] = [];

  if (i.mode === 'naive_hdd_swap') {
    verdicts.push({
      tone: 'bad',
      text: `АНТИ-ПАТТЕРН: HDD в decode-цикле. Декод ≈ ${fmt(naiveTokS, 2)} tok/s — внимание читает ${fmt(kvGBEff, 1)} ГБ KV с диска на каждый токен. Так не работают.`,
    });
  }
  if (spillGB > 0.01) {
    verdicts.push({
      tone: 'bad',
      text: `Спил в shared memory: ${fmt(spillGB, 2)} ГБ весов/буфера не в VRAM. Эффективная ширина канала падает с 960 до ~${fmt(effBW, 0)} ГБ/с — decode падает кратно. Снизьте квант/окно или выключите конфликтующие процессы GPU.`,
    });
  }
  if (overflow > 0.01) {
    verdicts.push({
      tone: 'bad',
      text: `KV не влезает: запрошенное окно ${i.window.toLocaleString('ru-RU')} требует ${fmt(kvGB, 1)} ГБ, свободно ${fmt(Math.max(0, freeVram), 1)} ГБ. Окно снижено до максимума ${maxContext.toLocaleString('ru-RU')} токенов.`,
    });
  }
  if (preset.native && i.window > preset.native) {
    warnings.push(
      `Окно ${i.window.toLocaleString('ru-RU')} выше нативного ${preset.native.toLocaleString('ru-RU')}: потребуется RoPE scaling — качество НЕ ПРОВЕРЕНО для этой модели.`,
    );
  }
  if (!i.noMmap && mmapDuplicate > 4) {
    verdicts.push({
      tone: 'warn',
      text: `RAM: mmap ON добавляет ${fmt(mmapDuplicate, 1)} ГБ дубликата весов. Включите no-mmap, чтобы вернуть эти гигабайты под page cache и индекс.`,
    });
  }
  if (ramUsed > ramLimit) {
    verdicts.push({
      tone: 'bad',
      text: `RAM переполнена: ${fmt(ramUsed, 1)} из 32 ГБ — OOM неизбежен. Часть идёт в spill (${fmt(spillGB, 1)} ГБ) и mmap (${fmt(mmapDuplicate, 1)} ГБ).`,
    });
  } else if (ramUsed > ramLimit - 4) {
    verdicts.push({
      tone: 'warn',
      text: `RAM на грани: ${fmt(ramUsed, 1)} из 32 ГБ, свободно ${fmt(ramLimit - ramUsed, 1)} ГБ (< 4 ГБ — ниже целевой метрики).`,
    });
  }
  if (i.mode === 'rag_cold_prefix') {
    if (!Number.isFinite(ratio)) {
      verdicts.push({
        tone: 'warn',
        text: 'Cold-KV: задайте префикс > 0 и prefill > 0 — иначе restore и recompute не определены.',
      });
    } else if (coldKvViable) {
      verdicts.push({
        tone: 'ok',
        text: `Cold-KV выгодно: restore ${fmt(restoreSec, 1)} с ≤ 0.5 × recompute ${fmt(recomputeSec, 1)} с (ratio = ${fmt(ratio, 2)} ≥ 2).`,
      });
    } else {
      verdicts.push({
        tone: 'warn',
        text: `Cold-KV на HDD невыгодно: restore ${fmt(restoreSec, 1)} с > 0.5 × recompute ${fmt(recomputeSec, 1)} с (ratio = ${fmt(ratio, 2)} < 2). Используйте prefill или перенесите kv-cold на NVMe (D7).`,
      });
    }
  }
  if (corpusKvGB > Math.max(0, freeVram)) {
    verdicts.push({
      tone: 'ok',
      text: `Весь корпус в KV потребовал бы ${fmt(corpusKvGB, 0)} ГБ — физически невозможно. Отсюда и берётся «1M»: retrieval + сводки, а не KV (D10).`,
    });
  }
  if (verdicts.length === 0) {
    verdicts.push({
      tone: 'ok',
      text: `В пределах рамок: KV ${fmt(kvGB, 1)} ГБ в ${fmt(Math.max(0, freeVram), 1)} ГБ свободных, спил 0%, HDD в decode-цикле не участвует.`,
    });
  }

  if (i.mode === 'naive_hdd_swap') {
    warnings.push('Режим naive_hdd_swap показан для демонстрации катастрофы; в продакшене запрещён.');
  }

  return {
    bytesPerToken,
    kvPerTokenKB: bytesPerToken / 1024,
    kvGB,
    freeVram,
    maxContext,
    overflow,
    effectiveWindow,
    vramSegments,
    ramSegments,
    ramUsed,
    ramLimit,
    decodeLow,
    decodeHigh,
    ceilingTokS,
    naiveTokS,
    spillGB,
    spillRatio,
    ttftSec,
    ttftLabel,
    restoreSec,
    recomputeSec,
    ratio,
    coldKvViable,
    hddInDecode: i.mode === 'naive_hdd_swap' ? 'активен' : '0%',
    corpusKvGB,
    verdicts,
    warnings,
  };
}

export const fmtNum = fmt;
