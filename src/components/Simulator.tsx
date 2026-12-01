import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Gauge, HardDrive, XCircle } from 'lucide-react';
import { KV_QUANTS, MODELS, SIM_PRESETS, type KvQuant } from '../data/models';
import { computeSim, fmtNum, FORMULAS, SIM_MODES, type SimInputs, type SimMode } from '../data/simulator';
import { StatusBadge } from './ui/StatusBadge';
import { ToggleGroup } from './ui/Tabs';
import { Callout } from './ui/Callout';

function Field({
  label,
  value,
  onChange,
  unit,
  hint,
  min = 0,
  step,
  badge,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  hint?: string;
  min?: number;
  step?: number;
  badge?: React.ReactNode;
}) {
  const [draft, setDraft] = useState(() => (Number.isFinite(value) ? String(value) : '0'));

  useEffect(() => {
    setDraft((prev) => {
      const n = Number.parseFloat(prev);
      return Number.isFinite(n) && Math.max(min, n) === value
        ? prev
        : String(Number.isFinite(value) ? value : 0);
    });
  }, [value, min]);

  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-dim">
        {label}
        {badge}
      </span>
      <span className="flex items-center border border-line bg-ink focus-within:border-sky-500/60">
        <input
          type="number"
          inputMode="decimal"
          value={draft}
          min={min}
          step={step}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const v = e.target.valueAsNumber;
            if (Number.isFinite(v)) onChange(Math.max(min, v));
          }}
          onBlur={() => {
            if (!Number.isFinite(Number.parseFloat(draft))) onChange(min);
            setDraft(String(Number.isFinite(value) ? value : 0));
          }}
          className="w-full bg-transparent px-2.5 py-1.5 font-mono text-sm text-fore outline-none font-num"
        />
        {unit && <span className="shrink-0 px-2 font-mono text-[11px] whitespace-nowrap text-dim">{unit}</span>}
      </span>
      {hint && <span className="mt-0.5 block text-[10.5px] leading-snug text-dim/80">{hint}</span>}
    </label>
  );
}

function Bar({
  segments,
  max,
  limit,
  limitLabel,
  total,
  warnLabel,
}: {
  segments: { label: string; gb: number; cls: string }[];
  max: number;
  limit?: number;
  limitLabel?: string;
  total: number;
  warnLabel?: string;
}) {
  const safeMax = Math.max(max, total, 0.1);
  const limitPct = limit !== undefined ? Math.min(100, (limit / safeMax) * 100) : undefined;
  const over = limit !== undefined ? Math.max(0, total - limit) : 0;
  return (
    <div>
      <div className="relative h-7 w-full overflow-hidden border border-line bg-ink">
        <div className="flex h-full">
          {segments
            .filter((s) => s.gb > 0.001)
            .map((s) => (
              <div
                key={s.label}
                className={`h-full ${s.cls}`}
                style={{ width: `${Math.min(100, (s.gb / safeMax) * 100)}%` }}
                title={`${s.label}: ${fmtNum(s.gb, 2)} ГБ`}
              />
            ))}
        </div>
        {over > 0 && limitPct !== undefined && (
          <div
            className="absolute inset-y-0 right-0 flex items-center justify-center bg-rose-500/35"
            style={{ left: `${limitPct}%` }}
            title={`Превышение: ${fmtNum(over, 2)} ГБ`}
          >
            <span className="px-1 font-mono text-[10px] font-bold text-rose-200">
              +{fmtNum(over, 1)} ГБ
            </span>
          </div>
        )}
        {limitPct !== undefined && (
          <div className="absolute inset-y-0 w-px bg-fore/70" style={{ left: `${limitPct}%` }}>
            <span className="absolute -top-0.5 left-1 whitespace-nowrap font-mono text-[9px] text-fore/80">
              {limitLabel}
            </span>
          </div>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-dim">
        {segments
          .filter((s) => s.gb > 0.001)
          .map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1">
              <span className={`inline-block h-2 w-2 ${s.cls}`} aria-hidden />
              {s.label} <span className="font-num text-fore/80">{fmtNum(s.gb, 2)} ГБ</span>
            </span>
          ))}
        <span className="ml-auto font-num font-semibold text-fore">
          Σ {fmtNum(total, 2)} ГБ
        </span>
      </div>
      {warnLabel && <div className="mt-1 text-[11px] font-semibold text-rose-300">{warnLabel}</div>}
    </div>
  );
}

