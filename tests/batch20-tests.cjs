/* Focused integration coverage against the built application. No real profiles or external providers. */
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'focusflow_v5_19.html'), 'utf8');
const webkitRun = process.argv.includes('--webkit');
const results = [];
const clock = new Date('2026-11-21T08:30:00Z');
let browser, server, origin;
async function check(name, execute) {
 if(process.env.FOCUSFLOW_TEST_FILTER&&!new RegExp(process.env.FOCUSFLOW_TEST_FILTER).test(name))return;
 const context = await browser.newContext({viewport:{width:1280,height:900}, timezoneId:'Asia/Kolkata', reducedMotion:'reduce', acceptDownloads:true});
 const page = await context.newPage();page.setDefaultTimeout(30000);
 const errors = [], external = [];
 const record = {id:'saved', date:'2026-11-21', minutes:15, notes:'Synthetic session'};
 await context.route('**/*', route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());return route.abort();
 });
 await page.addInitScript(data=>{
  if(window!==top)return;
  globalThis.policyViolations=[];
  addEventListener('securitypolicyviolation',event=>policyViolations.push({directive:event.effectiveDirective,blocked:event.blockedURI.split(':')[0]}));
  if(!localStorage.getItem('test-entry')){
   localStorage.setItem('focusflowV5FocusLog',JSON.stringify([data]));
   localStorage.setItem('test-entry','1');
  }
 },record);
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.clock.install({time:clock});
  await page.goto(origin+'/');await page.waitForFunction(()=>window.FF?.ready,{timeout:30000});
  await execute(page,context);
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  assert.deepEqual(await page.evaluate(()=>policyViolations),[]);
  results.push({name,pass:true});console.log('PASS',name);
 }catch(error){results.push({name,pass:false,error:error.message});console.error('FAIL',name,error.message)}
 finally{await context.close()}
}
(async()=>{
 server=http.createServer((request,response)=>{
  const pathname=new URL(request.url,'http://127.0.0.1').pathname;
  if(pathname==='/'){response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"frame-ancestors 'none'"});response.end(html)}
  else if(pathname==='/api/foundation'){response.writeHead(200,{'Content-Type':'application/json'});response.end(fs.readFileSync(path.join(root,'production/api/foundation')))}
  else{response.writeHead(404);response.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port;
 browser=await (webkitRun?webkit:chromium).launch(webkitRun?{executablePath:process.env.FOCUSFLOW_ENGINE_PATH||undefined}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 await check('Local HTTP launch, embedded font and hash policy, keyboard navigation and serialized handler inventory',async page=>{
  const state=await page.evaluate(async()=>{
   await document.fonts.ready;
   return {fonts:[...document.fonts].map(font=>font.status),attrs:[...document.querySelectorAll('*')].flatMap(node=>node.getAttributeNames().filter(name=>name.startsWith('on'))),policy:document.querySelector('meta[http-equiv="Content-Security-Policy"]').content};
  });
  assert(state.fonts.includes('loaded'));assert.deepEqual(state.attrs,[]);
  assert.match(state.policy,/script-src 'sha256-[^']+'; script-src-attr 'none'/);
  const timerLink=page.locator('.nav button[data-page="pomodoro"]');
  await timerLink.focus();await page.keyboard.press('Enter');
  await page.locator('#pomodoroPage').waitFor({state:'visible'});
  await page.locator('[data-ff-mode="short"]').press('Enter');
  assert.equal(await page.locator('[data-ff-mode="short"]').getAttribute('aria-pressed'),'true');
 });
 await check('Idle timer checkpoints do not overwrite newer focus history or write storage',async page=>{
  const result=await page.evaluate(()=>{
   const old=v5FocusLog[0],newer={...old,notes:'Newer review'};
   localStorage.setItem('focusflowV5FocusLog',JSON.stringify([newer]));
   const before=FFStorage.metrics.writes;
   FF.timer.checkpoint();FF.timer.checkpoint();
   return {notes:JSON.parse(localStorage.getItem('focusflowV5FocusLog'))[0].notes,writes:FFStorage.metrics.writes-before};
  });
  assert.deepEqual(result,{notes:'Newer review',writes:0});
 });
 await check('A completed timer retries quota failure and merges newer records exactly once',async page=>{
  await page.evaluate(()=>{setPomodoroPreset(1);togglePomodoro();
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){if(key==='focusflowV5FocusLog')throw new DOMException('Synthetic quota','QuotaExceededError');return set.call(this,key,value)};
   globalThis.restoreWrites=()=>{Storage.prototype.setItem=set};
  });
  await page.clock.runFor(61000);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('focusflowV5FocusLog')).length),1);
  await page.evaluate(()=>{
   restoreWrites();
   const latest=JSON.parse(localStorage.getItem('focusflowV5FocusLog'));latest[0].notes='Updated while saving';
   localStorage.setItem('focusflowV5FocusLog',JSON.stringify(latest));
   FF.timer.checkpoint();FF.timer.checkpoint();
  });
  const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('focusflowV5FocusLog')));
  assert.equal(records.length,2);assert.equal(new Set(records.map(row=>row.id)).size,2);assert.equal(records[0].notes,'Updated while saving');
 });
 await check('A failed generation read refuses mutation and the same workspace recovers',async page=>{
  const state=await page.evaluate(()=>{
   const key='focusflowV5FocusLog',before=localStorage.getItem(key),get=Storage.prototype.getItem;
   Storage.prototype.getItem=function(name){if(name==='focusflowDataGeneration')throw new DOMException('Synthetic read failure','SecurityError');return get.call(this,name)};
   let saved;
   try{saved=FFStorage.setItem(key,'[]');FF.timer.tick()}finally{Storage.prototype.getItem=get}
   return [saved,localStorage.getItem(key)===before,FFStorage.setItem(key,before)];
  });
  assert.deepEqual(state,[false,true,true]);
 });
 await check('Closing a background dialog preserves the top dialog focus',async page=>{
  const focused=await page.evaluate(()=>{
   FF.dialog('qQuickModal');FF.dialog('qCommandModal');
   const input=document.getElementById('qCommandInput');input.focus();
   FF.closeDialog('qQuickModal');return {focus:document.activeElement.id,top:FF.dialogs.top?.id};
  });
  assert.deepEqual(focused,{focus:'qCommandInput',top:'qCommandModal'});
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>FF.dialogs.open),false);
 });
 await check('Calendar weekly buckets preserve month boundaries and exception visibility',async page=>{
  const dates=await page.evaluate(()=>{
   const e={id:'weekly-demo',title:'Weekly',start:'2024-12-30',time:'',duration:0,repeat:'weekly',end:'2025-01-31',lead:null,exceptions:{'2025-01-06':null}};
   const monthly={...e,id:'month-demo',title:'Monthly',start:'2024-12-31',repeat:'monthly',end:'',exceptions:{}};
   FF.events.write(null,e);FF.events.write(null,monthly);
   return ['2024-12-29','2024-12-30','2024-12-31','2025-01-06','2025-01-13','2025-02-03','2025-02-28'].map(day=>FF.events.on(day).map(item=>item.title));
  });
  assert.deepEqual(dates,[[],['Weekly'],['Monthly'],[],['Weekly'],[],['Monthly']]);
 });
 const report={artifactSha256:crypto.createHash('sha256').update(html).digest('hex'),engine:webkitRun?'WebKit':'Chromium',version:browser.version(),tests:results,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length};
 fs.writeFileSync(path.join(process.env.FOCUSFLOW_TEST_OUT||path.join(root,'test-results'),webkitRun?'batch20-webkit-results.json':'batch20-results.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.failed?1:0;
})().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{await browser?.close();server?.close()});
