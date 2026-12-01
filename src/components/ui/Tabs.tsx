export interface TabItem {
  id: string;
  label: string;
}

export function Tabs({
  items,
  active,
  onChange,
  ariaLabel,
}: {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="no-print flex flex-wrap gap-1 border border-line bg-surface1 p-1"
    >
      {items.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
            className={`px-3 py-1.5 font-mono text-xs transition-colors ${
              isActive
                ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40'
                : 'text-dim hover:bg-surface2 hover:text-fore'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export function ToggleGroup<V extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: V;
  options: { id: V; label: string }[];
  onChange: (v: V) => void;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="inline-flex border border-line bg-surface1 p-0.5">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.id)}
            className={`px-2.5 py-1 font-mono text-[11px] transition-colors ${
              active ? 'bg-cyan-500/20 text-cyan-300' : 'text-dim hover:text-fore'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
