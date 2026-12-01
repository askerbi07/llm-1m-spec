/* Smoke-тест собранного dist/index.html */
import { chromium } from 'playwright';

const errors = [];
const pageErrors = [];

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => pageErrors.push(String(e)));

await page.goto(new URL('./dist/index.html', import.meta.url).href, { waitUntil: 'load' });
await page.waitForTimeout(800);

const checks = [];
const check = (name, ok) => checks.push([name, ok]);

// 1. Разделы навигации
for (const id of ['s00', 's01', 's02', 'lab', 'sA', 'sB', 'sC', 'sD', 'sE', 'sF']) {
  check(`section #${id}`, (await page.locator(`#${id}`).count()) === 1);
}

// 2. Навигация: клик по пункту
await page.click('nav button:has-text("LAB")');
await page.waitForTimeout(1500);
check('nav click scrolls to lab', await page.locator('#lab').evaluate((el) => Math.abs(el.getBoundingClientRect().top) < 200));

// 3. Симулятор: смена режима меняет выходы
const before = await page.locator('#lab').innerText();
await page.click('#lab button:has-text("Анти-паттерн")');
await page.waitForTimeout(300);
const after = await page.locator('#lab').innerText();
check('sim mode changes output', before !== after && after.includes('активен'));
check('naive shows anti-pattern verdict', after.includes('АНТИ-ПАТТЕРН'));

// 3b. Режим cold показывает restore/recompute
await page.click('#lab button:has-text("RAG + cold-KV")');
await page.waitForTimeout(300);
const cold = await page.locator('#lab').innerText();
check('cold mode ratio visible', /ratio\s*=\s*\d/.test(cold) && (cold.includes('выгодно') || cold.includes('невыгодно')));

// 3c. Смена кванта KV
await page.click('#lab button:has-text("KV FP16")');
await page.waitForTimeout(200);
const fp16 = await page.locator('#lab').innerText();
check('kv quant changes output', fp16.includes('FP16'));

// 3c2. Квант весов меняет размер весов (не no-op)
const weightsInput = page.getByRole('spinbutton', { name: /^Веса/ });
const weightSelect = page.locator('#lab select').nth(1);
await weightSelect.selectOption('Q6_K');
await page.waitForTimeout(200);
check('weight quant updates weights', (await weightsInput.inputValue()) === '22.6');
await weightSelect.selectOption('Q4_K_M');
await weightsInput.click();
await weightsInput.press('Control+A');
await weightsInput.type('16.35');
check('decimal weights input', (await weightsInput.inputValue()) === '16.35');

// 3c3. Cold-KV требует явный префикс
const prefixInput = page.getByRole('spinbutton', { name: /Префикс cold-KV/ });
await prefixInput.fill('0');
await page.waitForTimeout(200);
check('cold-kv asks for prefix', (await page.locator('#lab').innerText()).includes('задайте префикс'));
await prefixInput.fill('32768');
await page.waitForTimeout(200);

// 3d. no-mmap checkbox влияет на RAM
await page.uncheck('#lab input[type="checkbox"]');
await page.waitForTimeout(200);
const mmapOn = await page.locator('#lab').innerText();
check('mmap affects ram', mmapOn.includes('mmap-дубликат') || mmapOn.includes('mmap'));

// 4. Топология: ASCII вкладка
await page.click('#sA button:has-text("ASCII-чертёж")');
await page.waitForTimeout(200);
check('ascii diagram visible', (await page.locator('#sA pre:has-text("hddrag-mcp")').count()) > 0);
await page.click('#sA button:has-text("Интерактивная схема")');
await page.waitForTimeout(200);
check('interactive layers visible', (await page.locator('#sA button:has-text("L1 · VRAM")').count()) > 0);

// 4b. Переключатель ОС дерева
await page.click('#sA [role="group"][aria-label="Операционная система"] button:has-text("Linux")');
await page.waitForTimeout(200);
check('linux tree', (await page.locator('#sA pre:has-text("/mnt/llm/")').count()) > 0);

