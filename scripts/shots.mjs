// Drives the running app like a housekeeper would, checks what it shows, and
// saves phone-size screenshots into .shots/.
// Usage: start the dev server, then `node scripts/shots.mjs [baseUrl]`.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const baseUrl = process.argv[2] ?? 'http://localhost:5173/';
// Pass --prod when pointing at `vite preview`: preset states exist on the dev server only.
const prod = process.argv.includes('--prod');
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
  // Let the toast and sheet finish sliding in before taking the picture.
  await page.waitForTimeout(350);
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
    const shifted = document.querySelector('.phone').scrollTop + document.documentElement.scrollTop;
    return { wide, small, shifted, scrollWidth: document.documentElement.scrollWidth, width };
  });
  if (result.shifted !== 0) problems.push(`${label}: the phone frame is scrolled by ${result.shifted}px`);
  if (result.scrollWidth > result.width) problems.push(`${label}: page scrolls sideways`);
  for (const item of result.wide) problems.push(`${label}: overflows the screen: ${item}`);
  for (const item of result.small) problems.push(`${label}: tap target under 52px: ${item}`);
}

/** Records a problem unless the element's text matches. */
async function expectText(page, selector, expected, label) {
  const text = ((await page.locator(selector).first().textContent()) ?? '').replace(/\s+/g, ' ').trim();
  const ok = expected instanceof RegExp ? expected.test(text) : text.includes(expected);
  if (!ok) problems.push(`${label}: expected ${selector} to show "${expected}", got "${text}"`);
}

async function expectGone(page, selector, label) {
  if ((await page.locator(selector).count()) > 0) problems.push(`${label}: ${selector} should be gone`);
}

/** Taps a button by its exact name. While a sheet is open, only the sheet's buttons count. */
async function tap(page, name) {
  const sheet = page.locator('.sheet');
  const scope = (await sheet.count()) > 0 ? sheet : page;
  await scope.getByRole('button', { name, exact: true }).tap();
}
/** Wait out the double-tap guard on the main button. */
const settle = (page) => page.waitForTimeout(700);

// ---------- Static states (development previews) ----------

for (const state of prod ? [''] : ['', 'cleaning', 'later', 'waiting', 'alldone']) {
  const name = state || 'upnext';
  const query = state ? `?preview=${state}` : '';
  for (const width of [390, 360]) {
    const page = await open(width, query);
    await audit(page, `${width} ${name}`);
    if (width === 390) {
      await shot(page, `home-${name}`);
      await shot(page, `home-${name}-full`, true);
    }
    await page.context().close();
  }
}

// ---------- Step 3: start, done, undo, room sheet ----------

