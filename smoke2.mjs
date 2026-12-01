/* Доп. проверки: переполнение VRAM, spill, 768px */
import { chromium } from 'playwright';
const checks = [];
const check = (n, ok) => checks.push([n, ok]);
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
await page.goto(new URL('./dist/index.html', import.meta.url).href, { waitUntil: 'load' });
await page.waitForTimeout(700);

// Переполнение: окно 500k
const windowInput = page.getByRole('spinbutton', { name: /Окно L1/ });
await windowInput.fill('500000');
await page.waitForTimeout(300);
let text = await page.locator('#lab').innerText();
check('VRAM overflow warning', text.includes('KV не влезает') || text.includes('переполняет'));
check('max context reduced note', /окно снижено до/i.test(text));

// Spill: веса 25 ГБ
const weightsInput = page.getByRole('spinbutton', { name: /^Веса/ });
await weightsInput.fill('25');
await windowInput.fill('8192');
await page.waitForTimeout(300);
text = await page.locator('#lab').innerText();
check('spill warning', text.includes('SPILL') && text.includes('shared memory'));

// RoPE: окно выше нативного (native 32768 у 27B)
await weightsInput.fill('16.35');
await windowInput.fill('65536');
await page.waitForTimeout(300);
text = await page.locator('#lab').innerText();
check('rope scaling warning', text.includes('RoPE'));

// 768px — нет горизонтального скролла
await page.setViewportSize({ width: 768, height: 900 });
await page.waitForTimeout(400);
check('no h-scroll @768', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
// 1440
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(400);
check('no h-scroll @1440', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

// Мобильный LAB: instant scroll и скриншот
await page.setViewportSize({ width: 360, height: 800 });
await page.evaluate(() => window.scrollTo({ top: document.getElementById('lab').offsetTop, behavior: 'auto' }));
await page.waitForTimeout(500);
await page.screenshot({ path: 'qa-mobile-lab.png' });

console.log('=== SMOKE2 ===');
let fail = 0;
for (const [n, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}`); if (!ok) fail++; }
if (pageErrors.length) console.log('PAGE ERRORS:', pageErrors);
console.log(`${checks.length - fail}/${checks.length} passed`);
await browser.close();
process.exit(fail === 0 && pageErrors.length === 0 ? 0 : 1);
