/* All persistence and time fault injection runs in disposable, synthetic contexts. */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const baseline = process.argv[2];
const file = baseline || path.join(root, 'focusflow_v5_20.html');
const html = fs.readFileSync(file);
const origin = 'https://hardening.focusflow.test';
const day = '2026-12-06';
const results = [];
const task = (id, title) => ({ id, title, date: '', time: '', done: false, priority: 'normal', duration: 30 });
let browser;

async function app(records = {}, startFault = false) {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', reducedMotion: 'reduce' });
  await context.route('**/*', route => route.request().url().startsWith(origin + '/')
    ? route.fulfill({ contentType: 'text/html', body: html })
    : route.abort());
  await context.addInitScript(({ records, startFault }) => {
    if (location.origin !== 'https://hardening.focusflow.test') return;
    if (!localStorage.getItem('qa-seeded')) {
      for (const [key, value] of Object.entries(records)) localStorage.setItem(key, JSON.stringify(value));
      localStorage.setItem('qa-seeded', '1');
    }
    const original = Storage.prototype.getItem;
    window.deniedKey = startFault ? 'focusflowPlannerNotes' : null;
    window.nativeGet = key => original.call(localStorage, key);
    Storage.prototype.getItem = function (key) {
      if (this === localStorage && window.deniedKey === key) throw new DOMException('QA read refusal', 'SecurityError');
      return original.call(this, key);
    };
  }, { records, startFault });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-06T08:00:00Z'));
  await page.goto(origin + '/app');
  await page.waitForFunction(()=>window.FF?.ready);
  return { context, page };
}

async function test(name, records, work, startFault = false) {
  const { context, page } = await app(records, startFault);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await work(page, context);
    assert.deepEqual(errors, []);
    results.push({ name, pass: true });
    console.log('PASS', name);
  } catch (error) {
    results.push({ name, pass: false, error: error.message });
    console.error('FAIL', name, error.message);
  } finally {
    await context.close();
  }
}