for (const width of [390, 360]) {
  const page = await open(width);
  const tag = width === 390 ? '' : '-360';
  const label = `${width} flow`;

  await settle(page);
  await tap(page, 'Start 101');
  await expectText(page, '.upnext-label', 'Cleaning now', `${label} start`);
  await expectText(page, '.toast', '101 started', `${label} start`);
  await audit(page, `${label} started`);
  await shot(page, `start-toast${tag}`);

  // Undo the start: 101 is up next again and nothing is being cleaned.
  await tap(page, 'Undo');
  await expectText(page, '.upnext-label', 'Up next', `${label} undo start`);
  await expectText(page, '.upnext-number', '101', `${label} undo start`);
  await expectText(page, '.toast', 'Undone', `${label} undo start`);

  // A double tap on Start must not also finish the room.
  await settle(page);
  await tap(page, 'Start 101');
  await page.locator('.upnext .btn-primary').tap();
  await expectText(page, '.upnext-label', 'Cleaning now', `${label} double tap`);
  await expectText(page, '.progress-label', '2 of 9 done', `${label} double tap`);

  // The timer runs.
  await page.waitForTimeout(2200);
  await expectText(page, '.timer strong', /^0:0[2-4]$/, `${label} timer`);

  // While 101 is being cleaned, another room cannot be started.
  await page.locator('.row-tap', { hasText: '104' }).tap();
  await expectText(page, '.sheet', 'Finish 101 first', `${label} busy sheet`);
  await page.waitForTimeout(350);
  await audit(page, `${label} busy sheet`);
  await shot(page, `sheet-busy${tag}`);
  await page.locator('.scrim').tap({ position: { x: 20, y: 20 } });
  await expectGone(page, '.sheet', `${label} scrim closes sheet`);

  await tap(page, 'Done — room is clean');
  await expectText(page, '.toast', '101 is clean', `${label} done`);
  await expectText(page, '.toast', 'Up next: 106', `${label} done`);
  await expectText(page, '.upnext-number', '106', `${label} done`);
  await expectText(page, '.progress-label', '3 of 9 done', `${label} done`);
  await audit(page, `${label} done`);
  await shot(page, `done-toast${tag}`);

  // Undo the done: 101 is being cleaned again and the timer did not reset.
  await tap(page, 'Undo');
  await expectText(page, '.upnext-number', '101', `${label} undo done`);
  await expectText(page, '.upnext-label', 'Cleaning now', `${label} undo done`);
  await expectText(page, '.timer strong', /^0:0[3-9]$/, `${label} undo done timer`);
  await expectText(page, '.progress-label', '2 of 9 done', `${label} undo done`);

  await settle(page);
  await tap(page, 'Done — room is clean');

  // Start a room out of order from its sheet.
  await page.locator('.row-tap', { hasText: '104' }).tap();
  await expectText(page, '.sheet', 'Start 104', `${label} room sheet`);
  await expectText(page, '.sheet', 'Crib requested', `${label} room sheet`);
  await audit(page, `${label} room sheet`);
  await shot(page, `sheet-room${tag}`);
  await tap(page, 'Close');
  await expectGone(page, '.sheet', `${label} close button`);
  await page.locator('.row-tap', { hasText: '104' }).tap();
  await page.keyboard.press('Escape');
  await expectGone(page, '.sheet', `${label} escape key`);
  await page.locator('.row-tap', { hasText: '104' }).tap();
  await tap(page, 'Start 104');
  await expectGone(page, '.sheet', `${label} start from sheet`);
  await expectText(page, '.upnext-number', '104', `${label} start from sheet`);
  await expectText(page, '.rows', '106', `${label} start from sheet`);
  await shot(page, `start-from-sheet${tag}`);

  // The toast goes away on its own after 6 seconds.
  await page.waitForTimeout(6500);
  await expectGone(page, '.toast', `${label} toast timeout`);

  await page.context().close();
}

// ---------- Step 4: can't clean ----------

