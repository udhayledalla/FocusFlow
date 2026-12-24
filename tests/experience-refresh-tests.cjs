/* V5.20 workflow checks. Browser contexts and records are disposable. */
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'test-results');
const html = fs.readFileSync(path.join(root, 'focusflow_v5_20.html'));
const day = '2026-12-07';
const useWebKit = process.argv.includes('--webkit');
const tasks = [
  { id: 'prep', title: 'Read the brief', date: '', duration: 30, done: true },
  { id: 'draft', title: 'Write an outline', date: day, duration: 25, done: false, dependsOn: 'prep', tags: ['writing'] },
];
const habit = {
  id: 'pages', name: 'Read two pages', category: 'Study', schedule: 'daily', createdDate: '2026-01-01',
  history: { '2026-12-06': true }, skipped: {}, journal: { '2026-12-06': 'Synthetic note' },
};
const summary = [];
let browser;
async function test(name, seed, run) {
  const context = await browser.newContext({ reducedMotion: 'reduce', timezoneId: 'UTC', viewport: { width: 1280, height: 960 } });
  context.setDefaultTimeout(30000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => route.request().url().startsWith('https://refresh.focusflow.test/')
    ? route.fulfill({ contentType: 'text/html', body: html })
    : route.abort());
  await context.addInitScript(data => {
    if (!localStorage.getItem('synthetic-refresh-seed')) {
      for (const [key, value] of Object.entries(data)) localStorage.setItem(key, JSON.stringify(value));
      localStorage.setItem('synthetic-refresh-seed', '1');
    }
  }, seed);
  try {
    await page.clock.setFixedTime(new Date(day + 'T08:00:00Z'));
    await page.goto('https://refresh.focusflow.test/');
    await page.waitForFunction(() => window.FF?.ready);
    await run(page);
    assert.deepEqual(errors, []);
    summary.push({ name, pass: true });
    console.log('PASS', name);
  } catch (error) {
    summary.push({ name, pass: false, reason: error.message });
    console.error('FAIL', name, error.message);
  } finally {
    await context.close();
  }
}
const open = (page, name) => page.evaluate(name => showPage(name), name);
const press = (page, selector) => page.locator(selector).press('Enter');

