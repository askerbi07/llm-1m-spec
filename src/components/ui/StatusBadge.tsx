import type { Status } from '../../data/types';
import { STATUS_HINTS, STATUS_LABELS } from '../../data/types';

const STYLES: Record<Status, string> = {
  fact: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  estimate: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  assumption: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  unverified: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  decision: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
};

export function StatusBadge({ status, small = false }: { status: Status; small?: boolean }) {
  return (
    <span
      title={STATUS_HINTS[status]}
      className={`inline-flex items-center border px-1.5 py-0.5 font-mono font-semibold tracking-wide ${
        small ? 'text-[10px]' : 'text-[11px]'
      } ${STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function StatusLegend() {
  const all: Status[] = ['fact', 'estimate', 'assumption', 'unverified', 'decision'];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-dim">
      <span className="uppercase tracking-wider text-[10px] font-semibold">Легенда:</span>
      {all.map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <StatusBadge status={s} small />
          <span>{STATUS_HINTS[s]}</span>
        </span>
      ))}
    </div>
  );
}
