import { Section } from '../components/ui/Section';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ALTERNATIVES, SOURCES } from '../data/alternatives';
import { SECTION_INTROS } from '../data/content';
import { MarkdownExporter } from '../components/layout/MarkdownExporter';

export function Alternatives() {
  return (
    <Section id="sF" code="F" title="Альтернативы и источники" intro={SECTION_INTROS.sF}>
      <div className="overflow-x-auto border border-line bg-surface1">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Изменение</th>
              <th>Эффект</th>
              <th>Детали</th>
              <th>Оговорка</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {ALTERNATIVES.map((a) => (
              <tr key={a.rank}>
                <td className="font-mono font-bold text-sky-300">{a.rank}</td>
                <td className="font-semibold">{a.title}</td>
                <td className="text-fore/85">{a.impact}</td>
                <td className="text-dim">{a.details}</td>
                <td className="text-dim">{a.caveat ?? '—'}</td>
                <td>
                  <StatusBadge status={a.status} small />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">Источники (Приложение C)</h3>
        <div className="grid gap-2.5 md:grid-cols-2">
          {SOURCES.map((s) => (
            <div key={s.id} className="border border-line bg-surface1 px-4 py-3">
              <div className="font-semibold text-fore">{s.name}</div>
              <div className="mt-0.5 font-mono text-[11.5px] text-sky-400">{s.location}</div>
              <div className="mt-1 text-xs leading-relaxed text-dim">{s.note}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-dim">
          Если источник недоступен на момент сборки — статус «НЕ ПРОВЕРЕНО», не выдумывать.
        </p>
      </div>

      <MarkdownExporter />
    </Section>
  );
}
