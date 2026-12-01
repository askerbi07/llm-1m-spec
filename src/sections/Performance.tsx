import { Section } from '../components/ui/Section';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Callout } from '../components/ui/Callout';
import { BENCHMARKS, HDD_BOTTLENECKS, TARGET_METRICS } from '../data/benchmarks';
import { FORMULAS } from '../data/simulator';
import { SECTION_INTROS } from '../data/content';

export function Performance() {
  return (
    <Section id="sC" code="C" title="Производительность" intro={SECTION_INTROS.sC}>
      <div className="overflow-x-auto border border-line bg-surface1">
        <table className="data-table">
          <thead>
            <tr>
              <th>Эфф. контекст</th>
              <th>Активное окно</th>
              <th>Decode</th>
              <th>TTFT RAG</th>
              <th>TTFT сырой</th>
              <th>Cold-KV</th>
              <th>VRAM</th>
              <th>Комментарий</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {BENCHMARKS.map((b) => (
              <tr key={b.effectiveContext}>
                <td className="font-mono font-bold text-sky-300">{b.effectiveContext}</td>
                <td className="font-mono text-xs font-num">{b.activeVramTokens}</td>
                <td className="font-mono text-xs font-num">{b.decodeTokSec}</td>
                <td className="font-mono text-xs font-num">{b.ttftRag}</td>
                <td className="font-mono text-xs font-num">{b.ttftRaw}</td>
                <td className="text-xs text-dim">{b.ttftColdRestore}</td>
                <td className="text-xs text-dim">{b.vramUsed}</td>
                <td className="text-dim">{b.verdict}</td>
                <td>
                  <StatusBadge status={b.status} small />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Callout tone="info" title="Все числа выше — ОЦЕНКА">
        Зависят от backend, кванта KV и условий замера. На AMD бенчмарки Strata неизвестны: коридор ±50%.
        После замеров (Приложение D) подставьте фактические значения и сдвиньте статус на ФАКТ.
      </Callout>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-2.5 font-display text-sm font-semibold">Формулы (Приложение A)</h3>
          <div className="space-y-3">
            {FORMULAS.map((f) => (
              <div key={f.title} className="border border-line bg-surface1">
                <div className="border-b border-line px-3 py-2 text-xs font-semibold text-sky-300">
                  {f.title}
                </div>
                <pre className="overflow-x-auto px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-fore/85">
                  {f.body}
                </pre>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="mb-2.5 font-display text-sm font-semibold">Узкие места HDD</h3>
            <div className="overflow-x-auto border border-line bg-surface1">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Операция</th>
                    <th>Цена</th>
                    <th>Риск</th>
                    <th>Митигация</th>
                    <th>Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {HDD_BOTTLENECKS.map((b) => (
                    <tr key={b.operation}>
                      <td className="font-medium">{b.operation}</td>
                      <td className="text-dim">{b.cost}</td>
                      <td className="text-dim">{b.risk}</td>
                      <td className="text-fore/85">{b.mitigation}</td>
                      <td>
                        <StatusBadge status={b.status} small />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 font-display text-sm font-semibold">Сравнение режимов</h3>
            <div className="space-y-2">
              <div className="border border-emerald-500/40 bg-emerald-500/5 px-3.5 py-2.5 text-sm">
                <span className="font-semibold text-emerald-300">Чистый RAG — HDD в decode: 0%.</span>{' '}
                <span className="text-fore/85">
                  HDD участвует только в retrieval; decode идёт в VRAM. Рабочий режим по умолчанию.
                </span>
              </div>
              <div className="border border-sky-500/40 bg-sky-500/5 px-3.5 py-2.5 text-sm">
                <span className="font-semibold text-sky-300">RAG + cold-KV — HDD в decode: 0%.</span>{' '}
                <span className="text-fore/85">
                  Плюс restore префикса на старте; включать только при restore ≤ 0.5 × recompute (D7).
                </span>
              </div>
              <div className="border border-rose-500/40 bg-rose-500/5 px-3.5 py-2.5 text-sm">
                <span className="font-semibold text-rose-300">Анти-паттерн — HDD в decode: активен.</span>{' '}
                <span className="text-fore/85">
                  По-токенного свопа KV с диска: внимание читает весь KV на токен → единицы tok/s. Запрещено.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">Целевые метрики</h3>
        <div className="overflow-x-auto border border-line bg-surface1">
          <table className="data-table">
            <thead>
              <tr>
                <th>Метрика</th>
                <th>Цель</th>
                <th>Как измерить</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {TARGET_METRICS.map((m) => (
                <tr key={m.metric}>
                  <td>{m.metric}</td>
                  <td className="font-mono font-semibold text-emerald-300 font-num">{m.target}</td>
                  <td className="text-dim">{m.how}</td>
                  <td>
                    <StatusBadge status={m.status} small />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Section>
  );
}
