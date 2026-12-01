import { HARDWARE } from './hardware';
import { MODELS } from './models';
import { DECISIONS } from './decisions';
import { FACTCHECK, QUESTIONS } from './questions';
import { BENCHMARKS, HDD_BOTTLENECKS, TARGET_METRICS } from './benchmarks';
import { FAILURES, ROADMAP } from './roadmap';
import { ALTERNATIVES, DISCLAIMERS, MEASUREMENTS, RISK_BLOCKS, SOURCES } from './alternatives';
import { CONFIG_TABS, FORBIDDEN_FLAGS } from './configs';
import {
  ASCII_DIAGRAM,
  HDD_CARDS,
  HDD_TREES,
  INGESTION_STEPS,
  LAYERS,
  PLACEMENT_RULES,
  PORTS,
  QUERY_FLOW,
  QUERY_PATH_STEPS,
  SECTION_INTROS,
  THESIS,
  WHERE_IT_LIVES,
} from './content';
import { FORMULAS, SIM_CONSTANTS, SIM_MODES } from './simulator';
import { STATUS_LABELS, type Status } from './types';

const st = (s: Status) => `**[${STATUS_LABELS[s]}]**`;

function table(headers: string[], rows: string[][]): string {
  const head = `| ${headers.join(' | ')} |`;
  const sep = `|${headers.map(() => '---').join('|')}|`;
  const body = rows.map((r) => `| ${r.join(' | ')} |`).join('\n');
  return `${head}\n${sep}\n${body}`;
}

