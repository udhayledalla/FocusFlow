/* Check the newly exposed controls in both themes using a disposable Chromium context. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'focusflow_v5_19.html'));
const axe = fs.readFileSync(process.env.AXE_PATH || require.resolve('axe-core/axe.min.js'), 'utf8');
const results = [];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const context = await browser.newContext({ timezoneId: 'UTC', viewport: { width: 390, height: 940 }, reducedMotion: 'reduce' });
    await context.route('**/*', route => route.request().url().startsWith('https://a11y-refresh.focusflow.test/')
      ? route.fulfill({ contentType: 'text/html', body: html })
      : route.abort());
    await context.addInitScript(() => {
      localStorage.setItem('focusflowV5Tasks', JSON.stringify([{ id: 'qa-task', title: 'Synthetic task', date: '2026-12-07', duration: 30, done: false }]));
      localStorage.setItem('focusflowHabits', JSON.stringify([{ id: 'qa-habit', name: 'Read a page', schedule: 'daily', history: {}, skipped: {}, createdDate: '2026-06-01' }]));
      localStorage.setItem('focusflowPreferences', JSON.stringify({ studentMode: true }));
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-07T08:00:00Z'));
    await page.goto('https://a11y-refresh.focusflow.test/');
    await page.waitForFunction(()=>window.FF?.ready);
    await page.evaluate(axe);
    async function scan(theme, name) {
      const issues = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
        return result.violations.map(issue => ({ id: issue.id, nodes: issue.nodes.map(node => node.target) }));
      });
      results.push({ theme, state: name, issues });
      assert.deepEqual(issues, [], theme + ' ' + name);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), theme + ' ' + name);
      console.log('PASS', theme, name);
    }
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { applyGlobalTheme(theme); showPage('dashboard'); FF.experience.editLayout(); }, theme);
      await scan(theme, 'Dashboard layout dialog');
      await page.keyboard.press('Escape');
      await page.evaluate(() => showPage('tasks'));
      await page.locator('#bulkToggle').press('Enter');
      await page.locator('#bulkAll').press('Enter');
      await page.locator('#bulkAction').selectOption('tag');
      await scan(theme, 'Inbox capture and bulk tag controls');
      await page.locator('#bulkToggle').press('Enter');
      await page.evaluate(() => FF.openHabit('qa-habit'));
      await page.locator('[data-habit-window="earlier"]').press('Enter');
      await scan(theme, 'Earlier habit check-in calendar');
      await page.evaluate(() => { showPage('study'); FF.student.chooseTab('reports'); });
      await page.locator('#ffStudyPrevious').press('Enter');
      await scan(theme, 'Study report period controls');
    }
    const report = { artifactSha256: crypto.createHash('sha256').update(html).digest('hex'), states: results.length, violations: 0, results };
    fs.writeFileSync(path.join(root, 'test-results', 'experience-refresh-accessibility-results.json'), JSON.stringify(report, null, 2) + '\n');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
