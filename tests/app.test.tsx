import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import App from '../src/App';
import { buildMarkdown, EXPORT_FILENAME } from '../src/data/export';

const SECTIONS = ['s00', 's01', 's02', 'lab', 'sA', 'sB', 'sC', 'sD', 'sE', 'sF'];

function renderApp() {
  return render(<App />);
}

describe('SPEC-LLM-1M-HDD — интеграционные проверки (jsdom)', () => {
  it('все 10 разделов присутствуют в DOM', () => {
    renderApp();
    for (const id of SECTIONS) {
      expect(document.getElementById(id)).toBeTruthy();
    }
  });

  it('навигация: клик LAB делает пункт активным', () => {
    renderApp();
    const labBtn = screen.getByRole('button', { name: /LAB/ });
    fireEvent.click(labBtn);
    expect(labBtn.getAttribute('aria-current')).toBe('true');
  });

  it('симулятор: режим «Анти-паттерн» меняет вывод и даёт вердикт', () => {
    renderApp();
    const lab = document.getElementById('lab')!;
    const before = lab.textContent || '';
    const anti = within(lab).getByRole('button', { name: /Анти-паттерн/ });
    fireEvent.click(anti);
    const after = lab.textContent || '';
    expect(after).not.toBe(before);
    expect(after).toContain('АНТИ-ПАТТЕРН');
    expect(after).toContain('активен');
  });

  it('симулятор: смена кванта KV на FP16 отражается в выводе', () => {
    renderApp();
    const lab = document.getElementById('lab')!;
    fireEvent.click(within(lab).getByRole('button', { name: /KV FP16/ }));
    expect((lab.textContent || '')).toContain('FP16');
  });

  it('топология: ASCII-чертёж и интерактивная схема, дерево Linux', () => {
    renderApp();
    const sA = document.getElementById('sA')!;
    fireEvent.click(within(sA).getByRole('button', { name: /ASCII-чертёж/ }));
    const pre = sA.querySelector('pre');
    expect(pre?.textContent || '').toContain('hddrag-mcp');

    fireEvent.click(within(sA).getByRole('button', { name: /Интерактивная схема/ }));
    expect(within(sA).getByRole('button', { name: /L1 · VRAM/ })).toBeTruthy();

    const osGroup = sA.querySelector('[role="group"][aria-label="Операционная система"]')!;
    fireEvent.click(within(osGroup as HTMLElement).getByRole('button', { name: 'Linux' }));
    expect((sA.querySelector('pre')?.textContent || '')).toContain('/mnt/llm/');
  });

  it('Config Vault: все вкладки переключаются, ключевые сниппеты на месте', () => {
    renderApp();
    const sB = document.getElementById('sB')!;
    const tabs = [
      '1 · Подготовка HDD',
      '2 · Big RAG',
      '3 · Strata',
      '4 · LM Studio / llama.cpp',
      '5 · hddrag-mcp',
      '6 · Cold-KV',
    ];
    for (const t of tabs) {
      fireEvent.click(within(sB).getByRole('tab', { name: new RegExp(t) }));
      expect(sB.querySelector('pre')).toBeTruthy();
    }
    fireEvent.click(within(sB).getByRole('tab', { name: /1 · Подготовка HDD/ }));
    expect((sB.textContent || '')).toContain('New-Item -ItemType Junction');

    fireEvent.click(within(sB).getByRole('tab', { name: /6 · Cold-KV/ }));
    const coldText = sB.textContent || '';
    expect(coldText).toContain('{"filename":"qwen27b-32768-q8.bin"}');
    // запрещённый флаг НЕ показывается как живая команда в <pre>
    const pres = Array.from(sB.querySelectorAll('pre')).map((p) => p.textContent || '').join('\n');
    expect(pres).not.toContain('--cache-disk');
    expect(coldText).toContain('НЕ ПРОВЕРЕНО');
  });

  it('чек-лист: переключение сохраняется в localStorage под ключом v3', () => {
    renderApp();
    const sE = document.getElementById('sE')!;
    const cb = within(sE).getAllByRole('checkbox')[0];
    fireEvent.click(cb);
    const stored = localStorage.getItem('spec-llm-1m-hdd-checklist-v3');
    expect(stored).toBeTruthy();
    expect(stored).toContain('p1-0');
    expect((cb as HTMLInputElement).checked).toBe(true);
  });

  it('экспорт Markdown: все разделы, D1–D16, статусы, конфиги', () => {
    const md = buildMarkdown();
    for (const h of ['## 00.', '## 01.', '## 02.', '## LAB.', '## A.', '## B.', '## C.', '## D.', '## E.', '## F.']) {
      expect(md).toContain(h);
    }
    for (let i = 1; i <= 16; i++) expect(md).toContain(`D${i}`);
    expect(md).toContain('[ФАКТ]');
    expect(md).toContain('[ОЦЕНКА]');
    expect(md).toContain('[НЕ ПРОВЕРЕНО]');
    expect(md).toContain('--slot-save-path');
    expect(md).toContain('mcp_servers');
    expect(EXPORT_FILENAME).toBe('SPEC-LLM-1M-HDD-merged-v3.md');
  });

  it('нет китайских артефактов в теле документа', () => {
    renderApp();
    expect(/[一-鿿]/.test(document.body.textContent || '')).toBe(false);
  });

  it('закрытый мобильный drawer инертен (атрибут inert)', () => {
    renderApp();
    const drawer = document.querySelector('div.fixed.inset-0.no-print') as HTMLElement | null;
    expect(drawer).toBeTruthy();
    expect(drawer!.hasAttribute('inert')).toBe(true);
  });
});
