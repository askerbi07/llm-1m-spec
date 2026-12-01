import { useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import { buildMarkdown, EXPORT_FILENAME } from '../../data/export';

function download() {
  const md = buildMarkdown();
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = EXPORT_FILENAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function fallbackCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.left = '0';
  ta.style.top = '0';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(ta);
  }
}

async function copyMd(): Promise<boolean> {
  const text = buildMarkdown();
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback для небезопасного контекста / запрета Clipboard API.
  }
  return fallbackCopy(text);
}

/** Экспорт всего документа в Markdown: те же данные, что и в UI (D16). */
export function MarkdownExporter({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyMd();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={download}
          title={`Скачать ${EXPORT_FILENAME}`}
          aria-label={`Скачать ${EXPORT_FILENAME}`}
          className="inline-flex items-center gap-1.5 border border-sky-500/50 bg-sky-500/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-sky-300 transition-colors hover:bg-sky-500/25"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden sm:inline">скачать .md</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Копировать Markdown целиком"
          className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
            copied
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
              : 'border-line bg-surface1 text-dim hover:text-fore'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span className="hidden lg:inline">{copied ? 'скопировано' : 'копировать MD'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-3 border border-line bg-surface1 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="font-display text-sm font-semibold text-fore">Экспорт документа</div>
        <div className="text-xs text-dim">
          Markdown генерируется из тех же данных, что и интерфейс · {EXPORT_FILENAME}
        </div>
      </div>
      <button
        type="button"
        onClick={download}
        className="inline-flex items-center gap-2 border border-sky-500/50 bg-sky-500/15 px-3 py-2 font-mono text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
      >
        <Download className="h-4 w-4" aria-hidden />
        Скачать .md
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-2 border px-3 py-2 font-mono text-xs ${
          copied
            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
            : 'border-line bg-surface2 text-dim hover:text-fore'
        }`}
      >
        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        {copied ? 'Скопировано' : 'Копировать MD'}
      </button>
    </div>
  );
}