for (const width of [390, 360]) {
  const page = await open(width);
  const tag = width === 390 ? '' : '-360';
  const label = `${width} cant`;
  const tile = (name) => page.locator('.tile, .option', { hasText: name }).tap();
  const laterText = () => page.locator('section', { hasText: 'Come back later' }).last();

  // Do Not Disturb on the up-next room: one tap on the card, one on the tile.
  await tap(page, "Can't get in / can't clean");
  await expectText(page, '.sheet', "Can't clean 101", `${label} tiles`);
  await page.waitForTimeout(350);
  await audit(page, `${label} tiles`);
  await shot(page, `cant-tiles${tag}`);
  await tile('Do Not Disturb');
  await expectGone(page, '.sheet', `${label} dnd`);
  await expectText(page, '.toast', '101 moved to later', `${label} dnd`);
  await expectText(page, '.toast', 'Back at 11:22 AM · Jordan notified', `${label} dnd`);
  await expectText(page, '.upnext-number', '106', `${label} dnd`);
  await audit(page, `${label} dnd`);
  await shot(page, `cant-dnd-toast${tag}`);
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expectText(page, '.row:has(.btn-small)', 'Do Not Disturb', `${label} later row`);
  await expectText(page, '.row:has(.btn-small)', 'Back at 11:22 AM', `${label} later row`);
  await shot(page, `cant-later-list${tag}`);

  // Undo puts 101 back on top and empties "Come back later".
  await tap(page, 'Undo');
  await expectText(page, '.upnext-number', '101', `${label} undo dnd`);
  await expectGone(page, '.btn-small', `${label} undo dnd`);

  // Guest is inside: second step, back arrow, then pick a time.
  await tap(page, "Can't get in / can't clean");
  await tile('Guest is inside');
  await expectText(page, '.sheet', 'Come back to 101', `${label} when`);
  await expectText(page, '.sheet', 'Last thing before I leave', `${label} when`);
  await page.waitForTimeout(350);
  await audit(page, `${label} when`);
  await shot(page, `cant-when${tag}`);
  await tap(page, 'Back');
  await expectText(page, '.sheet', "What's stopping you?", `${label} back to tiles`);
  await tile('Guest is inside');
  await tile('In 1 hour');
  await expectText(page, '.toast', 'Back at 11:52 AM · Jordan notified', `${label} guest inside`);
  await expectText(page, '.row:has(.btn-small)', 'Guest is inside', `${label} guest inside`);

  // Guest said no, reached from a row's sheet; the back arrow returns to that sheet.
  await page.locator('.row-tap', { hasText: '108' }).tap();
  await tap(page, "Can't get in / can't clean");
  await expectText(page, '.sheet', "Can't clean 108", `${label} via room sheet`);
  await tap(page, 'Back');
  await expectText(page, '.sheet', 'Room 108', `${label} back to room sheet`);
  await tap(page, "Can't get in / can't clean");
  await tile('Guest said no');
  await expectText(page, '.toast', '108: no service today', `${label} said no`);
  await expectText(page, '.progress-label', '3 of 9 done', `${label} said no`);
  await expectText(page, '.row-done', 'Guest declined service', `${label} said no`);
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot(page, `cant-declined${tag}`);
  await tap(page, 'Undo');
  await expectText(page, '.progress-label', '2 of 9 done', `${label} undo said no`);

  // Try now opens the room's sheet; Start takes it straight out of "later".
  await tap(page, 'Try now');
  await expectText(page, '.sheet', 'Room 101', `${label} try now`);
  await page.waitForTimeout(350);
  await shot(page, `cant-try-now${tag}`);
  await tap(page, 'Start 101');
  await expectText(page, '.upnext-label', 'Cleaning now', `${label} try now start`);
  await expectText(page, '.upnext-number', '101', `${label} try now start`);
  await expectGone(page, '.btn-small', `${label} try now start`);

  await page.context().close();
}

// ---------- Step 5: report a problem ----------

