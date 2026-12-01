import { NAV_ITEMS } from '../../data/nav';
import { X } from 'lucide-react';

export function Sidebar({
  active,
  onNavigate,
  open,
  onClose,
}: {
  active: string;
  onNavigate: (id: string) => void;
  open: boolean;
  onClose: () => void;
}) {
  const nav = (
    <nav aria-label="Разделы документа" className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
        <span className="font-mono text-xs tracking-widest text-dim">НАВИГАЦИЯ</span>
        <button type="button" onClick={onClose} aria-label="Закрыть навигацию" className="text-dim hover:text-fore">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'true' : undefined}
                className={`flex w-full items-center gap-2.5 border-l-2 px-3 py-2 text-left text-sm transition-colors ${
                  isActive
                    ? 'border-sky-400 bg-sky-500/10 text-sky-300'
                    : 'border-transparent text-dim hover:border-line hover:bg-surface1 hover:text-fore'
                }`}
              >
                <span
                  className={`w-8 shrink-0 font-mono text-[11px] font-bold tracking-wider ${
                    isActive ? 'text-sky-300' : 'text-dim/70'
                  }`}
                >
                  {item.code}
                </span>
                <span className="leading-tight">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-line px-4 py-3 text-[11px] leading-relaxed text-dim">
        Достоверность важнее красоты: каждое утверждение имеет статус
        <span className="mt-1 block font-mono text-[10px] text-dim/80">
          ФАКТ · ОЦЕНКА · ДОПУЩЕНИЕ · НЕ ПРОВЕРЕНО · РЕШЕНИЕ
        </span>
      </div>
    </nav>
  );

  return (
    <>
      {/* Десктоп */}
      <aside className="no-print sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 border-r border-line bg-ink/80 lg:block">
        {nav}
      </aside>

      {/* Мобильный drawer */}
      <div
        className={`no-print fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`}
        aria-hidden={!open}
        inert={!open}
      >
        <div
          onClick={onClose}
          className={`absolute inset-0 bg-black/60 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
        />
        <div
          className={`absolute inset-y-0 left-0 w-64 border-r border-line bg-ink transition-transform ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {nav}
        </div>
      </div>
    </>
  );
}