function Metric({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'ok' | 'warn' | 'bad';
}) {
  const toneCls =
    tone === 'ok'
      ? 'text-emerald-300'
      : tone === 'warn'
        ? 'text-amber-300'
        : tone === 'bad'
          ? 'text-rose-300'
          : 'text-fore';
  return (
    <div className="border border-line bg-surface1 px-3 py-2.5">
      <div className="text-[10.5px] font-semibold uppercase tracking-wider text-dim">{label}</div>
      <div className={`mt-0.5 font-mono text-lg font-bold leading-tight font-num ${toneCls}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[10.5px] leading-snug text-dim">{sub}</div>}
    </div>
  );
}

export function Simulator() {
  const [presetId, setPresetId] = useState('qwen27b');
  const preset = SIM_PRESETS.find((p) => p.presetId === presetId) ?? SIM_PRESETS[0];
  const [weightQuant, setWeightQuant] = useState(preset.defaultQuant);
  const [weightsGB, setWeightsGB] = useState(preset.weightsGB);
  const [kvQuant, setKvQuant] = useState<KvQuant>('Q8_0');
  const [kvKb, setKvKb] = useState(192);
  const [window_, setWindow] = useState(preset.window);
  const [corpus, setCorpus] = useState(1_000_000);
  const [hddMBs, setHddMBs] = useState(100);
  const [prefill, setPrefill] = useState(450);
  const [prefixTokens, setPrefixTokens] = useState(32768);
  const [usableVram, setUsableVram] = useState(22.4);
  const [mode, setMode] = useState<SimMode>('pure_rag');
  const [noMmap, setNoMmap] = useState(true);
  const [computeGb, setComputeGb] = useState(1.5);
  const [warm, setWarm] = useState(true);

  const r = useMemo(() => {
    const inputs: SimInputs = {
      presetId,
      weightQuant,
      weightsGB,
      kvQuant,
      kvKbPerTokenFp16: kvKb,
      window: window_,
      corpus,
      hddMBs,
      prefill,
      prefixTokens,
      usableVram,
      mode,
      noMmap,
      computeOverheadGB: computeGb,
      retrievalWarm: warm,
    };
    return computeSim(inputs);
  }, [
    presetId,
    weightQuant,
    weightsGB,
    kvQuant,
    kvKb,
    window_,
    corpus,
    hddMBs,
    prefill,
    prefixTokens,
    usableVram,
    mode,
    noMmap,
    computeGb,
    warm,
  ]);
  // preset switch
  const switchPreset = (id: string) => {
    const p = SIM_PRESETS.find((x) => x.presetId === id);
    if (!p) return;
    setPresetId(id);
    setWeightQuant(p.defaultQuant);
    setWeightsGB(p.weightsGB);
    setWindow(p.window);
  };

  const vramTotal = r.vramSegments.reduce((a, s) => a + s.gb, 0);
  const ramTotal = r.ramUsed;

  return (
    <div className="space-y-5">
      {/* Режим */}
      <div className="grid gap-2 sm:grid-cols-3">
        {SIM_MODES.map((m) => {
          const active = mode === m.id;
          const danger = m.id === 'naive_hdd_swap';
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              aria-pressed={active}
              className={`border px-3 py-2.5 text-left transition-colors ${
                active
                  ? danger
                    ? 'border-rose-500/60 bg-rose-500/15'
                    : 'border-sky-500/60 bg-sky-500/15'
                  : 'border-line bg-surface1 hover:border-dim/40'
              }`}
            >
              <div
                className={`font-mono text-xs font-bold ${
                  active ? (danger ? 'text-rose-300' : 'text-sky-300') : 'text-fore'
                }`}
              >
                {m.label}
              </div>
              <div className="mt-0.5 text-[11px] leading-snug text-dim">{m.hint}</div>
            </button>
          );
        })}
      </div>

      {/* Входы */}
      <div className="border border-line bg-surface1">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <span className="font-display text-sm font-semibold">Входы</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={presetId}
              onChange={(e) => switchPreset(e.target.value)}
              aria-label="Пресет модели"
              className="border border-line bg-ink px-2 py-1.5 font-mono text-xs text-fore outline-none"
            >
              {SIM_PRESETS.map((p) => (
                <option key={p.presetId} value={p.presetId}>
                  {p.label}
                </option>
              ))}
            </select>
            <ToggleGroup
              value={kvQuant}
              options={KV_QUANTS.map((k) => ({ id: k, label: `KV ${k}` }))}
              onChange={(k) => setKvQuant(k)}
              ariaLabel="Квант KV"
            />
            <ToggleGroup
              value={warm ? 'warm' : 'cold'}
              options={[
                { id: 'warm', label: 'retrieval warm' },
                { id: 'cold', label: 'retrieval cold' },
              ]}
              onChange={(v) => setWarm(v === 'warm')}
              ariaLabel="Состояние retrieval"
            />
          </div>
        </div>
        <div className="grid gap-4 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-dim">
              Квант весов
            </span>
            <select
              value={weightQuant}
              onChange={(e) => {
                const q = e.target.value;
                setWeightQuant(q);
                const size = MODELS.find((m) => m.id === presetId)?.weightsGB[q];
                setWeightsGB(size ?? preset.weightsGB);
              }}
              className="w-full border border-line bg-ink px-2.5 py-1.5 font-mono text-sm text-fore outline-none"
            >
              {preset.weightQuants.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </label>
          <Field label="Веса" value={weightsGB} onChange={setWeightsGB} unit="ГБ" step={0.1} hint="по умолчанию из пресета" />
          <Field
            label="KV при FP16"
            value={kvKb}
            onChange={setKvKb}
            unit="КБ/ток"
            hint="плейсхолдер — замерьте llama_kv_cache: size = ... (D6)"
            badge={<StatusBadge status="assumption" small />}
          />
          <Field label="Compute-буфер" value={computeGb} onChange={setComputeGb} unit="ГБ" step={0.1} />
          <Field label="Окно L1" value={window_} onChange={setWindow} unit="ток." step={1024} />
          <Field label="Эффективный корпус" value={corpus} onChange={setCorpus} unit="ток." step={64000} />
          <Field label="Скорость HDD" value={hddMBs} onChange={setHddMBs} unit="МБ/с" step={5} min={1} />
          <Field label="Prefill" value={prefill} onChange={setPrefill} unit="ток/с" step={10} />
          <Field
            label="Префикс cold-KV"
            value={prefixTokens}
            onChange={setPrefixTokens}
            unit="ток."
            step={1024}
            hint="сколько токенов префикса восстанавливать; для расчёта ratio задайте > 0"
          />
          <Field label="Доступная VRAM" value={usableVram} onChange={setUsableVram} unit="ГБ" step={0.1} />
          <label className="flex items-end pb-1">
            <span className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-fore">
              <input
                type="checkbox"
                checked={noMmap}
                onChange={(e) => setNoMmap(e.target.checked)}
                className="h-4 w-4 accent-sky-500"
              />
              no-mmap
              <span className="text-[10.5px] whitespace-normal text-dim">(- веса не дублируются в RAM)</span>
            </span>
          </label>
        </div>
      </div>

      {/* Выходы */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="KV на токен"
          value={`${fmtNum(r.kvPerTokenKB, 1)} КБ`}
          sub={`${kvQuant} × ${kvKb} КБ/ток FP16`}
        />
        <Metric
          label="KV активного окна"
          value={`${fmtNum(r.kvGB, 2)} ГБ`}
          sub={`${window_.toLocaleString('ru-RU')} токенов`}
          tone={r.overflow > 0 ? 'bad' : 'neutral'}
        />
        <Metric
          label="Свободно VRAM"
          value={`${fmtNum(r.freeVram, 2)} ГБ`}
          sub={`после весов ${fmtNum(weightsGB, 2)} и буфера ${fmtNum(computeGb, 2)}`}
          tone={r.freeVram < 0 ? 'bad' : r.freeVram < 1 ? 'warn' : 'ok'}
        />
        <Metric
          label="Макс. контекст"
          value={r.maxContext.toLocaleString('ru-RU')}
          sub="токенов в свободной VRAM"
          tone={r.maxContext < window_ ? 'warn' : 'neutral'}
        />
        <Metric
          label="Декод (оценка)"
          value={`${fmtNum(r.decodeLow, 1)}–${fmtNum(r.decodeHigh, 1)}`}
          sub={`tok/s · потолок по BW: ${fmtNum(r.ceilingTokS, 1)}`}
          tone={mode === 'naive_hdd_swap' ? 'bad' : r.decodeHigh < 10 ? 'warn' : 'ok'}
        />
        <Metric
          label="TTFT"
          value={`${fmtNum(r.ttftSec, 1)} с`}
          sub={r.ttftLabel}
          tone={!Number.isFinite(r.ttftSec) ? 'neutral' : r.ttftSec > 40 ? 'bad' : r.ttftSec > 15 ? 'warn' : 'ok'}
        />
        <Metric
          label="Restore vs recompute"
          value={`${fmtNum(r.restoreSec, 1)} с / ${fmtNum(r.recomputeSec, 1)} с`}
          sub={
            Number.isFinite(r.ratio)
              ? `ratio = ${fmtNum(r.ratio, 2)} ${r.coldKvViable ? '≥ 2 → можно включать' : '< 2 → невыгодно'}`
              : 'задайте префикс > 0 и prefill > 0'
          }
          tone={
            mode === 'rag_cold_prefix'
              ? Number.isFinite(r.ratio)
                ? r.coldKvViable
                  ? 'ok'
                  : 'warn'
                : 'neutral'
              : 'neutral'
          }
        />
        <Metric
          label="HDD в decode-цикле"
          value={r.hddInDecode}
          sub={mode === 'naive_hdd_swap' ? 'внимание читает KV с диска' : 'не участвует (правило L3)'}
          tone={mode === 'naive_hdd_swap' ? 'bad' : 'ok'}
        />
      </div>

      {/* Полосы */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="border border-line bg-surface1 px-4 py-4">
          <div className="mb-2.5 flex items-center gap-2">
            <Gauge className="h-4 w-4 text-sky-400" aria-hidden />
            <span className="font-display text-sm font-semibold">VRAM — лимит {fmtNum(usableVram, 1)} ГБ</span>
            {r.spillGB > 0.01 && (
              <span className="ml-auto border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                SPILL {fmtNum(r.spillGB, 2)} ГБ
              </span>
            )}
          </div>
          <Bar
            segments={r.vramSegments}
            max={Math.max(usableVram, vramTotal)}
            limit={usableVram}
            limitLabel={`лимит ${fmtNum(usableVram, 1)}`}
            total={vramTotal}
            warnLabel={r.overflow > 0 ? `KV переполняет VRAM на ${fmtNum(r.overflow, 2)} ГБ — окно снижено до ${r.maxContext.toLocaleString('ru-RU')}` : undefined}
          />
        </div>
        <div className="border border-line bg-surface1 px-4 py-4">
          <div className="mb-2.5 flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" aria-hidden />
            <span className="font-display text-sm font-semibold">RAM — 32 ГБ</span>
            <span
              className={`ml-auto font-mono text-[11px] font-bold ${
                ramTotal > 32 ? 'text-rose-300' : ramTotal > 28 ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              занято {fmtNum(ramTotal, 1)} · свободно {fmtNum(Math.max(0, 32 - ramTotal), 1)} ГБ
            </span>
          </div>
          <Bar
            segments={r.ramSegments}
            max={32}
            limit={28}
            limitLabel="цель ≥4 ГБ свободно"
            total={ramTotal}
            warnLabel={
              ramTotal > 32
                ? 'RAM переполнена — OOM. Часть идёт в spill/mmap: включите no-mmap.'
                : undefined
            }
          />
        </div>
      </div>

      {/* Вердикты */}
      <div className="space-y-2">
        {r.verdicts.map((v, i) => {
          const Icon = v.tone === 'ok' ? CheckCircle2 : v.tone === 'warn' ? AlertTriangle : XCircle;
          const cls =
            v.tone === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
              : v.tone === 'warn'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-100';
          return (
            <div key={i} className={`flex gap-2.5 border px-4 py-3 text-sm leading-relaxed ${cls}`}>
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{v.text}</span>
            </div>
          );
        })}
        {r.warnings.map((w) => (
          <div
            key={w}
            className="flex gap-2.5 border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed text-amber-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{w}</span>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 border border-line bg-surface1 px-4 py-3 text-sm">
          <HardDrive className="h-4 w-4 text-dim" aria-hidden />
          <span className="text-dim">
            Весь корпус в KV потребовал бы{' '}
            <span className="font-num font-bold text-fore">{fmtNum(r.corpusKvGB, 0)} ГБ</span> — «1M» живёт в
            retrieval + сводках, не в KV (D10).
          </span>
        </div>
      </div>

      {/* Формулы */}
      <details className="group border border-line bg-surface1">
        <summary className="cursor-pointer list-none px-4 py-3 font-display text-sm font-semibold text-fore select-none">
          <span className="mr-2 text-dim group-open:rotate-90 inline-block transition-transform">▸</span>
          Формулы расчёта (Приложение A) — не скрыты
        </summary>
        <div className="grid gap-4 border-t border-line px-4 py-4 md:grid-cols-2">
          {FORMULAS.map((f) => (
            <div key={f.title}>
              <div className="mb-1 text-xs font-semibold text-sky-300">{f.title}</div>
              <pre className="overflow-x-auto border border-line bg-ink px-3 py-2 font-mono text-[11.5px] leading-relaxed text-fore/90">
                {f.body}
              </pre>
            </div>
          ))}
        </div>
      </details>

      <Callout tone="info" title="Статус чисел симулятора">
        Все значения декода и TTFT — <strong>ОЦЕНКА</strong> при допущениях efficiency 0.5–0.65, hdd_iops ≈ 90,
        engine RAM 17 ГБ для Strata. Замените их замерами из раздела E: KV КБ/токен, prefill/decode на 4k/16k/32k,
        restore против recompute.
      </Callout>
    </div>
  );
}
