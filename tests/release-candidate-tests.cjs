/* Product-surface and publishing checks in disposable Chromium or WebKit contexts. */
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { startStaticRelease, publicDir } = require('./fixtures/static-release.cjs');
const html = fs.readFileSync(path.join(publicDir, 'index.html'));
const runWebKit = process.argv.includes('--webkit');
const activate = control => runWebKit ? control.press('Enter') : control.click();
const tests = [];
let fixture, browser;
async function test(name, execute) {
 const context = await browser.newContext({ acceptDownloads: true, reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
 const page = await context.newPage();
 const pageErrors = [];
 page.on('pageerror', error => pageErrors.push(error.message));
 await context.route('**/*', route => route.request().url().startsWith(fixture.origin + '/') ? route.continue() : route.abort());
 await page.addInitScript(() => {
  window.fixturePolicyViolations = [];
  addEventListener('securitypolicyviolation', event => fixturePolicyViolations.push(event.effectiveDirective));
 });
 try {
  await page.goto(fixture.origin);
  await page.waitForFunction(() => window.FF?.ready);
  await execute(page);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(await page.evaluate(() => fixturePolicyViolations), []);
  tests.push({ name, pass: true });
  console.log('PASS', name);
 } catch (error) {
  tests.push({ name, pass: false, error: error.message });
  console.error('FAIL', name, error.message);
 } finally {
  await context.close();
 }
}

(async () => {
 fixture = await startStaticRelease();
 browser = await (runWebKit ? webkit : chromium).launch(runWebKit
  ? { executablePath: process.env.FOCUSFLOW_ENGINE_PATH || undefined }
  : { executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });

 await test('HTTP headers, canonical app aliases, capability MIME and genuine 404 routes', async page => {
  const read = (route, opts) => fetch(fixture.origin + route, { ...opts, redirect: 'manual' });
  for (const route of ['/', '/index.html', '/index.html?fixture=1']) {
   const response = await read(route);
   assert.equal(response.status, 200);
   assert.equal(response.headers.get('location'), null);
   assert.deepEqual(Buffer.from(await response.arrayBuffer()), html);
   assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
   assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
   assert.equal(response.headers.get('x-frame-options'), 'DENY');
   assert.equal(response.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
   assert.equal(response.headers.get('cache-control'), 'no-store');
   assert.equal(response.headers.get('content-security-policy'), "base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
  }
  const capabilities = await read('/api/foundation');
  assert.equal(capabilities.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.deepEqual(await capabilities.json(), { version: 1, mode: 'local', accounts: false, sync: false, subscriptions: false });
  for (const route of ['/unknown', '/api/assistant', '/api/status', '/api/auth/login', '/src/core.js', '/backend/.env', '/SHA256SUMS.txt', '/tests/']) {
   const response = await read(route);
   assert.equal(response.status, 404, route);
   assert.equal(response.headers.get('location'), null);
   assert.deepEqual(Buffer.from(await response.arrayBuffer()), fs.readFileSync(path.join(publicDir, '404.html')));
  }
  assert.equal((await read('/api/assistant', { method: 'POST' })).status, 405);
  await page.evaluate(() => FF.savePreferences({ dailyIntent: 'Synthetic path check' }));
  assert.equal((await page.goto(fixture.origin + '/unknown')).status(), 404);
  await activate(page.getByRole('link', { name: 'Open FocusFlow' }));
  await page.waitForFunction(() => window.FF?.ready);
  await page.goto(fixture.origin + '/index.html');
  await page.waitForFunction(() => window.FF?.ready);
  assert.equal(await page.evaluate(() => FF.preferences.dailyIntent), 'Synthetic path check');
 });

 await test('User guide references the major screen landmarks and actual controls', async page => {
  await page.evaluate(() => FF.student.setMode(true));
  const screens = {
   dashboard: ['.ff-daily-hero', '#qGlobalAdd'],
   tasks: ['#qTaskList', '#linksPanel'],
   habits: ['#qAllHabits', '#sHabitStatus'],
   calendar: ['#v5Calendar', '#eventNew'],
   pomodoro: ['#pomodoroStartBtn', '[data-ff-mode="short"]'],
   focus: ['#sFocusCalendar', '#qFocusHistory'],
   progress: ['#sComparisons', '#pHabitReport'],
   study: ['#stGlobalSubject', '#stPlanStudy'],
   settings: ['#qDataSettings', '#ffExport', '#ffImport', '#b17Privacy'],
   assistant: ['#a13Facts', '#a13ConsentModal'],
   about: ['#l15AboutTitle', '#l15Privacy'],
  };
  for (const [id, selectors] of Object.entries(screens)) {
   await page.evaluate(name => showPage(name), id);
   await page.locator('#' + id + 'Page').waitFor({ state: 'visible' });
   for (const selector of selectors) assert.equal(await page.locator(selector).count(), 1, id + ' ' + selector);
  }
  assert.equal(await page.locator('#settingsPage .q-version').textContent(), 'V5.19');
  assert.match(await page.locator('#l15Version').innerText(), /5\.19.*Batch 26.*release candidate/);
 });

 await test('Synthetic beta onboarding, reviewed backup restore and manual feedback download', async page => {
  await activate(page.getByRole('button', { name: 'Add your first task', exact: true }));
  await page.locator('#v5TaskName').fill('Synthetic beta task');
  await activate(page.locator('#v5TaskForm button[type="submit"]'));
  await page.locator('#v5TaskModal').waitFor({ state: 'hidden' });
  await page.evaluate(() => showPage('settings'));
  const saved = page.waitForEvent('download');
  await activate(page.locator('#ffExport'));
  const backup = fs.readFileSync(await (await saved).path());
  assert.match(backup.toString(), /Synthetic beta task/);
  await page.locator('#ffBackupFile').setInputFiles({ name: 'synthetic-backup.json', mimeType: 'application/json', buffer: backup });
  await page.locator('#qConfirmModal').waitFor({ state: 'visible' });
  await Promise.all([page.waitForEvent('load'), activate(page.locator('#qConfirmAccept'))]);
  await page.waitForFunction(() => window.FF?.ready);
  assert.equal(await page.evaluate(() => v5Tasks[0]?.title), 'Synthetic beta task');
  await page.evaluate(() => FF.experience.openFeedback('bug'));
  await page.locator('#xFeedbackSummary').fill('Synthetic reporting check');
  await page.locator('#xFeedbackDetails').fill('This example contains synthetic information.');
  await activate(page.locator('#xFeedbackForm [type="submit"]'));
  await page.locator('#xFeedbackPreview').waitFor({ state: 'visible' });
  const exported = page.waitForEvent('download');
  await activate(page.getByRole('button', { name: 'Download report', exact: true }));
  const report = fs.readFileSync(await (await exported).path(), 'utf8');
  assert.match(report, /Synthetic reporting check/);
  assert.doesNotMatch(report, /Synthetic beta task/);
 });

 await test('Packaged manual QA fixtures restore and reject safely', async page => {
  const fixtureFolder = path.join(publicDir, '..', 'qa-fixtures');
  await page.evaluate(() => showPage('settings'));
  await page.locator('#ffBackupFile').setInputFiles(path.join(fixtureFolder, 'focusflow-qa-sample.json'));
  await page.locator('#qConfirmModal').waitFor({ state: 'visible' });
  assert.match(await page.locator('#qConfirmText').innerText(), /Events: 2.*Tasks: 5.*Habits: 2/);
  await Promise.all([page.waitForEvent('load'), activate(page.locator('#qConfirmAccept'))]);
  await page.waitForFunction(() => window.FF?.ready);
  assert.deepEqual(await page.evaluate(() => [v5Tasks.length, habits.length, FF.events.records.length,
   v5FocusLog.reduce((minutes, session) => minutes + session.minutes, 0),
   FF.student.subjects.length, FF.student.logs.length, FF.student.topics.length]), [5, 2, 2, 40, 2, 1, 1]);
  await page.evaluate(() => showPage('settings'));
  await page.locator('#ffBackupFile').setInputFiles(path.join(fixtureFolder, 'focusflow-qa-invalid.json'));
  await page.waitForFunction(() => document.getElementById('ffBackupStatus').textContent.includes('Nothing was replaced'));
  assert.equal(await page.evaluate(() => v5Tasks.length), 5);
 });

 const report = {
  artifactSha256: crypto.createHash('sha256').update(html).digest('hex'),
  engine: runWebKit ? 'Linux WebKit' : 'Chromium', browserVersion: browser.version(),
  scope: 'Synthetic contexts and loopback HTTP applying shipped declarations. Netlify HTTPS remains a live operator check.',
  tests, passed: tests.filter(test => test.pass).length, failed: tests.filter(test => !test.pass).length,
 };
 fs.writeFileSync(path.join(publicDir, '..', 'test-results', runWebKit ? 'rc-webkit-results.json' : 'rc-chromium-results.json'), JSON.stringify(report, null, 2) + '\n');
 process.exitCode = report.failed ? 1 : 0;
})().catch(error => {
 console.error(error);
 process.exitCode = 1;
}).finally(async () => {
 await browser?.close();
 await fixture?.close();
});
