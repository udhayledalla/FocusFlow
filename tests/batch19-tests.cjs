/* All app storage and dates below belong to isolated synthetic browser contexts. */
const {chromium,webkit}=require('playwright');
const webkitRun=process.argv.includes('--webkit');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.FOCUSFLOW_TEST_OUT||path.join(root,'test-results'),html=fs.readFileSync(path.join(root,'focusflow_v5_20.html'),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex'),report={artifactSha256:sha(html),tests:[],layouts:[],measurements:{}};
const fixture=['Write','Read','Check','Guide'].map(title=>({id:title,title,date:'',time:'',duration:30,priority:'normal',done:false}));
const base={focusflowV5Tasks:fixture,focusflowHabits:[{id:'habit',name:'Read daily',schedule:'daily',history:{'2026-12-01':true},skipped:{},journal:{'2026-12-01':'Synthetic journal'}}],focusflowPreferences:{studentMode:true}};
let browser;
async function test(name,fn,zone='America/New_York'){
 if(process.env.FOCUSFLOW_TEST_FILTER&&!new RegExp(process.env.FOCUSFLOW_TEST_FILTER).test(name))return;
 const ctx=await browser.newContext({timezoneId:zone,viewport:{width:1024,height:900},reducedMotion:'reduce'});
 try{
  await ctx.addInitScript(data=>{if(!localStorage.getItem('fixture')){for(const [k,v]of Object.entries(data))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem('fixture','1')}},base);
  await ctx.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
  const p=await ctx.newPage();p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-02T17:00:00Z'));await p.goto('https://batch19.test/app');await p.waitForFunction(()=>window.FF?.ready);
  await fn(p,ctx);assert.deepEqual(errors,[]);report.tests.push({name,pass:true});console.log('PASS',name);
 }catch(e){report.tests.push({name,pass:false,error:e.message});console.error('FAIL',name,e.message)}finally{await ctx.close()}
}
async function cal(p){await p.evaluate(()=>showPage('calendar'));await p.locator('#eventNew').waitFor({state:'visible'})}
// Keep the WebKit event form checks operable when the WPE pointer driver stalls.
const activate=locator=>webkitRun?locator.press('Enter'):locator.click();
async function eventForm(p,title,opts={}){
 await activate(p.locator('#eventNew'));await p.locator('#eventName').fill(title);
 if(opts.day)await p.locator('#eventDate').fill(opts.day);
 if(opts.time){
  const allDay=p.locator('#eventAllDay');
  if(webkitRun){if(await allDay.isChecked())await allDay.press('Space')}else await allDay.uncheck();
  await p.locator('#eventTime').fill(opts.time);await p.locator('#eventDuration').fill('30');
 }
 if(opts.repeat)await p.locator('#eventRepeat').selectOption(opts.repeat);
 if(opts.lead!=null)await p.locator('#eventLead').fill(String(opts.lead));
 await activate(p.locator('#eventForm [type=submit]'));
}
(async()=>{browser=await (webkitRun?webkit:chromium).launch(webkitRun?{executablePath:process.env.FOCUSFLOW_ENGINE_PATH||undefined,headless:true}:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});report.browser=browser.version();
await test('Visual task relationships, combined prerequisites, reference links, status filters and text search',async p=>{
 await p.evaluate(()=>{showPage('tasks');FF.selectTaskView('all')});await activate(p.locator('[data-task-id="Write"]').getByRole('button',{name:'Links',exact:true}).first());
 for(const [task,kind]of [['Read',0],['Check',0],['Guide',1]]){await p.locator('#linksCandidate').selectOption(task);await activate(p.locator('#linksAdd'+kind))}
 await activate(p.locator('#linksSave'));await p.locator('#linksModal').waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>FF.completeTask('Write',true)),false);
 await activate(p.locator('#linksPanel summary'));await p.locator('#linksState').selectOption('Blocked');await p.locator('#linksQuery').fill('Guide');assert.match(await p.locator('#linksList').innerText(),/Read, Check/);
 assert(await p.evaluate(()=>FF.experience.searchIndex().some(x=>x.title==='Write'&&x.text.includes('guide'))));
 assert.equal(await p.evaluate(()=>{FF.completeTask('Read',true);return FF.completeTask('Write',true)}),false);
 assert(await p.evaluate(()=>{FF.completeTask('Check',true);return !FF.isBlocked(v5Tasks.find(t=>t.id==='Write'))&&FF.completeTask('Write',true)}));
 await p.locator('#linksState').selectOption('Completed');assert.match(await p.locator('#linksList').innerText(),/Write/);
});
await test('Cycle rejection and stale edits keep the latest links intact',async(p,ctx)=>{
 const b=await ctx.newPage();await b.goto('https://batch19.test/app');await b.waitForFunction(()=>window.FF?.ready);
 const original=await p.evaluate(()=>FF.clone(v5Tasks[0]));
 assert(await b.evaluate(()=>FF.relationships.save('Write',v5Tasks[0],['Read','Check'],['Guide'])));
 assert.equal(await p.evaluate(old=>FF.relationships.save('Write',old,[],[]),original),false);
 assert.equal(await b.evaluate(()=>FF.relationships.save('Check',v5Tasks[2],['Write'],[])),false);
 assert.deepEqual(await b.evaluate(()=>FF.parents(v5Tasks[0])),['Read','Check']);
});
await test('Create, edit, search and delete a literal all-day event using the calendar',async p=>{
 await cal(p);await eventForm(p,'Workshop <draft>');await p.locator('#eventModal').waitFor({state:'hidden'});
 const list=p.locator('#eventList');assert.match(await list.innerText(),/Workshop <draft>/);assert.equal(await list.locator('draft').count(),0);
 await activate(list.getByRole('button'));await p.locator('#eventName').fill('New workshop');await activate(p.locator('#eventForm [type=submit]'));
 await p.reload();await p.waitForFunction(()=>window.FF?.ready);await cal(p);
 assert(await p.evaluate(()=>FF.experience.searchIndex().some(x=>x.kind==='Event'&&x.title==='New workshop')));
 await p.locator('#eventFilter').fill('other');assert.match(await list.innerText(),/No matching/);await p.locator('#eventFilter').fill('');
 for(const view of ['week','day','month']){await activate(p.locator('.ff3-view-button[data-view="'+view+'"]'));assert.match(await p.locator('#calendarPage').innerText(),/New workshop/)}
 await activate(list.getByRole('button'));await activate(p.locator('#eventDelete'));await activate(p.locator('#qConfirmAccept'));assert.equal(await p.evaluate(()=>FF.events.records.length),0);
});
await test('Timed recurring series across years and short months, edit one date and skip another',async p=>{
 await cal(p);await eventForm(p,'Month close',{day:'2026-12-31',time:'14:00',repeat:'monthly',lead:15});await p.locator('#eventModal').waitFor({state:'hidden'});
 assert.deepEqual(await p.evaluate(()=>['2026-12-31','2027-01-31','2027-02-28','2027-03-30'].map(d=>FF.events.on(d).length)),[1,1,1,0]);
 await p.evaluate(()=>FF.events.open(FF.events.records[0],'2027-01-31'));await p.locator('#eventName').fill('January review');await p.locator('#eventTime').fill('15:00');await activate(p.locator('#eventForm [type=submit]'));
 await p.evaluate(()=>FF.events.open(FF.events.records[0],'2027-02-28'));await activate(p.locator('#eventDelete'));await activate(p.locator('#qConfirmAccept'));
 await p.reload();await p.waitForFunction(()=>window.FF?.ready);assert.deepEqual(await p.evaluate(()=>['2026-12-31','2027-01-31','2027-02-28','2027-03-31'].map(d=>FF.events.on(d)[0]?.title||null)),['Month close','January review',null,'Month close']);
});
await test('Event and task overlap warning, cancellation and intentional overlap',async p=>{
 await cal(p);await p.evaluate(()=>FF.taskMutation(ts=>ts.push({id:'overlap',title:'Reserved time',date:v5Today(),time:'13:00',duration:30,done:false})));
 await eventForm(p,'Meeting',{time:'13:15'});assert.match(await p.locator('#qConfirmText').innerText(),/Reserved time/);
 await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>FF.events.records.length),0);
 await activate(p.locator('#eventForm [type=submit]'));await activate(p.locator('#qConfirmAccept'));await eventForm(p,'Second meeting',{time:'13:40'});
 assert.match(await p.locator('#qConfirmText').innerText(),/Meeting/);await activate(p.locator('#qConfirmAccept'));
 assert.equal(await p.evaluate(()=>FF.events.records.length),2);
});
for(const [zone,expected]of [['America/New_York',0],['Asia/Kolkata',1]])await test('Weekly event local dates and spring clock change in '+zone,async p=>{
 const count=await p.evaluate(()=>{const e={id:'dst',title:'Sunday review',start:'2027-03-07',time:'02:30',duration:15,repeat:'weekly',end:'',exceptions:{},lead:null};FF.events.write(null,e);return [FF.events.on('2027-03-14').length,FF.events.on('2027-03-21').length]});assert.deepEqual(count,[expected,1]);
},zone);
await test('Opt-in event reminder respects its local lead and pending receipt identity',async p=>{
 await p.evaluate(()=>{FF.savePreferences({reminders:true,engagement14:{reminders:{events:true}}});FF.events.write(null,{id:'alert',title:'Seminar',start:v5Today(),time:'12:10',duration:20,repeat:'none',end:'',exceptions:{},lead:10})});
 const keys=()=>p.evaluate(async()=>(await FF.reminders14.candidates()).filter(x=>x.kind==='calendarEvent'&&x.id==='alert').map(x=>x.key));
 const legacyKey=await p.evaluate(()=>FF.reminders14.key(['event','calendar:alert',v5Today(),'12:10',10]));
 const first=await keys();assert.deepEqual(first,[legacyKey]);assert.deepEqual(await keys(),first);
 await p.evaluate(()=>FF.savePreferences({engagement14:{reminders:{events:false}}}));assert.deepEqual(await keys(),[]);
});
await test('Habit archive, filter, reload and restore retain previous journal and completions',async p=>{
 await p.evaluate(()=>{showPage('habits');FF.openHabit('habit')});await activate(p.getByRole('button',{name:'Archive habit',exact:true}));
 assert.equal(await p.evaluate(()=>FF.isHabitDue(habits[0],v5Today())),false);await p.reload();await p.waitForFunction(()=>window.FF?.ready);
 await p.evaluate(()=>showPage('habits'));await p.locator('#sHabitStatus').selectOption('archived');assert.match(await p.locator('#qAllHabits').innerText(),/Read daily/);
 await p.evaluate(()=>FF.openHabit('habit'));await activate(p.getByRole('button',{name:'Restore habit',exact:true}));
 assert.deepEqual(await p.evaluate(()=>[habits[0].journal['2026-12-01'],habits[0].history['2026-12-01'],FF.archivedOn(habits[0],v5Today())]),['Synthetic journal',true,false]);
});
await test('25,000-record habit boundary, over-limit rejection and repeated history queries',async p=>{
 const metrics=await p.evaluate(()=>{let t=performance.now();const list=Array.from({length:25000},(_,i)=>({id:'h'+i,name:'Habit '+i}));FF.validEntry('focusflowHabits',JSON.stringify(list));const validateMs=performance.now()-t;let rejected=false;try{FF.validEntry('focusflowHabits',JSON.stringify([...list,{id:'last',name:'extra'}]))}catch{rejected=true}
 const h={...habits[0],createdDate:'2022-01-01',history:Object.fromEntries(FF.days('2022-01-01',v5Today()).map(d=>[d,true]))};t=performance.now();const first=v5Streak(h);for(let i=0;i<100;i++)v5Streak(h);return {validateMs,streakMs:performance.now()-t,days:first.longest,rejected}});assert(metrics.rejected);assert(metrics.days>1000);report.measurements=metrics;
});
await test('Stale calendar edits and write failures preserve saved events and the open draft',async(p,ctx)=>{
 await cal(p);await eventForm(p,'Initial');await p.locator('#eventModal').waitFor({state:'hidden'});
 await activate(p.locator('#eventList button'));await p.locator('#eventName').fill('Local draft');
 const other=await ctx.newPage();await other.goto('https://batch19.test/app');await other.waitForFunction(()=>window.FF?.ready);
 await other.evaluate(()=>{const r=FF.events.records[0];FF.events.write(r,{...r,title:'Updated elsewhere'})});
 await activate(p.locator('#eventForm [type=submit]'));assert.match(await p.locator('#eventError').innerText(),/changed/);assert.equal(await p.locator('#eventName').inputValue(),'Local draft');
 await p.keyboard.press('Escape');await activate(p.locator('#eventNew'));await p.locator('#eventName').fill('Unsaved draft');
 await p.evaluate(()=>{const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='focusflowCalendarEvents')throw new DOMException('Synthetic full storage','QuotaExceededError');return write.call(this,k,v)}});
 await activate(p.locator('#eventForm [type=submit]'));assert(await p.locator('#eventModal').isVisible());assert((await p.locator('#eventError').innerText()).length>0);
 assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('focusflowCalendarEvents')).map(r=>r.title)),['Updated elsewhere']);
});
await test('Edited occurrence is individually searchable and off-schedule backup exceptions are rejected',async p=>{
 await p.evaluate(()=>FF.events.write(null,{id:'series',title:'Weekly',time:'',duration:0,start:'2026-12-02',repeat:'weekly',end:'',lead:null,exceptions:{'2026-12-09':{title:'Specific review',time:'14:00',duration:15}}}));
 await p.evaluate(()=>FF.experience.searchIndex().find(r=>r.title==='Specific review').fn());assert.equal(await p.locator('#eventName').inputValue(),'Specific review');assert.equal(await p.locator('#eventDate').inputValue(),'2026-12-09');
 assert(await p.evaluate(()=>{const bad=structuredClone(FF.events.records);bad[0].exceptions['2026-12-10']=null;try{FF.validEntry('focusflowCalendarEvents',JSON.stringify(bad));return false}catch{return true}}));
});
await test('Historical archive intervals, schedule changes and local day boundaries',async p=>{
 const check=await p.evaluate(()=>{const h={...habits[0],createdDate:'2026-11-01',history:{'2026-11-30':true,'2026-12-01':true},archivePeriods:[{from:'2026-11-20',to:'2026-11-25'}],scheduleHistory:[{from:'2026-12-01',schedule:'weekdays',weekdays:[2,3]},{from:'2026-11-01',schedule:'daily',weekdays:[0,1,2,3,4,5,6]}]};return [FF.habitSchedule(h,'2026-11-21'),FF.habitSchedule(h,'2026-11-25'),FF.habitSchedule(h,'2026-12-03'),v5Streak(h).current]});assert.deepEqual(check,[false,true,false,2]);
 await p.clock.setFixedTime(new Date('2026-12-03T04:59:59Z'));assert.equal(await p.evaluate(()=>v5Today()),'2026-12-02');await p.clock.setFixedTime(new Date('2026-12-03T05:00:00Z'));assert.equal(await p.evaluate(()=>v5Today()),'2026-12-03');
});
await test('Editor accessibility, mobile layouts, Escape and focus management',async p=>{
 await cal(p);await p.evaluate(require('node:fs').readFileSync(process.env.AXE_PATH||require.resolve('axe-core/axe.min.js'),'utf8'));
 for(const width of [320,768,1440])for(const theme of ['light','dark']){
  await p.setViewportSize({width,height:900});await p.evaluate(t=>applyGlobalTheme(t),theme);
  for(const id of ['eventModal','linksModal']){
   if(id==='eventModal')await activate(p.locator('#eventNew'));else await p.evaluate(()=>FF.relationships.open('Write'));
   const result=await p.evaluate(async id=>({issues:(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),overflow:document.documentElement.scrollWidth>innerWidth+1,focused:document.getElementById(id).contains(document.activeElement)}),id);
   report.layouts.push({width,theme,id,...result});
   if(width===320&&theme==='dark')await p.screenshot({path:path.join(out,'batch19-'+(webkitRun?'webkit-':'')+id+'-mobile.png')});
   await p.keyboard.press('Shift+Tab');assert(await p.evaluate(id=>document.getElementById(id).contains(document.activeElement),id));await p.keyboard.press('Escape');assert(await p.locator('#'+id).isHidden());
  }
 }
 assert(report.layouts.every(r=>r.focused&&!r.overflow&&!r.issues.length),JSON.stringify(report.layouts.filter(r=>!r.focused||r.overflow||r.issues.length)));
});
await browser.close();report.passed=report.tests.filter(x=>x.pass).length;report.failed=report.tests.length-report.passed;fs.writeFileSync(path.join(out,webkitRun?'batch19-webkit-results.json':'batch19-results.json'),JSON.stringify(report,null,2));process.exitCode=report.failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
