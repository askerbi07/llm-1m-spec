import { useState } from 'react';
import { CONFIG_TABS, FORBIDDEN_FLAGS } from '../data/configs';
import { Tabs } from './ui/Tabs';
import { CodeBlock } from './ui/CodeBlock';
import { Callout } from './ui/Callout';

export function ConfigVault() {
  const [tab, setTab] = useState(CONFIG_TABS[0].id);
  const active = CONFIG_TABS.find((t) => t.id === tab) ?? CONFIG_TABS[0];

  return (
    <div className="space-y-4">
      <Tabs
        items={CONFIG_TABS.map((t) => ({ id: t.id, label: t.label }))}
        active={tab}
        onChange={setTab}
        ariaLabel="Вкладки конфигурации"
      />

      <p className="text-sm leading-relaxed text-dim">{active.intro}</p>

      <div className="space-y-4">
        {active.snippets.map((sn) => (
          <CodeBlock
            key={sn.id}
            title={sn.title}
            language={sn.language}
            code={sn.code}
            warnings={sn.warnings}
            status={sn.status}
          />
        ))}
      </div>

      <Callout tone="danger" title="Запрещённые флаги — не показывать как существующие">
        <ul className="mt-1 space-y-1">
          {FORBIDDEN_FLAGS.map((f) => (
            <li key={f.flag}>
              <code className="font-mono text-rose-300">{f.flag}</code> — {f.status}; вместо него:{' '}
              <span className="text-fore">{f.instead}</span>
            </li>
          ))}
        </ul>
      </Callout>
    </div>
  );
}
