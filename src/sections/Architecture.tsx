import { Section } from '../components/ui/Section';
import { Topology } from '../components/Topology';
import { Callout } from '../components/ui/Callout';
import { INGESTION_STEPS, QUERY_PATH_STEPS, SECTION_INTROS } from '../data/content';

export function Architecture() {
  return (
    <Section id="sA" code="A" title="Схема и потоки" intro={SECTION_INTROS.sA}>
      <Topology />

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="border border-line bg-surface1 px-4 py-3.5">
          <h3 className="mb-2 font-display text-sm font-semibold">Ingestion (офлайн)</h3>
          <ol className="space-y-1.5 text-sm leading-relaxed text-fore/85">
            {INGESTION_STEPS.map((s, i) => (
              <li key={s} className="flex gap-2.5">
                <span className="font-mono text-xs text-sky-400">{i + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="border border-line bg-surface1 px-4 py-3.5">
          <h3 className="mb-2 font-display text-sm font-semibold">Query path (подробно)</h3>
          <ol className="space-y-1.5 text-sm leading-relaxed text-fore/85">
            {QUERY_PATH_STEPS.map((s, i) => (
              <li key={s} className="flex gap-2.5">
                <span className="font-mono text-xs text-cyan-400">{i + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <Callout tone="warn" title="Про режимы чтения с диска">
        Никаких утверждений «HDD читается на каждый токен» — кроме явно помеченного анти-паттерна в LAB. Холодный
        KV читается один раз при restore; документы — по требованию инструмента; n-gram Strata на HDD не ставится
        вообще.
      </Callout>
    </Section>
  );
}
