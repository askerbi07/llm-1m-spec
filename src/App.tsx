import { useEffect, useState } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { Section } from './components/ui/Section';
import { Simulator } from './components/Simulator';
import { ConfigVault } from './components/ConfigVault';
import { Summary } from './sections/Summary';
import { Questions } from './sections/Questions';
import { FactCheck } from './sections/FactCheck';
import { Architecture } from './sections/Architecture';
import { Performance } from './sections/Performance';
import { Risks } from './sections/Risks';
import { Implementation } from './sections/Implementation';
import { Alternatives } from './sections/Alternatives';
import { NAV_ITEMS } from './data/nav';
import { SECTION_INTROS } from './data/content';

export default function App() {
  const [active, setActive] = useState(NAV_ITEMS[0].id);
  const [menuOpen, setMenuOpen] = useState(false);

  // Scroll-spy: активен последний раздел, чья верхняя граница прошла порог
  useEffect(() => {
    const ids = NAV_ITEMS.map((n) => n.id);
    let raf = 0;

    const update = () => {
      raf = 0;
      const threshold = Math.max(140, window.innerHeight * 0.28); // ниже sticky-хедера, ~1/3 экрана
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= threshold) current = id;
      }
      // Последний раздел: если документ прокручен до конца — фиксируем последний пункт
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
        current = ids[ids.length - 1];
      }
      setActive(current);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const navigate = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActive(id);
    }
  };

  return (
    <div className="min-h-screen">
      <Header onMenu={() => setMenuOpen(true)} />
      <div className="flex">
        <Sidebar active={active} onNavigate={navigate} open={menuOpen} onClose={() => setMenuOpen(false)} />
        <main className="min-w-0 flex-1">
          <Summary />
          <Questions />
          <FactCheck />

          <Section id="lab" code="LAB" title="Симулятор VRAM / RAM / HDD" intro={SECTION_INTROS.lab}>
            <Simulator />
          </Section>

          <Architecture />

          <Section id="sB" code="B" title="Конфигурация (Config Vault)" intro={SECTION_INTROS.sB}>
            <ConfigVault />
          </Section>

          <Performance />
          <Risks />
          <Implementation />
          <Alternatives />

          <footer className="px-4 py-8 text-center text-xs leading-relaxed text-dim sm:px-8">
            <div className="font-mono tracking-widest">SPEC-LLM-1M-HDD // REV 3.0</div>
            <div className="mt-1">
              Документ собран из одного источника данных (D16) · оценки подлежат замеру (Приложение D) ·
              офлайн-сборка, без внешних API
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
