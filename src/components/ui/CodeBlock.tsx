import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import type { Status } from '../../data/types';

export function CodeBlock({
  code,
  title,
  language,
  warnings,
  status,
}: {
  code: string;
  title?: string;
  language?: string;
  warnings?: string[];
  status?: Status;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="border border-line bg-surface1">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {title && <span className="truncate font-mono text-xs text-dim">{title}</span>}
          {language && (
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-dim/70 sm:inline">
              {language}
            </span>
          )}
          {status && <StatusBadge status={status} small />}
        </div>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Скопировано' : 'Копировать код'}
          className={`no-print inline-flex shrink-0 items-center gap-1.5 border px-2 py-1 font-mono text-[11px] transition-colors ${
            copied
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
              : 'border-line bg-surface2 text-dim hover:border-sky-500/50 hover:text-sky-300'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'скопировано' : 'копировать'}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[12.5px] leading-relaxed text-fore/95">
        <code>{code}</code>
      </pre>
      {warnings && warnings.length > 0 && (
        <ul className="border-t border-line bg-amber-500/5 px-4 py-2.5 text-xs text-amber-200/90">
          {warnings.map((w) => (
            <li key={w} className="flex gap-2 py-0.5">
              <span aria-hidden>⚠</span>
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
