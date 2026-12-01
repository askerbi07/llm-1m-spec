import { useState } from 'react';
import { Cpu, MemoryStick, HardDrive, Copy, Check } from 'lucide-react';
import { ASCII_DIAGRAM, HDD_TREES, LAYERS, PLACEMENT_RULES, PORTS, QUERY_FLOW } from '../data/content';
import { ToggleGroup } from './ui/Tabs';

const LAYER_ICONS = { L1: Cpu, L2: MemoryStick, L3: HardDrive };
const LAYER_ACCENT = {
  L1: 'border-sky-500/50 bg-sky-500/10',
  L2: 'border-cyan-500/50 bg-cyan-500/10',
  L3: 'border-amber-500/50 bg-amber-500/10',
};
const LAYER_TEXT = { L1: 'text-sky-300', L2: 'text-cyan-300', L3: 'text-amber-300' };

type View = 'interactive' | 'ascii';
type OS = 'windows' | 'linux';

export function Topology() {
  const [view, setView] = useState<View>('interactive');
  const [os, setOs] = useState<OS>('windows');
  const [activeLayer, setActiveLayer] = useState<'L1' | 'L2' | 'L3'>('L1');
  const [copied, setCopied] = useState(false);

  const layer = LAYERS.find((l) => l.id === activeLayer) ?? LAYERS[0];

  const copyAscii = async () => {
    try {
      await navigator.clipboard.writeText(ASCII_DIAGRAM);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          value={view}
          options={[
            { id: 'interactive', label: 'Интерактивная схема' },
            { id: 'ascii', label: 'ASCII-чертёж' },
          ]}
          onChange={(v) => setView(v)}
          ariaLabel="Вид схемы"
        />
        <ToggleGroup
          value={os}
          options={[
            { id: 'windows', label: 'Windows' },
            { id: 'linux', label: 'Linux' },
          ]}
          onChange={(v) => setOs(v)}
          ariaLabel="Операционная система"
        />
      </div>

      {view === 'ascii' ? (
        <div className="border border-line bg-surface1">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="font-mono text-xs text-dim">компонентная схема</span>
            <button
              type="button"
              onClick={copyAscii}
              className={`no-print inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[11px] ${
                copied ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300' : 'border-line bg-surface2 text-dim hover:text-fore'
              }`}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'скопировано' : 'копировать'}
            </button>
          </div>
          <pre className="overflow-x-auto px-4 py-3 font-mono text-[11.5px] leading-relaxed text-fore/90">
            {ASCII_DIAGRAM}
          </pre>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {LAYERS.map((l) => {
            const Icon = LAYER_ICONS[l.id];
            const active = activeLayer === l.id;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setActiveLayer(l.id)}
                aria-pressed={active}
                className={`border px-4 py-4 text-left transition-all ${
                  active ? LAYER_ACCENT[l.id] : 'border-line bg-surface1 hover:border-dim/40'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className={`h-5 w-5 ${LAYER_TEXT[l.id]}`} aria-hidden />
                  <span className={`font-display font-bold ${LAYER_TEXT[l.id]}`}>{l.name}</span>
                  <span className="ml-auto font-mono text-[10px] text-dim">{l.medium}</span>
                </div>
                <div className="mt-2 text-xs leading-relaxed text-fore/85">{l.stores}</div>
                <div className="mt-2 border-t border-line/70 pt-2 text-[11px] text-dim">
                  <span className="font-semibold text-fore/80">Правило:</span> {l.rule}
                </div>
              </button>
            );
          })}

          <div className={`border px-4 py-3.5 lg:col-span-3 ${LAYER_ACCENT[layer.id]}`}>
            <div className="mb-1.5 flex items-center gap-2">
              <span className={`font-mono text-xs font-bold ${LAYER_TEXT[layer.id]}`}>{layer.id} — детали</span>
              <span className="font-mono text-[11px] text-dim">скорость: {layer.speed}</span>
            </div>
            <ul className="grid gap-1.5 text-sm text-fore/90 sm:grid-cols-2">
              {layer.details.map((d) => (
                <li key={d} className="flex gap-2">
                  <span className="text-dim">▸</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Дерево каталогов */}
      <div className="border border-line bg-surface1">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="font-display text-sm font-semibold">Раскладка HDD</span>
          <span className="font-mono text-[11px] text-dim">{os === 'windows' ? 'E:\\LLM\\' : '/mnt/llm/'}</span>
        </div>
        <pre className="overflow-x-auto px-4 py-3 font-mono text-[12px] leading-relaxed text-fore/90">
          {HDD_TREES[os]}
        </pre>
      </div>

      {/* Путь запроса */}
      <div>
        <h3 className="mb-2.5 font-display text-sm font-semibold">Путь запроса — 4 шага</h3>
        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-4">
          {QUERY_FLOW.map((f) => (
            <div key={f.id} className="border border-line bg-surface1 px-3.5 py-3">
              <div className="mb-1 font-mono text-xs font-bold text-sky-300">{f.title}</div>
              <p className="text-[12.5px] leading-relaxed text-dim">{f.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Порты */}
      <div className="overflow-x-auto border border-line bg-surface1">
        <table className="data-table">
          <thead>
            <tr>
              <th>Порт</th>
              <th>Сервис</th>
              <th>Владелец</th>
              <th>Примечание</th>
            </tr>
          </thead>
          <tbody>
            {PORTS.map((p) => (
              <tr key={p.port}>
                <td className="font-mono font-bold text-sky-300 font-num">{p.port}</td>
                <td>{p.service}</td>
                <td className="text-dim">{p.owner}</td>
                <td className="text-dim">{p.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Правило размещения */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="border border-emerald-500/40 bg-emerald-500/5 px-4 py-3.5">
          <div className="mb-2 font-display text-sm font-semibold text-emerald-300">Можно</div>
          <ul className="space-y-1.5 text-sm text-fore/90">
            {PLACEMENT_RULES.good.map((g) => (
              <li key={g} className="flex gap-2">
                <span className="text-emerald-400">✓</span>
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-rose-500/40 bg-rose-500/5 px-4 py-3.5">
          <div className="mb-2 font-display text-sm font-semibold text-rose-300">Запрещено</div>
          <ul className="space-y-1.5 text-sm text-fore/90">
            {PLACEMENT_RULES.bad.map((b) => (
              <li key={b} className="flex gap-2">
                <span className="text-rose-400">✕</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
