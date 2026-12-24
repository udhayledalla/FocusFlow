/* Reproduction and regression checks against isolated synthetic workspaces. */
const { chromium, webkit, firefox } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.env.FOCUSFLOW_HTML || path.join(root, 'focusflow_v5_20.html'));
const out = process.env.FOCUSFLOW_TEST_OUT || path.join(root, 'test-results');
const engine = process.argv.includes('--webkit') ? 'webkit' : process.argv.includes('--firefox') ? 'firefox' : 'chromium';
const enginePath = engine === 'chromium' ? process.env.CHROMIUM_PATH || '/usr/bin/chromium' : process.env.FOCUSFLOW_ENGINE_PATH;
const day = '2026-12-08';
const tasks = [
  { id: 'timed', title: 'Write the report', date: day, time: '10:30', duration: 30, priority: 'high', done: false },
  { id: 'untimed', title: 'Send the notes', date: day, time: '', duration: 30, priority: 'normal', done: false },
];
const events = Array.from({ length: 4 }, (_, index) => ({
  id: 'event-' + index, title: 'Calendar event ' + index, start: day, time: index ? '09:00' : '',
  duration: index ? 30 : 0, repeat: 'none', end: '', exceptions: {}, lead: null,
}));
const results = [];
let browser;

async function test(name, options, run) {
  const context = await browser.newContext({ timezoneId: 'UTC', reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await context.addInitScript(({ tasks, events }) => {
      if (location.host !== 'calendar-qa.test') return;
      localStorage.setItem('focusflowV5Tasks', JSON.stringify(tasks));
      localStorage.setItem('focusflowCalendarEvents', JSON.stringify(events));
    }, { tasks, events });
    await context.route('**/*', route => route.request().url().startsWith('https://calendar-qa.test/')
      ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort());
    await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
    await page.goto('https://calendar-qa.test/');
    await page.waitForFunction(() => window.FF?.ready);
    await page.evaluate(day => { showPage('calendar'); FF.calendar.selectDate(day, 'month'); }, day);
    await run(page);
    assert.deepEqual(errors, []);
    results.push({ name, pass: true });
    console.log('PASS', name);
  } catch (error) {
    results.push({ name, pass: false, error: error.message });
    console.error('FAIL', name, error.message);
  } finally { await context.close(); }
}

const cell = page => page.locator(`#v5Calendar [data-date="${day}"]`);

async function main() {
  browser = await { chromium, webkit, firefox }[engine].launch({ executablePath: enginePath, headless: true,
    args: engine === 'chromium' ? ['--no-sandbox'] : [] });
  await test('Month preview represents tasks and events on a busy day and opens the complete day with keyboard focus',
    { viewport: { width: 1440, height: 960 } }, async page => {
      assert.equal(await cell(page).locator('.ff3-month-event').count(), 3);
      assert(await cell(page).getByRole('button', { name: /Edit Write the report/ }).isVisible(), 'Four events hid every task in the month cell');
      assert(await cell(page).getByRole('button', { name: /^Event.*Calendar event/ }).first().isVisible());
      await cell(page).getByRole('button', { name: /^Open day(?=.*2 tasks)(?=.*4 events)/ }).press('Enter', { timeout: 8000 });
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Select ' + day);
      assert.equal(await page.locator('#eventList button').count(), 4);
      assert.equal(await page.locator('#v5Agenda .v5-task').count(), 2);
    });
  await test('Mobile month shows type indicators and opens the date with one tap without horizontal overflow',
    { viewport: { width: 320, height: 800 }, hasTouch: engine !== 'firefox' }, async page => {
      const action = cell(page).locator('.ff3-more');
      assert(await action.isVisible(), 'Mobile hides the month detail control');
      assert.equal(await action.locator('[data-kind]').count(), 2);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      if (engine === 'chromium') await action.tap(); else await action.press('Enter');
      assert.equal(await page.locator('#calendarPage').getAttribute('data-calendar-view'), 'day');
      assert.equal(await page.locator('#eventList button').count(), 4);
    });
  await test('Week and Day stay readable when the separate events and untimed task rows both stick',
    { viewport: { width: 768, height: 1000 } }, async page => {
      for (const view of ['week', 'day']) {
        await page.evaluate(view => FF.calendar.setView(view), view);
        const rows = await page.locator('#ff3TimeScroll').evaluate(scroll => {
          scroll.scrollTop = 240;
          return new Promise(resolve => requestAnimationFrame(() => {
            const rows = [...scroll.querySelectorAll('.ff3-untimed')];
            resolve(rows.map(row => {
              const rect = row.getBoundingClientRect();
              return { text: row.querySelector('.ff3-untimed-label').textContent, top: rect.top, bottom: rect.bottom };
            }));
          }));
        });
        assert.equal(rows.length, 2);
        assert.equal(rows[0].text, 'Events');
        assert.equal(rows[1].text, 'Any time');
        assert(rows[1].top >= rows[0].bottom - 1, `${view} sticky rows overlap: ${JSON.stringify(rows)}`);
      }
    });
  await test('Event chips open the exact saved occurrence and preserve records on cancel',
    { viewport: { width: 1024, height: 950 } }, async page => {
      const before = await page.evaluate(() => [localStorage.getItem('focusflowV5Tasks'), localStorage.getItem('focusflowCalendarEvents')]);
      await cell(page).getByRole('button', { name: /^Event.*Calendar event 0/ }).press('Enter');
      assert.equal(await page.locator('#eventName').inputValue(), 'Calendar event 0');
      assert.equal(await page.locator('#eventDate').inputValue(), day);
      await page.keyboard.press('Escape');
      assert.deepEqual(await page.evaluate(() => [localStorage.getItem('focusflowV5Tasks'), localStorage.getItem('focusflowCalendarEvents')]), before);
    });
  await test('Calendar date field and selected-date text do not overlap at tablet widths',
    { viewport: { width: 768, height: 1000 } }, async page => {
      for (const width of [768, 820, 1024]) for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 1000 });
        const overlap = await page.evaluate(theme => {
          applyGlobalTheme(theme);
          const field = document.getElementById('ff3JumpDate').getBoundingClientRect();
          const selected = document.getElementById('ffPlannerSelection').getBoundingClientRect();
          return field.left < selected.right && field.right > selected.left && field.top < selected.bottom && field.bottom > selected.top;
        }, theme);
        assert.equal(overlap, false, `${width} ${theme} date controls overlap`);
      }
    });
  await test('Dense calendar controls pass axe at narrow and desktop widths in both themes',
    { viewport: { width: 320, height: 800 } }, async page => {
      await page.evaluate(fs.readFileSync(process.env.AXE_PATH || require.resolve('axe-core/axe.min.js'), 'utf8'));
      for (const width of [320, 1440]) for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 960 });
        await page.evaluate(theme => { applyGlobalTheme(theme); FF.calendar.setView('month'); }, theme);
        const violations = await page.evaluate(async () => (await axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(rule => rule.id));
        assert.deepEqual(violations, [], `${width} ${theme}`);
      }
    });
  const version = browser.version();
  await browser.close();
  const passed = results.filter(result => result.pass).length;
  const report = { artifactSha256: crypto.createHash('sha256').update(html).digest('hex'), engine, browserVersion: version,
    tests: results, passed, failed: results.length - passed, axeStates: results.at(-1)?.pass ? 4 : 0 };
  fs.mkdirSync(out, { recursive: true });
  const label = engine === 'chromium' ? '' : '-' + engine;
  fs.writeFileSync(path.join(out, `calendar-visibility${label}-results.json`), JSON.stringify(report, null, 2));
  process.exitCode = report.failed ? 1 : 0;
}

main().catch(error => { console.error(error); process.exit(1); });