(async () => {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  await test('Read failure yields a labelled recovery download and collects other reachable data', {
    focusflowPlannerNotes: { [day]: 'Synthetic private plan' },
    focusflowV5Tasks: [task('kept-task', 'Keep reachable task')],
  }, async page => {
    const check = await page.evaluate(() => {
      deniedKey = 'focusflowPlannerNotes';
      FF.download = () => {};
      const backup = FF.exportBackup();
      let rejected = false;
      try { FF.validateBackup(backup); } catch { rejected = true; }
      return { kind: backup.kind, incomplete: backup.manifest.incomplete, rejected,
        tasks: JSON.parse(backup.data.focusflowV5Tasks || '[]').map(t => t.id),
        rawStillPresent: !!nativeGet('focusflowPlannerNotes'), status: document.getElementById('ffBackupStatus').textContent };
    });
    assert.equal(check.kind, 'incomplete-recovery');
    assert.equal(check.incomplete, true);
    assert.equal(check.rejected, true);
    assert.deepEqual(check.tasks, ['kept-task']);
    assert.equal(check.rawStillPresent, true);
    assert.match(check.status, /incomplete/i);
    assert.equal(await page.evaluate(() => {
      deniedKey = null;
      return FF.exportBackup().kind;
    }), 'backup');
  });

  await test('Incomplete startup leaves legacy bytes protected and permits a retry', {
    focusflowPlannerNotes: { [day]: 'Synthetic saved plan' },
    focusflowV5Tasks: [task('kept-task', 'Keep on retry')],
  }, async page => {
    assert.deepEqual(await page.evaluate(() => [FFStorage.blocked, nativeGet('focusflowDataSchema'), nativeGet('focusflowDataGeneration')]), [true, null, null]);
    assert.equal(await page.evaluate(() => {
      deniedKey = null;
      return FFStorage.retryMigration() && FF.dataProtection.boot();
    }), true);
    assert.match(await page.evaluate(() => nativeGet('focusflowV5Tasks')), /kept-task/);
    assert.match(await page.evaluate(() => nativeGet('focusflowPlannerNotes')), /Synthetic saved plan/);
  }, true);

  await test('Read failure after restore preview preserves records and reports why', {
    focusflowPlannerNotes: { [day]: 'Do not alter' },
    focusflowV5Tasks: [task('kept-task', 'Keep previous task')],
  }, async page => {
    await page.evaluate(() => showPage('settings'));
    const backup = { app: 'FocusFlow', format: 1, data: { focusflowV5Tasks: JSON.stringify([task('new-task', 'Restore candidate')]) } };
    await page.locator('#ffBackupFile').setInputFiles({ name: 'qa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await page.locator('#qConfirmModal').waitFor({ state: 'visible' });
    await page.evaluate(() => { deniedKey = 'focusflowPlannerNotes'; });
    await page.locator('#qConfirmAccept').click();
    assert.match(await page.locator('#ffBackupStatus').innerText(), /nothing was replaced.*storage/i);
    assert.match(await page.evaluate(() => nativeGet('focusflowV5Tasks')), /kept-task/);
  });

  await test('A synchronously denied IndexedDB open can recover in the same tab', {}, async page => {
    const received = await page.evaluate(async () => {
      const factory = indexedDB, open = factory.open;
      factory.open = () => { throw new DOMException('QA temporarily denied opening', 'SecurityError'); };
      const entry = { id: 'qa-attempt', key: 'qa-retry-key' };
      let rejected = false;
      try { await FF.notificationReceipts.claim([entry]); } catch { rejected = true; }
      factory.open = open;
      let retried = null, duplicate = null;
      try {
        retried = await FF.notificationReceipts.claim([entry]);
        duplicate = await FF.notificationReceipts.claim([entry]);
      } catch {}
      return { rejected, retried, duplicate };
    });
    assert.deepEqual(received, { rejected: true, retried: ['qa-attempt'], duplicate: [] });
  });

  await test('Calendar event reminder opens the correct dated event editor', {
    focusflowPreferences: { reminders: true, notifications: false, engagement14: { reminders: { events: true } } },
    focusflowCalendarEvents: [{ id: 'qa-meeting', title: 'QA Design meeting', start: day, time: '13:30',
      duration: 15, repeat: 'weekly', end: '', exceptions: {}, lead: 0 }],
  }, async page => {
    await page.evaluate(async () => { await FF.checkReminders(); showPage('dashboard'); });
    const row = page.locator('#sReminders .s-reminder-row').filter({ hasText: 'QA Design meeting' });
    await row.getByRole('button', { name: 'QA Design meeting' }).waitFor({ state: 'visible' });
    const label = await row.locator('small').innerText();
    await row.getByRole('button', { name: 'QA Design meeting' }).click();
    assert.equal((await page.evaluate(() => FF.dialogs.top?.id)) || '', 'eventModal');
    assert.equal(label, 'Calendar event');
    assert.equal(await page.locator('#eventName').inputValue(), 'QA Design meeting');
    assert.equal(await page.locator('#eventDate').inputValue(), day);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'QA Design meeting');
  });

  await test('Malformed revision history quarantines only the affected topic', {
    focusflowSubjects: [{ id: 'qa-subject', name: 'QA course', color: 'amber', weeklyGoalMinutes: 60 }],
    focusflowRevisionTopics: [
      { id: 'qa-corrupt', subjectId: 'qa-subject', title: 'Malformed', history: [null] },
      { id: 'qa-valid', subjectId: 'qa-subject', title: 'Keep readable', history: [] },
    ],
  }, async page => {
    const state = await page.evaluate(() => ({ topics: FF.student.topics.map(t => t.id),
      blocked: FFStorage.blocked, original: JSON.parse(nativeGet('focusflowRevisionTopics')).length }));
    assert.deepEqual(state, { topics: ['qa-valid'], blocked: true, original: 2 });
  });

  await test('Search refreshes updated monthly reflections from another tab', {}, async (page, context) => {
    await page.evaluate(() => localStorage.setItem('focusflowReflection_2026-12', 'QA Orion'));
    assert( (await page.evaluate(() => FF.experience.findCommands('QA Orion').length)) > 0 );
    const other = await context.newPage();
    await other.goto(origin + '/app');
    await other.waitForFunction(()=>window.FF?.ready);
    await page.evaluate(() => {
      window.reflectionChanged = new Promise(resolve => addEventListener('storage', resolve, { once: true }));
    });
    await other.evaluate(() => localStorage.setItem('focusflowReflection_2026-12', 'QA Polaris'));
    await page.evaluate(() => reflectionChanged.then(() => true));
    const [current, stale] = await page.evaluate(() => ['QA Polaris', 'QA Orion'].map(q => FF.experience.findCommands(q).length));
    assert(current > 0);
    assert.equal(stale, 0);
  });

  await test('Setup keeps typed choices and announces a storage-read failure in the dialog', {}, async page => {
    await page.evaluate(() => FF.experience.openSetup());
    await page.locator('#xSetupMode').selectOption('professional');
    await page.evaluate(() => { deniedKey = 'focusflowDataGeneration'; });
    await page.locator('#xSetupNext').click();
    assert.match(await page.locator('#xSetupError').innerText(), /setup cannot be saved.*storage/i);
    assert.equal(await page.locator('#xSetupMode').inputValue(), 'professional');
    assert.notEqual(await page.evaluate(() => JSON.parse(nativeGet('focusflowPreferences') || '{}').workspaceMode), 'professional');
    await page.evaluate(() => { deniedKey = null; });
    await page.locator('#xSetupNext').click();
    assert.match(await page.locator('#xSetupHeading').innerText(), /goal/i);
    assert.equal(await page.evaluate(() => JSON.parse(nativeGet('focusflowPreferences')).workspaceMode), 'professional');
  });

  await test('Search reads reflection values without scanning unrelated stored values', {
    focusflowV5Tasks: [task('qa-task', 'QA Test task')],
    focusflowPlannerNotes: { [day]: 'QA Day note' },
    focusflowHabits: [{ id: 'qa-habit', name: 'QA habit', history: {} }],
  }, async page => {
    const reads = await page.evaluate(() => {
      FFStorage.setItem('focusflowReflection_2026-12', 'QA Nebula');
      const keys = [], original = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (this === localStorage) keys.push(key);
        return original.call(this, key);
      };
      try { FF.experience.findCommands('QA Nebula'); } finally { Storage.prototype.getItem = original; }
      return keys;
    });
    assert(reads.includes('focusflowReflection_2026-12'));
    assert(!reads.includes('focusflowV5Tasks'));
    assert(!reads.includes('focusflowHabits'));
  });

  await test('Deletion preview refuses to proceed while an existing collection is unreadable', {
    focusflowPlannerNotes: { [day]: 'Keep unreadable plan' },
    focusflowV5Tasks: [task('qa-keep', 'Keep readable task')],
  }, async page => {
    await page.evaluate(() => { showPage('settings'); deniedKey = 'focusflowPlannerNotes'; });
    await page.locator('#pDeleteData').click();
    assert.notEqual(await page.evaluate(() => FF.dialogs.top?.id), 'pDeleteDataModal');
    assert.match(await page.locator('#qToast').innerText(), /storage could not be read/i);
    assert.match(await page.evaluate(() => nativeGet('focusflowPlannerNotes')), /Keep unreadable plan/);
    assert.match(await page.evaluate(() => nativeGet('focusflowV5Tasks')), /qa-keep/);
  });

  const report = { artifactSha256: crypto.createHash('sha256').update(html).digest('hex'),
    browser: 'Chromium', version: browser.version(), tests: results,
    passed: results.filter(test => test.pass).length, failed: results.filter(test => !test.pass).length };
  const out = baseline ? 'hardening-baseline-results.json' : 'hardening-results.json';
  fs.writeFileSync(path.join(root, 'test-results', out), JSON.stringify(report, null, 2) + '\n');
  process.exitCode = report.failed ? 1 : 0;
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => { await browser?.close(); });