function escapePipes(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

/**
 * D16: экспорт собирается из тех же данных, что и UI.
 * Никакого дублирования текста в JSX и экспортере.
 */
export function buildMarkdown(): string {
  const L: string[] = [];

  L.push(`# SPEC-LLM-1M-HDD // REV 3.0 — Эффективный контекст до 1M токенов на локальных LLM`);
  L.push('');
  L.push(`**Ревизия:** 3.0 (объединённая) · **Дата сборки:** ${new Date().toISOString().slice(0, 10)}`);
  L.push(
    `**Железо:** ${HARDWARE.map((h) => h.name).join(' · ')} · **Язык продукта:** русский; код, флаги и пути — английский.`,
  );
  L.push('');
  L.push(`> ${THESIS.headline} ${THESIS.body}`);
  L.push('');
  L.push('### Легенда статусов');
  L.push('');
  L.push(
    Object.entries(STATUS_LABELS)
      .map(([k, v]) => `- **${v}** — ${k === 'fact' ? 'проверено по источнику' : k === 'estimate' ? 'расчёт/коридор' : k === 'assumption' ? 'принято без ответа пользователя' : k === 'unverified' ? 'источник не найден / требует замера' : 'архитектурный выбор (Decision Register)'}`)
      .join('\n'),
  );
  L.push('');
  L.push('### Обязательные оговорки');
  L.push('');
  DISCLAIMERS.forEach((d) => L.push(`- ${d}`));
  L.push('');

  // ---------- 00 ----------
  L.push(`---\n\n## 00. Резюме и решения`);
  L.push('');
  L.push(SECTION_INTROS.s00);
  L.push('');
  L.push(`### ${THESIS.headline}`);
  L.push('');
  L.push(THESIS.body);
  L.push('');
  L.push('### Что где живёт');
  L.push('');
  L.push(
    table(
      ['Элемент', 'Слой', 'Правило', 'Статус'],
      WHERE_IT_LIVES.map((w) => [escapePipes(w.item), w.layer, escapePipes(w.note), st(w.status)]),
    ),
  );
  L.push('');
  for (const card of [HDD_CARDS.does, HDD_CARDS.doesnt, HDD_CARDS.xor]) {
    L.push(`### ${card.title}`);
    L.push('');
    card.items.forEach((i) => L.push(`- ${i}`));
    L.push('');
  }
  L.push('Полный Decision Register — в разделе 02.');
  L.push('');

  // ---------- 01 ----------
  L.push(`---\n\n## 01. Вопросы и допущения`);
  L.push('');
  L.push(SECTION_INTROS.s01);
  L.push('');
  L.push(
    table(
      ['#', 'Вопрос', 'Почему важно', 'Принятое допущение', 'Влияет на', 'Статус'],
      QUESTIONS.map((q) => [
        q.id,
        escapePipes(q.question),
        escapePipes(q.whyItMatters),
        escapePipes(q.defaultAssumption),
        escapePipes(q.impact),
        st(q.status),
      ]),
    ),
  );
  L.push('');

  // ---------- 02 ----------
  L.push(`---\n\n## 02. Фактчек и журнал решений`);
  L.push('');
  L.push(SECTION_INTROS.s02);
  L.push('');
  L.push('### Фактчек');
  L.push('');
  L.push(
    table(
      ['Утверждение', 'Что найдено', 'Статус', 'Ref'],
      FACTCHECK.map((f) => [escapePipes(f.claim), escapePipes(f.found), st(f.status), f.ref ?? '—']),
    ),
  );
  L.push('');
  L.push('### Decision Register (D1–D16)');
  L.push('');
  L.push(
    table(
      ['ID', 'Вопрос', 'Решение', 'Статус', 'Основание', 'Отменяет'],
      DECISIONS.map((d) => [
        d.id,
        escapePipes(d.question),
        escapePipes(d.decision),
        st(d.status),
        escapePipes(d.rationale),
        escapePipes(d.supersedes ?? '—'),
      ]),
    ),
  );
  L.push('');
  L.push('### Что нельзя утверждать (без статуса НЕ ПРОВЕРЕНО)');
  L.push('');
  FORBIDDEN_FLAGS.forEach((f) => L.push(`- \`${f.flag}\` — ${f.status}; альтернатива: ${f.instead}`));
  L.push('- «Strata — надстройка над LM Studio» — отвергнуто (D1).');
  L.push('- «Rust-версия Big RAG (LanceDB/Qdrant)» — источник не найден (D4).');
  L.push('- «192 МБ KV/1k, 41 tok/s, 1150 prefill» как факты — это оценки (D6).');
  L.push('- «Конкретная SMR-модель Passport» без проверки — допущение (D9).');
  L.push('- «ARGUS» как компонент — источник не найден.');
  L.push('- «1M KV на HDD с декодированием» — физически невозможно (D10).');
  L.push('');

  // ---------- LAB ----------
  L.push(`---\n\n## LAB. Симулятор VRAM / RAM / HDD`);
  L.push('');
  L.push(SECTION_INTROS.lab);
  L.push('');
  L.push('### Входы');
  L.push('');
  L.push(
    '- пресет модели (27B / Flash-Next / Coder / Inkling); квант весов; квант KV (FP16/Q8_0/Q4_0);',
    '- размер весов, ГБ (редактируемый); KV КБ/токен при FP16 (редактируемый, из лога загрузки);',
    '- активное окно L1, токены; эффективный корпус (64k…1M); скорость HDD, prefill, доступная VRAM;',
    '- режим: pure_rag / rag_cold_prefix / naive_hdd_swap; чекбокс no-mmap; compute-буфер, ГБ.',
  );
  L.push('');
  L.push('### Константы-допущения (видны в UI)');
  L.push('');
  L.push(
    table(
      ['Константа', 'Значение', 'Статус'],
      [
        ['usable_vram', `${SIM_CONSTANTS.usableVram} ГБ`, st('fact')],
        ['memory_bandwidth', `${SIM_CONSTANTS.memBw} ГБ/с`, st('fact')],
        ['efficiency (decode)', `${SIM_CONSTANTS.effLow}–${SIM_CONSTANTS.effHigh}`, st('estimate')],
        ['hdd_iops (4K QD1)', `${SIM_CONSTANTS.hddIops}`, st('assumption')],
        ['os_apps (RAM)', `${SIM_CONSTANTS.osApps} ГБ`, st('assumption')],
        ['engine RAM: LM / Strata', `${SIM_CONSTANTS.engineLm} / ${SIM_CONSTANTS.engineStrata} ГБ`, st('estimate')],
        ['chars_per_token (RU/код)', `${SIM_CONSTANTS.charsPerToken}`, st('assumption')],
        ['k чанков / размер чанка', `${SIM_CONSTANTS.kChunks} / ${SIM_CONSTANTS.chunkTokens} ток.`, st('decision')],
      ],
    ),
  );
  L.push('');
  L.push('### Формулы (Приложение A)');
  L.push('');
  for (const f of FORMULAS) {
    L.push(`**${f.title}**`);
    L.push('');
    L.push('```text');
    L.push(f.body);
    L.push('```');
    L.push('');
  }

  // ---------- A ----------
  L.push(`---\n\n## A. Схема и потоки`);
  L.push('');
  L.push(SECTION_INTROS.sA);
  L.push('');
  L.push('### Три слоя памяти');
  L.push('');
  L.push(
    table(
      ['Слой', 'Носитель', 'Что хранит', 'Скорость', 'Правило'],
      LAYERS.map((l) => [l.name, escapePipes(l.medium), escapePipes(l.stores), escapePipes(l.speed), escapePipes(l.rule)]),
    ),
  );
  L.push('');
  L.push('### Компонентная схема');
  L.push('');
  L.push('```text');
  L.push(ASCII_DIAGRAM);
  L.push('```');
  L.push('');
  L.push('### Два runtime-профиля (XOR)');
  L.push('');
  L.push(
    `**Профили:** LM Studio — ${MODELS.filter((m) => m.engine === 'lmstudio').map((m) => m.name).join(', ')}; Strata — ${MODELS.filter((m) => m.engine === 'strata').map((m) => m.name).join(', ')}.`,
  );
  L.push('');
  L.push('**Общее:** один движок за раз (D13); переключатель освобождает VRAM/RAM; эмбеддер и MCP живут в обоих режимах.');
  L.push('');
  L.push('### Дерево HDD');
  L.push('');
  L.push('Windows:');
  L.push('');
  L.push('```text');
  L.push(HDD_TREES.windows);
  L.push('```');
  L.push('');
  L.push('Linux:');
  L.push('');
  L.push('```text');
  L.push(HDD_TREES.linux);
  L.push('```');
  L.push('');
  L.push('### Путь запроса (4 шага)');
  L.push('');
  QUERY_FLOW.forEach((f) => L.push(`- **${f.title}.** ${f.detail}`));
  L.push('');
  L.push('### Ingestion (офлайн)');
  L.push('');
  INGESTION_STEPS.forEach((s, n) => L.push(`${n + 1}. ${s}`));
  L.push('');
  L.push('### Query path (подробно)');
  L.push('');
  QUERY_PATH_STEPS.forEach((s, n) => L.push(`${n + 1}. ${s}`));
  L.push('');
  L.push('### Протоколы и порты');
  L.push('');
  L.push(
    table(
      ['Порт', 'Сервис', 'Владелец', 'Примечание'],
      PORTS.map((p) => [p.port, escapePipes(p.service), p.owner, escapePipes(p.note)]),
    ),
  );
  L.push('');
  L.push('### Правило размещения');
  L.push('');
  L.push('Можно:');
  PLACEMENT_RULES.good.forEach((g) => L.push(`- ${g}`));
  L.push('');
  L.push('Запрещено:');
  PLACEMENT_RULES.bad.forEach((b) => L.push(`- ${b}`));
  L.push('');

  // ---------- B ----------
  L.push(`---\n\n## B. Конфигурация (Config Vault)`);
  L.push('');
  L.push(SECTION_INTROS.sB);
  L.push('');
  for (const tab of CONFIG_TABS) {
    L.push(`### ${tab.label}`);
    L.push('');
    L.push(tab.intro);
    L.push('');
    for (const sn of tab.snippets) {
      L.push(`#### ${sn.title} ${st(sn.status)}${sn.platform !== 'all' ? ` · ОС: ${sn.platform}` : ''}`);
      L.push('');
      L.push('```' + sn.language);
      L.push(sn.code);
      L.push('```');
      L.push('');
      if (sn.warnings && sn.warnings.length) {
        sn.warnings.forEach((w) => L.push(`> ⚠ ${w}`));
        L.push('');
      }
    }
  }

  // ---------- C ----------
  L.push(`---\n\n## C. Производительность`);
  L.push('');
  L.push(SECTION_INTROS.sC);
  L.push('');
  L.push('### Коридоры (все числа — ОЦЕНКА)');
  L.push('');
  L.push(
    table(
      ['Эфф. контекст', 'Активное окно', 'Decode', 'TTFT RAG', 'TTFT сырой', 'Cold-KV', 'VRAM', 'Комментарий'],
      BENCHMARKS.map((b) => [
        b.effectiveContext,
        b.activeVramTokens,
        escapePipes(b.decodeTokSec),
        b.ttftRag,
        escapePipes(b.ttftRaw),
        escapePipes(b.ttftColdRestore),
        escapePipes(b.vramUsed),
        escapePipes(b.verdict),
      ]),
    ),
  );
  L.push('');
  L.push('Статус всех строк: ОЦЕНКА. На AMD бенчмарки Strata неизвестны: ±50%.');
  L.push('');
  L.push('### Узкие места HDD');
  L.push('');
  L.push(
    table(
      ['Операция', 'Цена', 'Риск', 'Митигация', 'Статус'],
      HDD_BOTTLENECKS.map((b) => [
        escapePipes(b.operation),
        escapePipes(b.cost),
        escapePipes(b.risk),
        escapePipes(b.mitigation),
        st(b.status),
      ]),
    ),
  );
  L.push('');
  L.push('### Сравнение режимов');
  L.push('');
  SIM_MODES.forEach((m) => L.push(`- **${m.label}:** ${m.hint}`));
  L.push('');
  L.push('### Целевые метрики');
  L.push('');
  L.push(
    table(
      ['Метрика', 'Цель', 'Как измерить', 'Статус'],
      TARGET_METRICS.map((m) => [escapePipes(m.metric), m.target, escapePipes(m.how), st(m.status)]),
    ),
  );
  L.push('');

  // ---------- D ----------
  L.push(`---\n\n## D. Ограничения и риски`);
  L.push('');
  L.push(SECTION_INTROS.sD);
  L.push('');
  for (const block of RISK_BLOCKS) {
    L.push(`### ${block.title}`);
    L.push('');
    block.items.forEach((i) => L.push(`- ${i}`));
    L.push('');
  }

  // ---------- E ----------
  L.push(`---\n\n## E. План внедрения`);
  L.push('');
  L.push(SECTION_INTROS.sE);
  L.push('');
  for (const phase of ROADMAP) {
    L.push(`### ${phase.title} (${phase.duration})`);
    L.push('');
    L.push(`**Цель:** ${phase.goal}`);
    L.push('');
    phase.steps.forEach((s, n) => L.push(`- [ ] ${n + 1}. ${s}`));
    L.push('');
    L.push(`**Критерий приёмки:** ${phase.acceptance}`);
    L.push('');
  }
  L.push('### Таблица метрик');
  L.push('');
  L.push(
    table(
      ['Метрика', 'Цель', 'Как измерить', 'Статус'],
      TARGET_METRICS.map((m) => [escapePipes(m.metric), m.target, escapePipes(m.how), st(m.status)]),
    ),
  );
  L.push('');
  L.push('### Карта точек отказа');
  L.push('');
  L.push(
    table(
      ['#', 'Точка', 'Симптом', 'Диагностика', 'Исправление'],
      FAILURES.map((f) => [f.id, escapePipes(f.point), escapePipes(f.symptom), escapePipes(f.diagnosis), escapePipes(f.fix)]),
    ),
  );
  L.push('');
  L.push('### Обязательные замеры (Приложение D)');
  L.push('');
  MEASUREMENTS.forEach((m) => L.push(`- **${m.what}** — ${m.how}`));
  L.push('');

  // ---------- F ----------
  L.push(`---\n\n## F. Альтернативы`);
  L.push('');
  L.push(SECTION_INTROS.sF);
  L.push('');
  L.push(
    table(
      ['#', 'Изменение', 'Эффект', 'Детали', 'Оговорка', 'Статус'],
      ALTERNATIVES.map((a) => [
        a.rank,
        escapePipes(a.title),
        escapePipes(a.impact),
        escapePipes(a.details),
        escapePipes(a.caveat ?? '—'),
        st(a.status),
      ]),
    ),
  );
  L.push('');
  L.push('### Источники (Приложение C)');
  L.push('');
  SOURCES.forEach((s) => L.push(`- **${s.name}** — ${s.location}. ${s.note}`));
  L.push('');

  // ---------- Модели ----------
  L.push(`---\n\n## Модели (Приложение B.2)`);
  L.push('');
  L.push(
    table(
      ['Модель', 'Движок', 'Роль', 'Квант/веса', 'Окно', 'Статус'],
      MODELS.map((m) => [
        m.name,
        m.engine,
        escapePipes(m.role),
        escapePipes(Object.entries(m.weightsGB).map(([k, v]) => `${k}: ${v} ГБ`).join(', ')),
        `${m.recommendedContext.toLocaleString('ru-RU')}`,
        st(m.status),
      ]),
    ),
  );
  L.push('');
  L.push('### Железо');
  L.push('');
  L.push(
    table(
      ['Компонент', 'Факты', 'Роль', 'Статус'],
      HARDWARE.map((h) => [
        h.name,
        escapePipes(h.specs.join('; ')),
        escapePipes(h.role),
        st(h.status),
      ]),
    ),
  );
  L.push('');
  L.push('---');
  L.push('');
  L.push('*Экспорт сгенерирован из тех же данных, что и интерактивный интерфейс (D16).*');
  return L.join('\n');
}

export const EXPORT_FILENAME = 'SPEC-LLM-1M-HDD-merged-v3.md';
