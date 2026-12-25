// Exercise the exact public build locally, or a user-approved deployment on its own HTTPS origin.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { createHash } = require('node:crypto');
const { chromium, firefox, webkit } = require('playwright');
const name = process.env.FOCUSFLOW_ENGINE || 'chromium';
assert(['chromium','firefox','webkit'].includes(name), 'Choose chromium, firefox or webkit');
const engine = {chromium, firefox, webkit}[name];
const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const read = name => fs.readFileSync(path.join(dist, name));
const shot = process.env.SITE_SCREENSHOTS;
let server, browser;

async function getBase() {
  if (process.argv[2]) {
    const url = new URL(process.argv[2]);
    assert(url.protocol === 'https:' && url.href === url.origin + '/', 'Supply just the approved HTTPS origin');
    return url.origin;
  }
  server = spawn('python3', ['scripts/serve.py', '--port', '0'], {
    cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
  });
  const [line] = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => { throw Error('Could not start test server. Run npm run build first.'); }),
  ]);
  return new URL(line.toString().trim()).origin;
}

async function checkFiles(base) {
  const assets = fs.readdirSync(dist, {recursive:true}).filter(name =>
    name !== '_headers' && fs.statSync(path.join(dist, name)).isFile());
  for (const name of assets) {
    const route = ({'index.html':'/', 'app/index.html':'/app/'})[name] || '/' + name;
    const result = await fetch(base + route, {signal:AbortSignal.timeout(25000)});
    assert.equal(new URL(result.url).origin, base);
    assert.equal(result.status, 200, route);
    const body = Buffer.from(await result.arrayBuffer());
    assert(body.equals(read(name)), 'Different content at ' + route);
    if (route === '/app/' || route === '/') {
      assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(result.headers.get('referrer-policy'), 'no-referrer');
      assert.equal(result.headers.get('x-frame-options'), 'DENY');
      assert.match(result.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
      assert.match(result.headers.get('permissions-policy') || '', /camera=\(\)/);
    }
    if (route === '/api/foundation') {
      assert.match(result.headers.get('content-type'), /application\/json/);
      assert.deepEqual(JSON.parse(body), {version:1,mode:'local',accounts:false,sync:false,subscriptions:false});
    }
  }
  const app = read('app/index.html').toString();
  assert(app.includes('href="data:image/svg+xml;base64,' + read('mark.svg').toString('base64') + '"'));
  const scripts = [...app.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  const digest = createHash('sha256').update(scripts[0][1]).digest('base64');
  assert(app.includes("script-src 'sha256-" + digest + "'; script-src-attr 'none'"));
  const missing = await fetch(base + '/no-such-page');
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /href="\/app\/"/);
  console.log('PASS public files, response headers, script hash, local capabilities and missing-page recovery');
}

(async () => {
  const base = await getBase();
  await checkFiles(base);
  const executablePath = process.env.FOCUSFLOW_ENGINE_PATH || (name === 'chromium'
    ? process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
    : undefined);
  browser = await engine.launch({executablePath});
  console.log('Running site checks in', name, browser.version());
  const context = await browser.newContext({reducedMotion:'reduce', timezoneId:'UTC'});
  const page = await context.newPage();
  const issues = [];
  page.on('pageerror', e => issues.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') issues.push(msg.text().slice(0, 160)); });
  await context.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== base || req.method() !== 'GET' || ['/api/assistant','/api/status'].includes(url.pathname)) {
      issues.push('Unexpected request ' + req.method() + ' ' + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto(base + '/');
  await page.evaluate(axe);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      const scan = await axe.run({runOnly: {type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return {
        overflow:document.documentElement.scrollWidth > innerWidth + 1,
        violations:scan.violations.map(v => [v.id,v.nodes.map(n => n.target)]),
        missingAnchors:[...document.querySelectorAll('a[href^="#"]')].filter(a => !document.querySelector(a.hash)).length,
      };
    });
    assert.deepEqual(result,{overflow:false,violations:[],missingAnchors:0});
    if (shot) await page.screenshot({path:path.join(shot,'project-'+width+'.png')});
  }
  await page.setViewportSize({width:390,height:844});
  for (const screen of ['tasks','calendar','habits','pomodoro','assistant','study','dashboard']) {
    const button = page.locator('[data-screen="'+screen+'"]');
    await button.press('Enter');
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    const src = await page.locator('#screen').evaluate(async img => { await img.decode(); return img.src; });
    assert(src.endsWith('/'+screen+'.png'));
    await page.locator('#enlarge').press('Enter');
    assert(await page.locator('dialog[open]').isVisible());
    const region = page.locator('#viewer .full');
    assert(await region.evaluate(el => el === document.activeElement && el.scrollLeft === 0));
    assert.equal(await region.locator('img').getAttribute('alt'), await page.locator('#screen').getAttribute('alt'));
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#viewer .full').scrollLeft > 0, null, {timeout:5000});
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({state:'hidden'});
    assert(await page.locator('#enlarge').evaluate(el => el === document.activeElement));
  }
  await page.setViewportSize({width:1440,height:900});
  assert.equal(await page.locator('h1').textContent(),'Make your study days feel more organised.');
  assert.equal(await page.locator('.source').getAttribute('href'),'https://github.com/udhayledalla/FocusFlow');
  for (const name of ['tasks','calendar','pomodoro']) {
    await page.locator('[data-jump="'+name+'"]').click();
    assert.equal(await page.locator('[data-screen="'+name+'"]').getAttribute('aria-pressed'),'true');
    assert(await page.locator('#enlarge').evaluate(el => el === document.activeElement));
  }
  console.log('PASS four viewport widths, automated accessibility scan, gallery and keyboard controls');
  await page.locator('.hero').getByRole('link',{name:'Launch Demo', exact:true}).click();
  await page.waitForFunction(() => window.FF?.ready);
  assert.equal(new URL(page.url()).pathname, '/app/');
  assert.equal(await page.evaluate(() => v5Tasks.length + habits.length),0);
  await page.getByRole('button',{name:'Add your first task',exact:true}).click();
  await page.locator('#v5TaskName').fill('Draft the field report');
  await page.locator('#v5TaskForm button[type=submit]').click();
  await page.locator('#v5TaskModal').waitFor({state:'hidden'});
  await page.locator('.nav button[data-page="calendar"]').click();
  await page.getByText('Draft the field report', {exact:false}).filter({visible:true}).first().waitFor();
  await page.locator('.nav button[data-page="pomodoro"]').click();
  await page.locator('#pomodoroStartBtn').click();
  await page.waitForFunction(() => FF.timer.state.running);
  await page.reload();
  await page.waitForFunction(() => window.FF?.ready);
  assert(await page.evaluate(() => FF.timer.state.running && v5Tasks[0].title === 'Draft the field report'));
  await page.evaluate(() => {togglePomodoro(); FF.saas.open();});
  await page.locator('#s16Check').click();
  await page.waitForFunction(() => !FF.saas.controller);
  assert.match(await page.locator('#s16Status').innerText(),/Availability information loaded/);
  console.log('PASS new workspace, first task, calendar, running timer, persistence and service check');
  await page.locator('.nav button[data-page="assistant"]').click();
  assert.equal(await page.evaluate(()=>FF.version),'5.20');
  assert.equal(await page.locator('.a13-chat').isVisible(),false);
  assert.match(await page.locator('.a13-head').innerText(),/Live AI is off/);
  assert(await page.locator('#a13Send').isDisabled());
  assert(await page.locator('#a13ConsentSend').isDisabled());
  assert(await page.evaluate(() => {try {FF.ai.endpoint();return false;} catch {return true;}}));
  assert.equal(await page.locator('#localUseRecords').isChecked(),false);
  await page.locator('#localTopic').selectOption('goal');
  await page.locator('#localGoal').fill('Practice the presentation');
  await page.locator('#localGenerate').click();
  assert.match(await page.locator('#localOutput').innerText(), /finish line/);
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await page.locator('a.logo').click();
  await page.locator('#tour').waitFor();
  assert.equal(new URL(page.url()).pathname, '/');
  assert.deepEqual(issues, []);
  console.log('PASS local guidance, disabled live chat, return link and no unexpected network requests or browser errors');
})().catch(e => { console.error(e); process.exitCode=1; }).finally(async () => {
  if (browser) await browser.close();
  if (server) server.kill();
});
