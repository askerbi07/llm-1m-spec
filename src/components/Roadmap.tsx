import { useEffect, useState } from 'react';
import { Check, RotateCcw, Target } from 'lucide-react';
import { FAILURES, ROADMAP } from '../data/roadmap';
import { TARGET_METRICS } from '../data/benchmarks';
import { MEASUREMENTS } from '../data/alternatives';

const STORAGE_KEY = 'spec-llm-1m-hdd-checklist-v3';

function loadState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function Roadmap() {
  const [state, setState] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setState(loadState());
  }, []);

  const toggle = (key: string) => {
    setState((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const reset = () => {
    setState({});
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  const totalSteps = ROADMAP.reduce((a, p) => a + p.steps.length, 0);
  const doneSteps = Object.values(state).filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Общий прогресс */}
      <div className="flex flex-wrap items-center gap-4 border border-line bg-surface1 px-4 py-3">
        <div className="flex items-center gap-2 font-display text-sm font-semibold">
          Общий прогресс
          <span className="font-mono text-sky-300 font-num">
            {doneSteps}/{totalSteps}
          </span>
        </div>
        <div className="h-2 min-w-40 flex-1 overflow-hidden border border-line bg-ink">
          <div
            className="h-full bg-gradient-to-r from-sky-600 to-emerald-500 transition-all"
            style={{ width: `${totalSteps ? (doneSteps / totalSteps) * 100 : 0}%` }}
          />
        </div>
        <button
          type="button"
          onClick={reset}
          className="no-print inline-flex items-center gap-1.5 border border-line bg-surface2 px-2.5 py-1.5 font-mono text-[11px] text-dim hover:text-rose-300 hover:border-rose-500/40"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          сбросить прогресс
        </button>
      </div>

      {/* Этапы */}
      <div className="grid gap-4 xl:grid-cols-2">
        {ROADMAP.map((phase, pi) => {
          const phaseDone = phase.steps.filter((_, si) => state[`${phase.id}-${si}`]).length;
          const complete = phaseDone === phase.steps.length;
          return (
            <div
              key={phase.id}
              className={`border bg-surface1 ${complete ? 'border-emerald-500/40' : 'border-line'}`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-sky-300">
                      {pi + 1}/4 · {phase.duration}
                    </span>
                    {complete && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-300">
                        <Check className="h-3 w-3" /> ГОТОВО
                      </span>
                    )}
                  </div>
                  <h3 className="mt-0.5 font-display text-sm font-bold text-fore">{phase.title}</h3>
                </div>
                <span className="shrink-0 border border-line bg-ink px-2 py-1 font-mono text-[11px] font-num text-dim">
                  {phaseDone}/{phase.steps.length}
                </span>
              </div>

              <div className="px-4 py-3 text-sm leading-relaxed text-dim">
                <span className="font-semibold text-fore/90">Цель:</span> {phase.goal}
              </div>

              <ul className="space-y-1 px-4 pb-3">
                {phase.steps.map((step, si) => {
                  const key = `${phase.id}-${si}`;
                  const done = !!state[key];
                  return (
                    <li key={key}>
                      <label
                        className={`flex cursor-pointer items-start gap-2.5 border px-2.5 py-2 text-sm transition-colors ${
                          done
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100/90'
                            : 'border-transparent text-fore/90 hover:border-line hover:bg-ink/60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggle(key)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-500"
                        />
                        <span className={done ? 'line-through opacity-80' : ''}>
                          <span className="mr-1.5 font-mono text-[11px] text-dim">{si + 1}.</span>
                          {step}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>

              <div className="flex gap-2 border-t border-line bg-sky-500/5 px-4 py-2.5 text-xs leading-relaxed">
                <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden />
                <span>
                  <span className="font-semibold text-sky-300">Приёмка:</span>{' '}
                  <span className="text-fore/85">{phase.acceptance}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Метрики */}
      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">Таблица метрик приёмки</h3>
        <div className="overflow-x-auto border border-line bg-surface1">
          <table className="data-table">
            <thead>
              <tr>
                <th>Метрика</th>
                <th>Цель</th>
                <th>Как измерить</th>
              </tr>
            </thead>
            <tbody>
              {TARGET_METRICS.map((m) => (
                <tr key={m.metric}>
                  <td>{m.metric}</td>
                  <td className="font-mono font-semibold text-emerald-300 font-num">{m.target}</td>
                  <td className="text-dim">{m.how}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Точки отказа */}
      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">
          Карта точек отказа ({FAILURES.length})
        </h3>
        <div className="overflow-x-auto border border-line bg-surface1">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Точка</th>
                <th>Симптом</th>
                <th>Диагностика</th>
                <th>Исправление</th>
              </tr>
            </thead>
            <tbody>
              {FAILURES.map((f) => (
                <tr key={f.id}>
                  <td className="font-mono text-dim">{f.id.replace('f', '')}</td>
                  <td className="font-semibold">{f.point}</td>
                  <td className="text-dim">{f.symptom}</td>
                  <td className="text-dim">{f.diagnosis}</td>
                  <td className="text-fore/85">{f.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Замеры */}
      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">
          Обязательные замеры (Приложение D)
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {MEASUREMENTS.map((m) => (
            <div key={m.id} className="border border-line bg-surface1 px-3.5 py-2.5">
              <div className="text-sm font-semibold text-fore">{m.what}</div>
              <div className="mt-0.5 font-mono text-[11.5px] text-dim">{m.how}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