(async () => {
  browser = await (useWebKit ? webkit : chromium).launch(useWebKit
    ? { executablePath: process.env.FOCUSFLOW_ENGINE_PATH || undefined }
    : { executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
  await test('Daily metrics and priorities expose real counts, and customization reports the draft', {
    focusflowV5Tasks: tasks, focusflowTopPriorities: { [day]: ['draft', 'prep'] },
    focusflowHabits: [habit], focusflowV5FocusLog: [{ id: 'f', date: day, minutes: 15 }],
  }, async page => {
    assert.deepEqual(await page.locator('.ff-daily-metric dd').allTextContents(), ['0 / 1', '0 / 1', '15 / 50']);
    assert.match(await page.locator('.q-priorities').innerText(), /Write an outline.*Next priority.*Read the brief.*Complete · Inbox/s);
    await press(page, '#xCustomizeDashboard');
    const before = await page.locator('#ffLayoutDraftCount').innerText();
    const checkbox = page.getByRole('checkbox', { name: 'Show Activity summary' });
    await checkbox.press('Space');
    const after = await page.locator('#ffLayoutDraftCount').innerText();
    assert.equal(parseInt(before, 10) - parseInt(after, 10), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => !!FF.preferences.dashboard53?.hidden?.includes('stats')), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'xCustomizeDashboard');
  });
  await test('Quick Inbox capture keeps focus and bulk tagging updates only selected records', {
    focusflowV5Tasks: tasks,
  }, async page => {
    await open(page, 'tasks');
    const title = page.locator('#ffInboxTitle');
    await title.fill('  Pack field notes  ');
    await title.press('Enter');
    assert.equal(await title.inputValue(), '');
    assert.match(await page.locator('#ffInboxStatus').innerText(), /Added to Inbox/);
    await press(page, '[data-task-view="inbox"]');
    await press(page, '#bulkToggle');
    await press(page, '#bulkAll');
    assert.match(await page.locator('#bulkCount').innerText(), /2 selected of 2 shown/);
    await page.locator('#bulkAction').selectOption('tag');
    await page.locator('#ffBulkTag').fill('fieldwork');
    await press(page, '#bulkApply');
    const records = await page.evaluate(() => v5Tasks.map(task => [task.title, task.date, task.tags || []]));
    assert.deepEqual(records, [
      ['Read the brief', '', ['fieldwork']], ['Write an outline', day, ['writing']], ['Pack field notes', '', ['fieldwork']],
    ]);
    await page.reload();
    await page.waitForFunction(()=>window.FF?.ready);
    assert.deepEqual(await page.evaluate(() => v5Tasks.find(task => task.title === 'Pack field notes').tags), ['fieldwork']);
  });
  await test('Recurring previews and dependency progress explain what is changing', {
    focusflowV5Tasks: tasks,
  }, async page => {
    await open(page, 'tasks');
    await page.locator('#linksPanel summary').press('Enter');
    await page.waitForFunction(() => document.getElementById('linksList').textContent.includes('1 of 1 prerequisites complete'));
    await page.evaluate(() => { v5Selected = v5Today(); openTaskEditor(); });
    await page.locator('#qTaskAdvanced summary').press('Enter');
    await page.locator('#qTaskRepeat').selectOption('weekly');
    assert.match(await page.locator('#qTaskRepeatHint').innerText(), /Weekly on Monday from 2026-12-07/);
    await page.locator('#qTaskRepeat').selectOption('interval');
    await page.locator('#repeatInterval').fill('3');
    assert.match(await page.locator('#qTaskRepeatHint').innerText(), /Every 3 days/);
  });
  await test('Habit history opens earlier weeks and uses a neutral no-data insight', {
    focusflowHabits: [{ ...habit, history: {}, schedule: 'weekly', weeklyGoal: 3, weekdays: [0, 1, 2, 3, 4, 5, 6] }],
  }, async page => {
    await page.evaluate(() => FF.openHabit('pages'));
    assert.match(await page.locator('.ff-history-legend').innerText(), /Skipped or paused/);
    await press(page, '[data-habit-window="earlier"]');
    const historicalDay = await page.locator('#qHabitHistoryDate').inputValue();
    assert(historicalDay < day);
    assert.equal(await page.locator('#pHabitHeatmap [aria-pressed="true"]').getAttribute('data-day'), historicalDay);
    await press(page, '[data-habit-window="latest"]');
    assert.equal(await page.locator('#qHabitHistoryDate').inputValue(), day);
    await open(page, 'progress');
    await press(page, '[data-comparison="month"]');
    assert.match(await page.locator('#pHabitReport h3').innerText(), /Monthly/);
  });
  await test('Timed calendar events reserve available study time and slot defaults fit', {
    focusflowPreferences: { studentMode: true },
    focusflowSubjects: [{ id: 'math', name: 'Math', color: 'amber', weeklyGoalMinutes: 60 }],
    focusflowStudentAvailability: { configured: true, start: '09:00', end: '10:00', weekdays: [1] },
    focusflowCalendarEvents: [{ id: 'class', title: 'Class', start: day, time: '09:10', duration: 20, repeat: 'none', end: '', exceptions: {}, lead: null }],
  }, async page => {
    await open(page, 'calendar');
    await page.evaluate(() => FF.calendar.selectDate(v5Today()));
    assert.deepEqual(await page.evaluate(() => {
      const span = FF.student.freeWindow(v5Today());
      return [span.free, span.busy];
    }), [40, 20]);
    assert.match(await page.locator('#ffPlannerSelection').innerText(), /Selected:/);
    assert.match(await page.locator('#eventList').innerText(), /Class/);
    await page.locator('.st-free-slot').first().press('Enter');
    assert.equal(await page.locator('#v5TaskTime').inputValue(), '09:00');
    assert.equal(await page.locator('#ffDuration').inputValue(), '10');
    assert.equal(await page.locator('#stTaskKind').inputValue(), 'study');
  });
  await test('Previous study period shows recorded history while current period returns to today', {
    focusflowPreferences: { studentMode: true },
    focusflowSubjects: [{ id: 'math', name: 'Math', color: 'amber', weeklyGoalMinutes: 60 }],
    focusflowStudyLog: [{ id: 'recorded', source: 'manual', subjectId: 'math', startedAt: '2026-12-06T09:00:00Z',
      endedAt: '2026-12-06T09:25:00Z', minutes: 25, notes: 'Synthetic study note' }],
  }, async page => {
    await open(page, 'study');
    await press(page, '[data-study-tab="reports"]');
    await press(page, '#ffStudyPrevious');
    await page.waitForFunction(() => document.getElementById('stReportRange').textContent.includes('2026-12-06'));
    assert.match(await page.locator('#stStudyRecords').innerText(), /Synthetic study note/);
    await press(page, '#ffStudyCurrent');
    await page.waitForFunction(() => document.getElementById('stReportRange').textContent.includes('2026-12-07'));
    assert.doesNotMatch(await page.locator('#stStudyRecords').innerText(), /Synthetic study note/);
  });
  await test('Setup progress, settings shortcuts and preset staging keep existing data in place', {}, async page => {
    await press(page, '#xStartSetup');
    assert.equal(await page.locator('#ffSetupProgressBar').getAttribute('value'), '1');
    await press(page, '#xSetupNext');
    assert.equal(await page.locator('#ffSetupProgressBar').getAttribute('value'), '2');
    await page.keyboard.press('Escape');
    await open(page, 'settings');
    await press(page, '.p-settings-nav a[href="#p14Workspace"]');
    assert.equal(await page.evaluate(() => document.activeElement.closest('section')?.id), 'p14Workspace');
    const original = await page.evaluate(() => FF.timer.state.modes.study.duration);
    await page.locator('#pPresetsStudy').fill('12, 24');
    await press(page, '#ffResetPresetFields');
    assert.equal(await page.locator('#pPresetsStudy').inputValue(), '25, 45, 60, 90');
    assert.match(await page.locator('#pPresetStatus').innerText(), /Save preset buttons/);
    await press(page, '#pSavePresets');
    assert.equal(await page.evaluate(() => FF.timer.state.modes.study.duration), original);
    assert.match(await page.locator('.ff-backup-steps').innerText(), /review its date and collection counts/);
  });
  await test('New overview and Inbox controls fit mobile, tablet and desktop in both themes', {}, async page => {
    const tested = [];
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 940 });
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => applyGlobalTheme(theme), theme);
        for (const route of ['dashboard', 'tasks', 'calendar', 'settings']) {
          await open(page, route);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route + ' ' + width + ' ' + theme);
        }
        tested.push({ width, theme });
      }
    }
    assert.equal(tested.length, 8);
  });
  const report = {
    artifactSha256: crypto.createHash('sha256').update(html).digest('hex'),
    browser: useWebKit ? 'Linux WebKit' : 'Chromium', version: browser.version(),
    tests: summary, passed: summary.filter(item => item.pass).length, failed: summary.filter(item => !item.pass).length,
  };
  fs.writeFileSync(path.join(out, useWebKit ? 'experience-refresh-webkit-results.json' : 'experience-refresh-results.json'), JSON.stringify(report, null, 2) + '\n');
  process.exitCode = report.failed ? 1 : 0;
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => { await browser?.close(); });
