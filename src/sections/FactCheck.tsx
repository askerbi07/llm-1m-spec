import { Section } from '../components/ui/Section';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Callout } from '../components/ui/Callout';
import { FACTCHECK, QUESTIONS } from '../data/questions';
import { DECISIONS } from '../data/decisions';
import { SECTION_INTROS } from '../data/content';
import { FORBIDDEN_FLAGS } from '../data/configs';

export function FactCheck() {
  return (
    <Section id="s02" code="02" title="Фактчек и журнал решений" intro={SECTION_INTROS.s02}>
      <div className="overflow-x-auto border border-line bg-surface1">
        <table className="data-table">
          <thead>
            <tr>
              <th>Утверждение</th>
              <th>Что найдено</th>
              <th>Статус</th>
              <th>Ref</th>
            </tr>
          </thead>
          <tbody>
            {FACTCHECK.map((f) => (
              <tr key={f.claim}>
                <td className="font-medium">{f.claim}</td>
                <td className="text-dim">{f.found}</td>
                <td>
                  <StatusBadge status={f.status} small />
                </td>
                <td className="font-mono text-xs text-sky-400">{f.ref ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">Decision Register — D1–D16</h3>
        <div className="overflow-x-auto border border-line bg-surface1">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Вопрос</th>
                <th>Решение</th>
                <th>Статус</th>
                <th>Основание</th>
                <th>Отменяет</th>
              </tr>
            </thead>
            <tbody>
              {DECISIONS.map((d) => (
                <tr key={d.id} id={`decision-${d.id}`}>
                  <td className="font-mono font-bold text-sky-300">{d.id}</td>
                  <td className="font-medium">{d.question}</td>
                  <td className="text-fore/90">{d.decision}</td>
                  <td>
                    <StatusBadge status={d.status} small />
                  </td>
                  <td className="text-dim">{d.rationale}</td>
                  <td className="text-dim">{d.supersedes ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Callout tone="danger" title="Что нельзя утверждать (без статуса НЕ ПРОВЕРЕНО)">
        <ul className="mt-1.5 space-y-1.5">
          {FORBIDDEN_FLAGS.map((f) => (
            <li key={f.flag}>
              <code className="font-mono text-rose-300">{f.flag}</code> — {f.status}; проверенная альтернатива:{' '}
              {f.instead}
            </li>
          ))}
          <li>«Strata — надстройка над LM Studio» — отвергнуто, D1.</li>
          <li>«Rust-версия Big RAG (LanceDB/Qdrant)» — источник не найден, D4.</li>
          <li>«192 МБ KV/1k · 41 tok/s · 1150 prefill» как факты — это оценки, D6.</li>
          <li>«Конкретная SMR-модель WD My Passport» без проверки — допущение, D9.</li>
          <li>«ARGUS» как проверенный компонент — источник не найден.</li>
          <li>«1M KV на HDD с декодированием» — физически невозможно, D10.</li>
        </ul>
      </Callout>

      <p className="text-xs text-dim">
        Китайские и случайные английские артефакты из исходных версий удалены; текст приведён к единому
        русскому языку — иностранными остаются только термины, имена флагов и пути.
      </p>

      <p className="text-xs text-dim">
        Открытые вопросы продублированы в разделе 01 ({QUESTIONS.length} шт.) — статусы там и здесь читаются из
        одного источника данных.
      </p>
    </Section>
  );
}
