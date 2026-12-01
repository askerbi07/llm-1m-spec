import type { ReactNode } from 'react';

export function Section({
  id,
  code,
  title,
  intro,
  children,
}: {
  id: string;
  code: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-b border-line px-4 py-10 sm:px-8 lg:px-12">
      <header className="mb-6">
        <div className="mb-2 flex items-center gap-3">
          <span className="border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-sky-300">
            {code}
          </span>
          <h2 className="font-display text-xl font-bold tracking-tight text-fore sm:text-2xl">
            {title}
          </h2>
        </div>
        {intro && <p className="max-w-4xl text-sm leading-relaxed text-dim">{intro}</p>}
      </header>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

export function Card({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`border border-line bg-surface1 ${className}`}>
      {title && (
        <div className="border-b border-line px-4 py-2.5 font-display text-sm font-semibold text-fore">
          {title}
        </div>
      )}
      <div className="px-4 py-3.5 text-sm leading-relaxed text-fore/90">{children}</div>
    </div>
  );
}
