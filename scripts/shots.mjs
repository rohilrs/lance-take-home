// Takes phone-size screenshots of the running app into .shots/.
// Usage: start the dev server, then `node scripts/shots.mjs [baseUrl]`.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const baseUrl = process.argv[2] ?? 'http://localhost:5173/';
const outDir = '.shots';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const problems = [];

async function open(width, query = '') {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  await page.goto(baseUrl + query);
  await page.waitForSelector('.phone');
  return page;
}

async function shot(page, name, fullPage = false) {
  if (fullPage) {
    // Let the inner scroll area grow so the whole screen fits in one picture.
    await page.addStyleTag({ content: '.phone{height:auto!important;overflow:visible!important}' });
  }
  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage });
  console.log(`saved ${outDir}/${name}.png`);
}

/** Anything wider than the screen, or any button under 52px, is a defect. */
async function audit(page, label) {
  const result = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('.phone *')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.right > width + 0.5 || box.left < -0.5);
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class')}`);
    const small = [...document.querySelectorAll('.phone button')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        // An ::after with a negative inset pads the tap area beyond the visible button.
        const after = getComputedStyle(el, '::after');
        const grow = after.content !== 'none' ? -2 * parseFloat(after.top || '0') : 0;
        return box.height + grow < 52 || box.width + grow < 52;
      })
      .map((el) => `${el.className} "${el.textContent?.trim() || el.getAttribute('aria-label')}"`);
    return { wide, small, scrollWidth: document.documentElement.scrollWidth, width };
  });
  if (result.scrollWidth > result.width) problems.push(`${label}: page scrolls sideways`);
  for (const item of result.wide) problems.push(`${label}: overflows the screen: ${item}`);
  for (const item of result.small) problems.push(`${label}: tap target under 52px: ${item}`);
}

const states = ['', 'cleaning', 'later', 'waiting', 'alldone'];
for (const state of states) {
  const name = state || 'upnext';
  const query = state ? `?preview=${state}` : '';
  const page = await open(390, query);
  await audit(page, `390 ${name}`);
  await shot(page, `home-${name}`);
  await shot(page, `home-${name}-full`, true);
  await page.context().close();

  const narrow = await open(360, query);
  await audit(narrow, `360 ${name}`);
  if (state === '' || state === 'later') await shot(narrow, `home-${name}-360`, true);
  await narrow.context().close();
}

await browser.close();

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('no console errors, no overflow, no small tap targets');