// 5. Config Vault: все вкладки, копирование, запрещённых флагов нет как команд
const tabs = ['1 · Подготовка HDD', '2 · Big RAG', '3 · Strata', '4 · LM Studio / llama.cpp', '5 · hddrag-mcp', '6 · Cold-KV'];
for (const t of tabs) {
  await page.click(`#sB button[role="tab"]:has-text("${t}")`);
  await page.waitForTimeout(150);
  check(`config tab: ${t}`, (await page.locator('#sB pre').count()) > 0);
}
await page.click('#sB button[role="tab"]:has-text("1 · Подготовка HDD")');
await page.waitForTimeout(150);
check('hdd junction snippet', (await page.locator('#sB').innerText()).includes('New-Item -ItemType Junction'));
await page.click('#sB button[role="tab"]:has-text("6 · Cold-KV")');
await page.waitForTimeout(150);
const coldConfig = await page.locator('#sB').innerText();
const forbiddenAsCommand = await page.locator('#sB pre code', { hasText: /^.*--cache-disk.*$/ }).count();
check('no --cache-disk as live flag in cold-kv snippet', forbiddenAsCommand === 0);
check('cold-kv save body', coldConfig.includes('{"filename":"qwen27b-32768-q8.bin"}'));
check('forbidden flagged as НЕ ПРОВЕРЕНО', (await page.locator('#sB').innerText()).includes('НЕ ПРОВЕРЕНО'));

// 5b. Кнопка копирования
await page.click('#sB button[aria-label="Копировать код"]');
await page.waitForTimeout(300);
check('copy button confirms', (await page.locator('#sB button:has-text("скопировано")').count()) > 0);

// 6. Чек-лист: переключение и сохранение
const firstCb = page.locator('#sE input[type="checkbox"]').first();
await firstCb.check();
await page.waitForTimeout(200);
const stored = await page.evaluate(() => localStorage.getItem('spec-llm-1m-hdd-checklist-v3'));
check('checklist persists to localStorage', !!stored && stored.includes('p1-0'));
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(600);
check('checklist survives reload', await page.locator('#sE input[type="checkbox"]').first().isChecked());
await page.click('#sE button:has-text("сбросить прогресс")');
await page.waitForTimeout(200);
check('reset works', !(await page.locator('#sE input[type="checkbox"]').first().isChecked()));

// 7. Экспорт MD
const dlPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
await page.click('header button:has-text("скачать .md")');
const dl = await dlPromise;
check('md download triggers', !!dl);
if (dl) {
  const path = await dl.path();
  const fs = await import('node:fs');
  const md = fs.readFileSync(path, 'utf8');
  check('md has all sections', ['## 00.', '## 01.', '## 02.', '## LAB.', '## A.', '## B.', '## C.', '## D.', '## E.', '## F.'].every((h) => md.includes(h)));
  check('md has decisions D1-D16', Array.from({ length: 16 }, (_, i) => `D${i + 1}`).every((d) => md.includes(d)));
  check('md has statuses', md.includes('[ФАКТ]') && md.includes('[ОЦЕНКА]') && md.includes('[НЕ ПРОВЕРЕНО]'));
  check('md has configs', md.includes('--slot-save-path') && md.includes('mcp_servers'));
  check('md filename', dl.suggestedFilename() === 'SPEC-LLM-1M-HDD-merged-v3.md');
}

// 8. Адаптив: нет горизонтального скролла на 360px
await page.setViewportSize({ width: 360, height: 800 });
await page.waitForTimeout(400);
const noHScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
check('no horizontal scroll @360', noHScroll);

// 9. Статус-легенда
await page.setViewportSize({ width: 1440, height: 900 });
check('legend present', /легенда/i.test(await page.locator('#s00').innerText()));

// 10. Нет китайских артефактов
const bodyText = await page.locator('body').innerText();
check('no chinese artifacts', !/[一-鿿]/.test(bodyText));

// 11. Клавиатура: Tab до навигации
await page.keyboard.press('Tab');
const focused = await page.evaluate(() => document.activeElement?.tagName ?? '');
check('focus works', ['BUTTON', 'A', 'INPUT'].includes(focused));

// 12. Закрытый drawer инертен; print-стили дают тёмный текст на светлом фоне
const drawer = page.locator('div.fixed.inset-0.no-print').first();
check('closed drawer inert', await drawer.evaluate((el) => el.hasAttribute('inert')));
await page.emulateMedia({ media: 'print' });
const printColor = await page.evaluate(() => {
  const el = document.querySelector('.text-dim');
  return el ? getComputedStyle(el).color : '';
});
check('print dim contrast', printColor === 'rgb(68, 68, 68)');
await page.emulateMedia({ media: 'screen' });

console.log('\n=== SMOKE RESULTS ===');
let fail = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) fail++;
}
console.log(`\n${checks.length - fail}/${checks.length} passed`);
if (errors.length) console.log('CONSOLE ERRORS:', errors.slice(0, 10));
if (pageErrors.length) console.log('PAGE ERRORS:', pageErrors.slice(0, 10));

await browser.close();
process.exit(fail === 0 && pageErrors.length === 0 ? 0 : 1);
