import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());

// jsdom не реализует ряд браузерных API — заглушки, чтобы компоненты не падали.
if (!('scrollIntoView' in Element.prototype)) {
  Element.prototype.scrollIntoView = () => {};
}
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => {});

if (!window.matchMedia) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

if (!('createObjectURL' in URL)) {
  // @ts-expect-error test stub
  URL.createObjectURL = vi.fn(() => 'blob:mock');
  // @ts-expect-error test stub
  URL.revokeObjectURL = vi.fn();
}

// jsdom не выполняет реальную навигацию по <a download> — глушим click.
if (typeof HTMLAnchorElement !== 'undefined') {
  HTMLAnchorElement.prototype.click = vi.fn();
}

if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
}
