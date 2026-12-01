import { Section } from '../components/ui/Section';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Callout } from '../components/ui/Callout';
import { QUESTIONS } from '../data/questions';
import { SECTION_INTROS } from '../data/content';

export function Questions() {
  return (
    <Section id="s01" code="01" title="Вопросы и допущения" intro={SECTION_INTROS.s01}>
      <Callout tone="info">
        Ответы на вопросы ниже <strong>не блокируют проектирование</strong>: каждое допущение уже принято и
        помечено статусом. Если ваш ответ отличается — поправьте соответствующий блок конфигов и пересчитайте
        симулятор.
      </Callout>

      <div className="grid gap-3 lg:grid-cols-2">
        {QUESTIONS.map((q) => (
          <div key={q.id} className="border border-line bg-surface1">
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
              <h3 className="text-sm font-semibold leading-snug text-fore">
                <span className="mr-2 font-mono text-xs text-dim">{q.id.toUpperCase()}</span>
                {q.question}
              </h3>
              <StatusBadge status={q.status} small />
            </div>
            <dl className="space-y-2.5 px-4 py-3 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-dim">Почему важно</dt>
                <dd className="mt-0.5 leading-relaxed text-fore/85">{q.whyItMatters}</dd>
              </div>
              <div className="border-l-2 border-cyan-500/50 pl-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  Принятое допущение
                </dt>
                <dd className="mt-0.5 leading-relaxed text-fore/90">{q.defaultAssumption}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-dim">Влияет на</dt>
                <dd className="mt-0.5 leading-relaxed text-dim">{q.impact}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </Section>
  );
}
