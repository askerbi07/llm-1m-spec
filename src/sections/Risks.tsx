import { Section } from '../components/ui/Section';
import { Callout } from '../components/ui/Callout';
import { DISCLAIMERS, RISK_BLOCKS } from '../data/alternatives';
import { SECTION_INTROS } from '../data/content';

const ICONS: Record<string, string> = {
  'r-impossible': '⛔',
  'r-ram': '🧠',
  'r-smr': '💾',
  'r-vram': '🎮',
  'r-ops': '🛡',
};

export function Risks() {
  return (
    <Section id="sD" code="D" title="Ограничения и риски" intro={SECTION_INTROS.sD}>
      <div className="grid gap-4 lg:grid-cols-2">
        {RISK_BLOCKS.map((block) => (
          <div
            key={block.id}
            className={`border bg-surface1 ${
              block.id === 'r-impossible' ? 'border-rose-500/40' : 'border-line'
            }`}
          >
            <div
              className={`flex items-center gap-2 border-b px-4 py-3 font-display text-sm font-bold ${
                block.id === 'r-impossible'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  : 'border-line text-fore'
              }`}
            >
              <span aria-hidden>{ICONS[block.id]}</span>
              {block.title}
            </div>
            <ul className="space-y-2 px-4 py-3.5 text-sm leading-relaxed">
              {block.items.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span className={block.id === 'r-impossible' ? 'text-rose-400' : 'text-amber-400'}>
                    {block.id === 'r-impossible' ? '✕' : '⚠'}
                  </span>
                  <span className="text-fore/90">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Callout tone="danger" title="Обязательные оговорки (§8.3)">
        <ul className="mt-1 space-y-1">
          {DISCLAIMERS.map((d) => (
            <li key={d}>• {d}</li>
          ))}
        </ul>
      </Callout>
    </Section>
  );
}
