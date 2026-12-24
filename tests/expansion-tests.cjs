/* Release 18 feature checks. Each case starts in a new synthetic browser context. */
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname,'..');
const html = fs.readFileSync(path.join(root,'focusflow_v5_20.html'),'utf8');
const artifactSha256 = crypto.createHash('sha256').update(html).digest('hex');
const out = process.env.FOCUSFLOW_TEST_OUT || path.join(root,'test-results');
const results = [], layout = [];
const task = (id, more={}) => ({id,title:id,date:'',time:'',duration:25,priority:'normal',done:false,...more});
const records = [task('Essay',{tags:['study']}),task('Read'),task('Review',{dependsOn:'Read'})];
const seed = {focusflowPreferences:{studentMode:true,onboardingDismissed:true}, focusflowHabits:[],focusflowV5Tasks:records,
 focusflowSubjects:[{id:'bio',name:'Biology',color:'green',weeklyGoalMinutes:60,archived:false}]};
let browser;
async function test(name,run,data=seed){
 if(process.env.FOCUSFLOW_TEST_FILTER&&!new RegExp(process.env.FOCUSFLOW_TEST_FILTER).test(name))return;
 const ctx=await browser.newContext({viewport:{width:1280,height:900},timezoneId:'America/New_York',reducedMotion:'reduce'});
 try{
  await ctx.route('**/*',r=>r.fulfill({contentType:'text/html',body:html}));
  await ctx.addInitScript(data=>{if(localStorage.getItem('test-fixture'))return;for(const [k,v] of Object.entries(data))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem('test-fixture','yes')},data);
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('https://isolated.test/');await p.waitForFunction(()=>window.FF?.ready);
  await p.evaluate(()=>{showPage('tasks');FF.selectTaskView('all')});
  await run(p);assert.deepEqual(errors,[]);results.push({name,pass:true});console.log('PASS',name);
 }catch(e){results.push({name,pass:false,error:e.message});console.error('FAIL',name,e.message)}
 finally{await ctx.close()}
}
async function select(p,names){
 await p.locator('#bulkToggle').click();
 for(const name of names)await p.getByRole('checkbox',{name:'Select '+name,exact:true}).check();
}
async function apply(p,value){
 await p.locator('#bulkAction').selectOption(value);await p.locator('#bulkApply').click();
}
async function state(p){return p.evaluate(()=>JSON.parse(localStorage.getItem('focusflowV5Tasks')))}
async function refresh(p){await p.reload();await p.waitForFunction(()=>window.FF?.ready);await p.evaluate(()=>{showPage('tasks');FF.selectTaskView('all')})}
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 await test('Custom interval submitted through the editor survives refresh, keeps its reminder lead and avoids duplicate occurrences',async p=>{
  await p.evaluate(()=>openTaskEditor());await p.locator('#v5TaskName').fill('Interval review');
  await p.locator('#qTaskAdvanced').evaluate(n=>n.open=true);await p.locator('#qTaskRepeat').selectOption('interval');
  await p.locator('#repeatInterval').fill('4');await p.locator('#p14TaskReminder').fill('35');
  const lead=Number(await p.locator('#p14TaskReminder').inputValue());
  await p.locator('#v5TaskForm button[type=submit]').click();
  assert(await p.locator('#v5TaskModal').isHidden());await refresh(p);
  const r=await p.evaluate(()=>{FF.ensureOccurrences();const s=FF.series[0];return {repeat:s.repeat,n:s.intervalDays,dates:v5Tasks.filter(t=>t.seriesId===s.id).map(t=>[t.date,t.reminderLeadMinutes]),start:s.start}});
  assert.equal(r.repeat,'interval');assert.equal(r.n,4);assert(r.dates.length>=7);assert.equal(new Set(r.dates.map(x=>x[0])).size,r.dates.length);
  for(const [d,minutes] of r.dates){assert.equal((Date.parse(d)-Date.parse(r.start))/86400000%4,0);assert.equal(minutes,lead)}
 });
 await test('Recurrence uses civil days across spring and autumn DST and clamps month-end from original anchor',async p=>{
  const dates=await p.evaluate(()=>['2028-03-11','2028-11-04','2028-01-31'].map((start,i)=>FF.student.seriesDates({start,repeat:i===2?'monthly':'interval',intervalDays:2,skipped:{}},start,FF.shift(start,i===2?60:4))));
  assert.deepEqual(dates,[['2028-03-11','2028-03-13','2028-03-15'],['2028-11-04','2028-11-06','2028-11-08'],['2028-01-31','2028-02-29','2028-03-31']]);
 });
 await test('Invalid repeat intervals and saved-filter records are rejected at backup validation',async p=>{
  const rejected=await p.evaluate(()=>{const s={id:'x',title:'Check',start:'2027-02-01',repeat:'interval',duration:25,time:'',priority:'normal',skipped:{}};return [[0,1.5,366].every(intervalDays=>!FF.valid.series({...s,intervalDays})),(()=>{try{FF.validateBackup({app:'FocusFlow',format:1,data:{focusflowPreferences:JSON.stringify({savedTaskViews:[{}]})}});return false}catch{return true}})()]});assert.deepEqual(rejected,[true,true]);
 });
 await test('Bulk priority changes only selected rows and persists',async p=>{
  await select(p,['Essay','Review']);await apply(p,'high');await refresh(p);assert.deepEqual((await state(p)).map(t=>t.priority),['high','normal','high']);
 });
 await test('Bulk completion enforces external prerequisites and accepts a selected prerequisite with its dependent',async p=>{
  await select(p,['Essay','Review']);await apply(p,'complete');assert((await state(p)).every(t=>!t.done));
  await p.getByRole('checkbox',{name:'Select Read',exact:true}).check();await apply(p,'complete');assert((await state(p)).every(t=>t.done&&t.completedAt));
 });
 await test('Bulk delete confirmation permits cancel and blocks a surviving prerequisite link',async p=>{
  await select(p,['Read']);await apply(p,'delete');await p.locator('#qConfirmModal .cancel').click();assert.equal((await state(p)).length,3);
  await apply(p,'delete');await p.locator('#qConfirmAccept').click();assert.equal((await state(p)).length,3);
  await p.getByRole('checkbox',{name:'Select Review',exact:true}).check();await apply(p,'delete');await p.locator('#qConfirmAccept').click();assert.deepEqual((await state(p)).map(t=>t.id),['Essay']);
 });
 await test('Bulk deletion skips just the selected repeating instance',async p=>{
  const first=await p.evaluate(()=>{const day=v5Today();FF.commitTasks(v5Tasks,[{id:'ser',title:'Series',start:day,end:FF.shift(day,2),repeat:'daily',duration:25,time:'',priority:'normal',skipped:{}}]);FF.ensureOccurrences();FF.renderTasks();return day});
  await p.locator('#bulkToggle').click();await p.locator('[data-task-id="ser@'+first+'"] [aria-label="Select Series"]').check();await apply(p,'delete');await p.locator('#qConfirmAccept').click();
  await refresh(p);assert.deepEqual(await p.evaluate(first=>[FF.series[0].skipped[first],v5Tasks.filter(t=>t.seriesId==='ser').length],first),[true,2]);
 });
 await test('Bulk actions reject a newer edit and preserve records on a storage error',async p=>{
  await select(p,['Essay']);await p.evaluate(()=>FF.taskMutation(ts=>{ts.find(t=>t.id==='Essay').title='New title'}));await apply(p,'high');
  assert.equal((await state(p))[0].priority,'normal');await p.locator('#bulkToggle').click();await select(p,['New title']);
  await p.evaluate(()=>{const put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='focusflowV5Tasks')throw new DOMException('Synthetic quota','QuotaExceededError');return put.call(this,k,v)}});
  await apply(p,'high');assert.equal((await state(p))[0].priority,'normal');
 });
 await test('Named task views restore filters, sorting and subject after reload, survive backup and delete independently',async p=>{
  await p.locator('#qFilterTag').selectOption('study');await p.locator('#pTaskSort').selectOption('priority');
  await p.locator('.task-utilities summary').filter({hasText:'Saved views'}).click();await p.locator('#savedViewName').fill('Study queue');await p.locator('#saveViewForm button').click();
  const saved=await p.locator('#savedViewMenu').inputValue();assert(saved);await refresh(p);
  await p.locator('.task-utilities summary').filter({hasText:'Saved views'}).click();await p.locator('#savedViewMenu').selectOption(saved);await p.locator('#openSavedView').click();
  assert.equal(await p.locator('#pTaskSort').inputValue(),'priority');assert.equal(await p.locator('#qFilterTag').inputValue(),'study');assert.equal(await p.locator('#qTaskList .q-task-row').count(),1);
  assert(await p.evaluate(()=>{let payload;FF.download=v=>payload=v;FF.exportBackup();return JSON.parse(FF.validateBackup(payload).focusflowPreferences).savedTaskViews.length===1}));
  await p.locator('#removeSavedView').click();await p.locator('#qConfirmAccept').click();assert.equal(await p.locator('#savedViewMenu option').count(),1);assert.equal((await state(p)).length,3);
 });
 await test('Projects group linked tasks across dates and open the real filtered records',async p=>{
  await p.evaluate(()=>FF.taskMutation(tasks=>{tasks[0].tags=['project:Course'];tasks[1].tags=['project:Course'];tasks[1].done=true}));
  await p.locator('summary').filter({hasText:/^Projects$/}).click();
  await p.locator('#projectGroups button').waitFor({state:'visible'});
  assert.match(await p.locator('#projectGroups').innerText(),/1 \/ 2 tasks complete/);
  await p.locator('#projectGroups button').click();assert.equal(await p.locator('#qTaskList .q-task-row').count(),2);assert.equal(await p.locator('#qFilterTag').inputValue(),'project:Course');
 });
 await test('Spaced review suggestions use recorded confidence, one step per local day and recalculate on removal',async p=>{
  const dates=await p.evaluate(()=>{const history=[],t={history};const sequence=[];for(const [at,confidence]of [['2026-01-02T04:30:00Z',5],['2026-01-02T04:45:00Z',5],['2026-01-03T17:00:00Z',4],['2026-01-06T18:00:00Z',1]]){history.push({at,confidence});sequence.push(FF.student.nextReview(t).day)}history.pop();sequence.push(FF.student.nextReview(t).day);return sequence});
  assert.deepEqual(dates,['2026-01-02','2026-01-02','2026-01-06','2026-01-07','2026-01-06']);
 });
 await test('Quick study uses the existing subject-aware editor and the daily planner identifies an exam',async p=>{
  await p.locator('#qGlobalAdd').click();await p.locator('#qQuickModal [data-quick=study]').click();assert.equal(await p.locator('#stTaskKind').inputValue(),'study');await p.keyboard.press('Escape');
  await p.evaluate(()=>{FF.taskMutation(ts=>ts.push({id:'exam-test',title:'Biology exam',academicKind:'exam',subjectId:'bio',date:v5Today(),time:'10:00',duration:60,done:false,priority:'normal'}));showPage('dashboard');FF.flushRender(true)});
  assert.match(await p.locator('#pDailyTimeline').innerText(),/Exam\s+Biology exam/);
 });
 await test('Overdue and saved subject views respect assignment deadlines independently of scheduled work',async p=>{
  await p.evaluate(()=>FF.taskMutation(ts=>ts.push({id:'lab',title:'Lab paper',subjectId:'bio',academicKind:'assignment',date:FF.shift(v5Today(),2),dueDate:FF.shift(v5Today(),-1),duration:30,priority:'high',done:false})));
  await p.evaluate(()=>FF.selectTaskView('overdue'));
  await p.locator('#stTaskSubjectFilter').selectOption('bio');
  assert.equal(await p.locator('#qTaskList [data-task-id="lab"]').count(),1);
  await p.locator('.task-utilities summary').filter({hasText:'Saved views'}).click();
  await p.locator('#savedViewName').fill('Late Biology');
  await p.locator('#saveViewForm button').click();
  const id=await p.locator('#savedViewMenu').inputValue();assert(id);
  await refresh(p);await p.locator('.task-utilities summary').filter({hasText:'Saved views'}).click();
  await p.locator('#savedViewMenu').selectOption(id);await p.locator('#openSavedView').click();
  assert.equal(await p.locator('#stTaskSubjectFilter').inputValue(),'bio');
  assert.equal(await p.evaluate(()=>FF.taskView),'overdue');
  assert.deepEqual(await p.locator('#qTaskList .q-task-row').evaluateAll(rows=>rows.map(r=>r.dataset.taskId)),['lab']);
 });
 await test('Completing a past scheduled habit repairs its streak and undo restores the prior history',async p=>{
  const result=await p.evaluate(()=>{
   const today=v5Today(),first=FF.shift(today,-2),gap=FF.shift(today,-1);
   const habit={id:'read',name:'Read',category:'Study',createdDate:first,schedule:'daily',weekdays:[0,1,2,3,4,5,6],history:{[first]:true,[today]:true},journal:{[gap]:'Recorded separately'},skipped:{}};
   FFStorage.commit({focusflowHabits:JSON.stringify([habit])});habits=[habit];
   const before=v5Streak(habits[0]).current;
   if(!FF.setHabitDay('read',gap,'done'))throw Error('Past check-in failed');
   const after=v5Streak(habits[0]).current;
   FF.undoHabit('read');
   return [before,after,v5Streak(habits[0]).current,habits[0].journal[gap]];
  });
  assert.deepEqual(result,[1,3,1,'Recorded separately']);
 });
 await test('New task controls: axe, keyboard access and responsive layout in both themes',async p=>{
  await p.locator('.task-utilities summary').filter({hasText:'Saved views'}).focus();await p.keyboard.press('Enter');await p.locator('#bulkToggle').focus();await p.keyboard.press('Enter');await p.evaluate(require('node:fs').readFileSync(process.env.AXE_PATH||require.resolve('axe-core/axe.min.js'),'utf8'));
  for(const width of [320,768,1440])for(const theme of ['dark','light']){
   await p.setViewportSize({width,height:920});await p.evaluate(theme=>applyGlobalTheme(theme),theme);
   const sample=await p.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,issues:(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))}));
   layout.push({width,theme,...sample});if(width===768&&theme==='dark'){await p.locator('.task-utilities').filter({has:p.locator('#bulkToggle')}).scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,'task-tools-tablet.png')})}
  }
  assert(layout.every(x=>!x.overflow&&!x.issues.length),JSON.stringify(layout));
 });
 await browser.close();
 const report={artifactSha256,tests:results,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,layout};
 fs.writeFileSync(path.join(out,'expansion-results.json'),JSON.stringify(report,null,2));console.log(report.passed,report.failed);process.exitCode=report.failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
