import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, OctagonAlert, type LucideIcon } from 'lucide-react';

export type CalloutTone = 'info' | 'warn' | 'danger' | 'success';

const TONES: Record<CalloutTone, { cls: string; icon: LucideIcon }> = {
  info: { cls: 'border-sky-500/40 bg-sky-500/10 text-sky-100', icon: Info },
  warn: { cls: 'border-amber-500/40 bg-amber-500/10 text-amber-100', icon: AlertTriangle },
  danger: { cls: 'border-rose-500/40 bg-rose-500/10 text-rose-100', icon: OctagonAlert },
  success: { cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100', icon: CheckCircle2 },
};

export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: CalloutTone;
  title?: string;
  children: ReactNode;
}) {
  const { cls, icon: Icon } = TONES[tone];
  return (
    <div className={`border px-4 py-3 text-sm leading-relaxed ${cls}`}>
      <div className="flex gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="min-w-0">
          {title && <div className="mb-1 font-semibold">{title}</div>}
          <div className="text-fore/90">{children}</div>
        </div>
      </div>
    </div>
  );
}
