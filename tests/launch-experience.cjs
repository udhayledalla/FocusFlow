/* Local-only launch checks. Disposable profiles, no external requests. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium, webkit } = require('playwright');
const { startStaticRelease, publicDir } = require('./fixtures/static-release.cjs');
const useWebKit = process.argv.includes('--webkit');
const engine = useWebKit ? 'webkit' : 'chromium';
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const report = {
  artifactSha256: digest(path.join(publicDir, 'index.html')),
  landingSha256: digest(path.join(publicDir, 'welcome.html')), engine, tests: [], scans: []
};
const axe = fs.readFileSync(process.env.AXE_PATH || require.resolve('axe-core/axe.min.js'), 'utf8');
const out = path.resolve(__dirname, '../test-results');
(async () => {
  const site = await startStaticRelease();
  let browser;
  try {
    browser = await (useWebKit ? webkit : chromium).launch({
      executablePath: useWebKit ? process.env.FOCUSFLOW_ENGINE_PATH : process.env.CHROMIUM_PATH
    });
    report.browserVersion = browser.version();
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ colorScheme: theme, reducedMotion: 'reduce' });
      try {
        const page = await context.newPage(), external = [];
        await context.route('**/*', route => {
          if (new URL(route.request().url()).origin === site.origin) return route.continue();
          external.push(route.request().url()); return route.abort();
        });
        const response = await page.goto(site.origin + '/welcome.html');
        assert.equal(response.status(), 200);
        assert.equal(await page.title(), 'FocusFlow · Plan your day');
        assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
        await page.evaluate(axe);
        for (const width of [320, 768, 1440]) {
          await page.setViewportSize({width, height: 900});
          const scan = await page.evaluate(async () => ({
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            violations: (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v => v.id)
          }));
          report.scans.push({theme,width,...scan});
          assert.deepEqual(scan, {overflow:false,violations:[]});
          if (!useWebKit && ((theme==='dark' && width===1440)||(theme==='light' && width===320)))
            await page.screenshot({path:path.join(out,'welcome-'+theme+'-'+width+'.png'),fullPage:true});
        }
        await page.keyboard.press('Tab');
        // Some platform keyboard preferences skip links. Explicit focus still exercises Enter.
        const open = page.getByRole('link',{name:'Open FocusFlow'});
        await open.focus(); await open.press('Enter');
        await page.waitForFunction(() => window.FF?.ready);
        const guide=page.locator('#ffStartGuide');
        await guide.locator('summary').press('Enter');
        assert(await guide.locator('ol').isVisible());
        assert.equal(await guide.locator('li').count(),3);
        await page.locator('#xStartSetup').press('Enter');
        const mode=page.locator('#xSetupMode');
        assert.equal(await mode.getAttribute('aria-describedby'),'xSetupModeHelp');
        await mode.selectOption('student');
        assert((await page.locator('#xSetupModeHelp').innerText()).length > 15);
        await page.locator('#xSetupPause').press('Enter');
        await page.reload(); await page.waitForFunction(() => window.FF?.ready);
        assert.deepEqual(await page.evaluate(() => [v5Tasks.filter(x=>x.sample53).length,habits.filter(x=>x.sample53).length]),[0,0]);
        assert.deepEqual(external,[]);
        report.tests.push({name:theme+' landing, keyboard entry, first-use guide, mode description, optional examples and reload',pass:true});
      } finally { await context.close(); }
    }
  } catch(error) {
    report.tests.push({name:'Launch experience',pass:false,error:String(error.stack)});
    process.exitCode=1;
  } finally {
    if(browser) await browser.close();
    await site.close();
    fs.writeFileSync(path.join(out,'launch-experience-'+engine+'-results.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify(report));
  }
})();
