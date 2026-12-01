import { Section, Card } from '../components/ui/Section';
import { StatusBadge, StatusLegend } from '../components/ui/StatusBadge';
import { Callout } from '../components/ui/Callout';
import { HDD_CARDS, SECTION_INTROS, THESIS, WHERE_IT_LIVES } from '../data/content';
import { DECISIONS } from '../data/decisions';

export function Summary() {
  return (
    <Section id="s00" code="00" title="Резюме и решения" intro={SECTION_INTROS.s00}>
      <div className="border border-sky-500/40 bg-sky-500/5 px-5 py-4">
        <h3 className="font-display text-lg font-bold text-sky-200">{THESIS.headline}</h3>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-fore/90">{THESIS.body}</p>
      </div>

      <StatusLegend />

      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">Что где живёт</h3>
        <div className="overflow-x-auto border border-line bg-surface1">
          <table className="data-table">
            <thead>
              <tr>
                <th>Элемент</th>
                <th>Слой</th>
                <th>Правило</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {WHERE_IT_LIVES.map((w) => (
                <tr key={w.item}>
                  <td className="font-medium">{w.item}</td>
                  <td className="font-mono text-xs text-sky-300">{w.layer}</td>
                  <td className="text-dim">{w.note}</td>
                  <td>
                    <StatusBadge status={w.status} small />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Card title={HDD_CARDS.does.title}>
          <ul className="space-y-2">
            {HDD_CARDS.does.items.map((i) => (
              <li key={i} className="flex gap-2">
                <span className="text-emerald-400">✓</span>
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={HDD_CARDS.doesnt.title}>
          <ul className="space-y-2">
            {HDD_CARDS.doesnt.items.map((i) => (
              <li key={i} className="flex gap-2">
                <span className="text-rose-400">✕</span>
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={HDD_CARDS.xor.title}>
          <ul className="space-y-2">
            {HDD_CARDS.xor.items.map((i) => (
              <li key={i} className="flex gap-2">
                <span className="text-cyan-400">◈</span>
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">
          Decision Register — кратко{' '}
          <a href="#s02" className="ml-1 font-mono text-xs font-normal text-sky-400 underline-offset-2 hover:underline">
            → полный в разделе 02
          </a>
        </h3>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {DECISIONS.map((d) => (
            <a
              key={d.id}
              href="#s02"
              className="flex items-start gap-2 border border-line bg-surface1 px-3 py-2 text-xs transition-colors hover:border-sky-500/40"
            >
              <span className="font-mono font-bold text-sky-300">{d.id}</span>
              <span className="min-w-0 flex-1 text-fore/85">{d.question}</span>
              <StatusBadge status={d.status} small />
            </a>
          ))}
        </div>
      </div>

      <Callout tone="warn" title="Жёсткие физические рамки">
        VRAM 22.4 ГБ и RAM 32 ГБ не вмещают LM Studio-27B и Strata-Flash одновременно — движки переключаются
        (XOR). HDD не участвует в горячем пути декодирования: внимание читает KV на каждый токен. 1M в активном
        KV физически невозможен (≈32–190 ГБ KV для 27B в зависимости от архитектуры).
      </Callout>
    </Section>
  );
}
