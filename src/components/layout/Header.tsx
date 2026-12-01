import { Menu, Cpu, MemoryStick, HardDrive } from 'lucide-react';
import { HARDWARE_PILLS } from '../../data/nav';
import { MarkdownExporter } from './MarkdownExporter';

const ICONS = [Cpu, MemoryStick, HardDrive];

export function Header({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-ink/92 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-4">
        <button
          type="button"
          onClick={onMenu}
          aria-label="Открыть навигацию"
          className="shrink-0 border border-line bg-surface1 p-1.5 text-dim hover:text-fore lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2.5">
          <span className="hidden shrink-0 border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] font-bold tracking-wider text-cyan-300 sm:inline">
            SPEC-LLM-1M-HDD // REV 3.0
          </span>
          <h1 className="truncate font-display text-sm font-bold tracking-tight text-fore sm:text-base">
            Эффективный контекст до 1M на локальных LLM
          </h1>
        </div>

        <div className="ml-auto hidden items-center gap-1.5 md:flex">
          {HARDWARE_PILLS.map((p, i) => {
            const Icon = ICONS[i];
            return (
              <span
                key={p.label}
                className="inline-flex items-center gap-1.5 border border-line bg-surface1 px-2 py-1 font-mono text-[11px] text-dim"
                title={p.label}
              >
                <Icon className="h-3.5 w-3.5 text-sky-400" aria-hidden />
                <span className="font-num">{p.value}</span>
              </span>
            );
          })}
        </div>

        <div className="ml-auto md:ml-2">
          <MarkdownExporter compact />
        </div>
      </div>
    </header>
  );
}