for (const width of [390, 360]) {
  const page = await open(width);
  const tag = width === 390 ? '' : '-360';
  const label = `${width} report`;
  const tile = (name) => page.locator('.sheet .tile, .sheet .option', { hasText: name }).tap();
  const seconds = async () => {
    const [m, sec] = (await page.locator('.timer strong').textContent()).split(':').map(Number);
    return m * 60 + sec;
  };

  // The first "done when" path, one tap per step:
  // Start 101 → Report a problem → AC/heat → photo → Yes, send → Done.
  await settle(page);
  await tap(page, 'Start 101');
  await tap(page, 'Report a problem');
  await expectText(page, '.sheet', 'Problem in 101', `${label} issues`);
  await expectText(page, '.sheet', 'Guest came back', `${label} issues mid-clean`);
  await page.waitForTimeout(350);
  await audit(page, `${label} issues`);
  await shot(page, `report-issues${tag}`);
  await tile('AC/heat');
  await expectText(page, '.sheet', 'AC/heat in 101', `${label} send`);
  await expectText(page, '.sheet', 'Can a guest still stay in this room?', `${label} send`);
  await page.waitForTimeout(350);
  await shot(page, `report-send${tag}`);
  await page.locator('.photo').tap();
  await expectText(page, '.photo', 'Photo added', `${label} photo`);
  await page.waitForTimeout(1200);
  await audit(page, `${label} send with photo`);
  await shot(page, `report-photo${tag}`);
  const before = await seconds();
  await tap(page, 'Yes, send to maintenance');
  await expectGone(page, '.sheet', `${label} sent`);
  await expectText(page, '.toast', 'Work order WO-1042 sent', `${label} sent`);
  await expectText(page, '.toast', 'Sam (maintenance) notified', `${label} sent`);
  await expectText(page, '.upnext-label', 'Cleaning now', `${label} still cleaning`);
  await expectText(page, '.upnext .chips', 'AC/heat reported', `${label} wrench chip on card`);
  const after = await seconds();
  if (!(before >= 1 && after >= before)) {
    problems.push(`${label}: timer should keep running through a report (was ${before}s, now ${after}s)`);
  }
  await audit(page, `${label} sent`);
  await shot(page, `report-sent${tag}`);
  await tap(page, 'Done — room is clean');
  await expectText(page, '.upnext-number', '106', `${label} done → 106 up next`);
  await expectText(page, '.upnext-label', 'Up next', `${label} done → 106 up next`);
  await expectText(page, '.row-done', 'AC/heat reported', `${label} wrench chip in Done today`);

  // Undo after sending a report takes the work order off again.
  await settle(page);
  await tap(page, 'Start 106');
  await tap(page, 'Report a problem');
  await tile('TV/Wi-Fi');
  await tap(page, 'Yes, send to maintenance');
  await expectText(page, '.toast', 'WO-1043', `${label} second number`);
  await tap(page, 'Undo');
  await expectText(page, '.upnext-label', 'Cleaning now', `${label} undo report`);
  if ((await page.locator('.upnext .chips', { hasText: 'reported' }).count()) > 0) {
    problems.push(`${label}: Undo should remove the wrench chip`);
  }

  // Guest came back mid-clean: the room is paused and comes back in 30 minutes.
  await tap(page, 'Report a problem');
  await tile('Guest came back');
  await expectText(page, '.toast', '106 moved to later', `${label} guest came back`);
  await expectText(page, '.upnext-label', 'Up next', `${label} guest came back`);
  await expectText(page, '.upnext-number', '104', `${label} guest came back`);
  await expectText(page, '.row:has(.btn-small)', 'Guest came back', `${label} guest came back`);
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot(page, `report-guest-back${tag}`);
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, 0));

  // From Can't clean → Something's broken, with the back arrow at each step,
  // then block the room.
  await tap(page, "Can't get in / can't clean");
  await tile("Something's broken");
  await expectText(page, '.sheet', 'Problem in 104', `${label} via cant`);
  if ((await page.locator('.sheet', { hasText: 'Guest came back' }).count()) > 0) {
    problems.push(`${label}: "Guest came back" is only for a room being cleaned`);
  }
  await tile('Toilet/drain');
  await tap(page, 'Back');
  await expectText(page, '.sheet', "What's wrong?", `${label} back to issues`);
  await tap(page, 'Back');
  await expectText(page, '.sheet', "Can't clean 104", `${label} back to cant`);
  await tile("Something's broken");
  await tile('Leak/water');
  await tap(page, 'No, block room & send');
  // 101 still holds WO-1042; the undone report on 106 gave its number back.
  await expectText(page, '.toast', '104 blocked · WO-1043 sent', `${label} blocked`);
  await expectText(page, '.toast', 'Sam (maintenance) notified', `${label} blocked`);
  await expectText(page, '.upnext-number', '110', `${label} blocked`);
  await expectText(page, '.row-done', 'Blocked · maintenance called', `${label} blocked`);
  await expectText(page, '.row-done', 'Leak/water reported', `${label} blocked`);
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot(page, `report-blocked${tag}`);
  await tap(page, 'Undo');
  await expectText(page, '.upnext-number', '104', `${label} undo block`);

  // A usable room reported before starting stays up next, with the chip.
  await tap(page, "Can't get in / can't clean");
  await tile("Something's broken");
  await tile('Something else');
  await tap(page, 'Yes, send to maintenance');
  await expectText(page, '.upnext-number', '104', `${label} usable, not started`);
  await expectText(page, '.upnext .chips', 'Problem reported', `${label} usable, not started`);

  await page.context().close();
}

// ---------- Step 6: demo menu, and the "done when" list end to end ----------

