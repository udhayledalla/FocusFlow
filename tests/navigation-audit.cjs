/* Navigate to each workspace section using the keyboard in a disposable context. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root,'focusflow_v5_19.html'),'utf8');
const states=[];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({reducedMotion:'reduce'});
  await context.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}));
  await context.addInitScript(()=>{if(!localStorage.getItem('focusflowPreferences'))localStorage.setItem('focusflowPreferences',JSON.stringify({studentMode:true}))});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('https://focusflow-keyboard.test/');await page.waitForFunction(()=>window.FF?.ready);
  const names=await page.locator('.nav button[data-page]:visible').evaluateAll(buttons=>buttons.map(button=>button.dataset.page));
  assert.deepEqual([...names].sort(),['assistant','calendar','dashboard','focus','habits','pomodoro','progress','settings','study','tasks']);
  for(const width of [390,768,1440])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});
   await page.evaluate(theme=>applyGlobalTheme(theme),theme);
   for(const name of names){
    const button=page.locator('.nav button[data-page="'+name+'"]');await button.focus();
    const focused=await button.evaluate(node=>node===document.activeElement&&node.matches(':focus-visible'));
    assert(focused,'Missing keyboard focus for '+name+' at '+width+' '+theme);
    await page.keyboard.press('Enter');
    await page.locator('#'+name+'Page').waitFor({state:'visible'});
    assert.equal(await button.getAttribute('aria-current'),'page',name+' current page');
    const back=await page.evaluate(()=>!document.querySelector('main').inert);
    assert(back,name+' workspace remains interactive');
    states.push({name,width,theme,keyboardFocus:true,currentPage:true});
   }
   const settings=page.locator('.nav button[data-page="settings"]');
   await settings.focus();await page.keyboard.press('Enter');
   const disclosure=page.locator('#xAbout summary'),open=page.getByRole('button',{name:'Open About FocusFlow',exact:true});
   if(!await open.isVisible()){await disclosure.focus();await page.keyboard.press('Enter')}
   await open.focus();
   assert(await open.evaluate(node=>node===document.activeElement&&node.matches(':focus-visible')));
   await page.keyboard.press('Enter');await page.locator('#aboutPage').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>FF.page),'about');
   states.push({name:'about',width,theme,keyboardFocus:true,currentPage:true});
  }
  assert.deepEqual(errors,[]);
  const report={artifactSha256:crypto.createHash('sha256').update(html).digest('hex'),keyboardStates:states.length,engines:['Chromium'],states};
  fs.writeFileSync(path.join(root,'test-results','navigation-audit-results.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Keyboard navigation states passed:',states.length);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
