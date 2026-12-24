/* Compare the same bytes over file and loopback with a disposable Chromium context. */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const app = path.join(root, 'focusflow_v5_20.html');
const html = fs.readFileSync(app);
const neutral = '<!doctype html><title>Local launch test</title><p>Synthetic browser fixture</p>';
const policyFile = '/etc/chromium/policies/managed/urls.json';

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'focusflow-launch-'));
  const file = path.join(temp, 'fixture.html');
  fs.writeFileSync(file, neutral);
  const server = http.createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(request.url === '/app' ? html : neutral);
  });
  let browser;
  try {
    await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
    const base = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
    const context = await browser.newContext();
    const result = {};
    for (const [label, address] of [['fixtureFile', pathToFileURL(file).href], ['appFile', pathToFileURL(app).href],
      ['fixtureLoopback', base + '/fixture'], ['appLoopback', base + '/app']]) {
      const page = await context.newPage();
      try {
        await page.goto(address, { timeout: 12000 });
        if (label.startsWith('app')) await page.waitForFunction(() => window.FF?.ready, { timeout: 8000 });
        else assert.equal(await page.title(), 'Local launch test');
        result[label] = { status: 'passed' };
      } catch (error) {
        result[label] = { status: /ERR_BLOCKED_BY_ADMINISTRATOR/.test(error.message) ? 'blocked' : 'failed',
          diagnostic: error.message.split('\n')[0].replace(address, label) };
      } finally { await page.close(); }
    }
    assert.equal(result.fixtureLoopback.status, 'passed');
    assert.equal(result.appLoopback.status, 'passed');
    assert.equal(result.fixtureFile.status, result.appFile.status);
    assert.notEqual(result.appFile.status, 'failed');
    const policy = fs.existsSync(policyFile) ? JSON.parse(fs.readFileSync(policyFile, 'utf8')) : {};
    const report = { artifactSha256: crypto.createHash('sha256').update(html).digest('hex'), browserVersion: browser.version(),
      cases: result, observedPolicy: { wildcardBlocked: policy.URLBlocklist?.includes('*') ?? null,
        allowsFile: policy.URLAllowlist?.some(entry => entry === '*' || entry.startsWith('file:')) ?? null },
      policyModified: false };
    fs.writeFileSync(path.join(root, 'test-results', 'launch-policy-results.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