for (const width of [390, 360]) {
  const page = await open(width);
  const tag = width === 390 ? '' : '-360';
  const label = `${width} done-when`;
  const tile = (name) => page.locator('.sheet .tile, .sheet .option', { hasText: name }).tap();

  // 1. Start 101 → Report a problem → AC/heat → photo → Yes, send → Done. 106 becomes Up next.
  await settle(page);
  await tap(page, 'Start 101');
  await tap(page, 'Report a problem');
  await tile('AC/heat');
  await page.locator('.photo').tap();
  await tap(page, 'Yes, send to maintenance');
  await settle(page);
  await tap(page, 'Done — room is clean');
  await expectText(page, '.upnext-label', 'Up next', `${label} 1`);
  await expectText(page, '.upnext-number', '106', `${label} 1`);

  // 2. 106 → Can't get in → Do Not Disturb moves it to Come back later.
  await tap(page, "Can't get in / can't clean");
  await tile('Do Not Disturb');
  await expectText(page, '.toast', '106 moved to later', `${label} 2`);
  await expectText(page, '.toast', 'Back at 11:22 AM · Jordan notified', `${label} 2`);
  await expectText(page, '.row:has(.btn-small)', '106', `${label} 2`);
  await expectText(page, '.upnext-number', '104', `${label} 2`);

  //    ⋯ → Skip 30 min brings it back to Up next.
  await tap(page, 'Demo menu');
  await expectText(page, '.sheet', 'For the walkthrough only', `${label} menu`);
  await page.waitForTimeout(350);
  await audit(page, `${label} menu`);
  await shot(page, `demo-menu${tag}`);
  await tile('Skip ahead 30 minutes');
  await expectText(page, '.clock', '11:22 AM', `${label} skip`);
  await expectText(page, '.toast', 'Skipped to 11:22 AM', `${label} skip`);
  await expectText(page, '.toast', '106 back in your list', `${label} skip`);
  await expectText(page, '.upnext-number', '106', `${label} skip`);
  await expectText(page, '.upnext .chips', 'Was: Do Not Disturb', `${label} skip`);
  await expectGone(page, '.btn-small', `${label} skip`);
  await audit(page, `${label} skip`);
  await shot(page, `demo-skipped${tag}`);

  // Chips follow the clock: after another hour 106's 2:00 PM arrival is under 2 hours away (red).
  await tap(page, 'Demo menu');
  await tile('Skip ahead 30 minutes');
  await tap(page, 'Demo menu');
  await tile('Skip ahead 30 minutes');
  await expectText(page, '.clock', '12:22 PM', `${label} chips update`);
  if ((await page.locator('.upnext .chip-red', { hasText: 'Guest arrives 2:00 PM' }).count()) !== 1) {
    problems.push(`${label}: 106's arrival chip should be red at 12:22 PM`);
  }

  // 4. Clearing the whole queue shows "All rooms done".
  for (let left = 6; left > 0; left -= 1) {
    await tap(page, "Can't get in / can't clean");
    await tile('Guest said no');
  }
  await expectText(page, '.empty-title', 'All rooms done', `${label} 4`);
  await expectText(page, '.progress-label', '9 of 9 done', `${label} 4`);
  await expectText(page, '.toast', 'All rooms done', `${label} 4`);
  await audit(page, `${label} all done`);
  await shot(page, `all-done${tag}`);
  await tap(page, 'Undo');
  await expectText(page, '.progress-label', '8 of 9 done', `${label} undo last room`);

  // Reset shift returns to the 10:52 AM start.
  await tap(page, 'Demo menu');
  await tile('Reset shift');
  await expectText(page, '.clock', '10:52 AM', `${label} reset`);
  await expectText(page, '.upnext-number', '101', `${label} reset`);
  await expectText(page, '.progress-label', '2 of 9 done', `${label} reset`);
  await expectText(page, '.toast', 'Shift reset', `${label} reset`);
  if ((await page.getByRole('button', { name: 'Undo' }).count()) > 0) {
    problems.push(`${label}: Reset shift should not offer Undo`);
  }

  await page.context().close();
}

// ---------- Desktop: the app sits as a phone-shaped card ----------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.goto(baseUrl);
  await page.waitForSelector('.phone');
  const box = await page.locator('.phone').boundingBox();
  if (Math.round(box.width) !== 430) problems.push(`desktop: phone column is ${box.width}px wide, expected 430`);
  await page.screenshot({ path: `${outDir}/desktop.png` });
  console.log(`saved ${outDir}/desktop.png`);
  await context.close();
}

await browser.close();

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('all checks passed: no console errors, no overflow, no small tap targets');
