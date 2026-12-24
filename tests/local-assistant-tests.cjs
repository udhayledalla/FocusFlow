/* Disposable workspace. The offline cases abort all network access after loading the exact release. */
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),output=path.join(root,'test-results');
const html=fs.readFileSync(path.join(root,'focusflow_v5_20.html'));
const isWebKit=process.argv.includes('--webkit'),engine=isWebKit?'webkit':'chromium';
const report={engine,artifactSha256:crypto.createHash('sha256').update(html).digest('hex'),tests:[],scans:[]};
const day='2026-12-09', task=(id,title,date,time,duration=25)=>({id,title,date,time,duration,done:false,priority:'normal'});
const seed={focusflowV5Tasks:[task('early','Prepare draft',day,''),task('late','Missed item','2026-12-08',''),task('meeting','Sync meeting',day,'10:10',15)],
 focusflowCalendarEvents:[{id:'event1',title:'Lab booking',start:day,end:'',time:'10:00',duration:30,repeat:'daily',exceptions:{},lead:null}],
 focusflowHabits:[{id:'h',name:'Stretch gently',schedule:'daily',createdDate:day,history:{},skipped:{},journal:{}}],
 focusflowV5FocusLog:[{id:'f',minutes:25,date:day}],focusflowSubjects:[{id:'bio',name:'Biology',color:'violet',weeklyGoalMinutes:90,archived:false}]};
(async()=>{
 const browser=await (isWebKit?webkit:chromium).launch({executablePath:isWebKit?process.env.FOCUSFLOW_ENGINE_PATH:process.env.CHROMIUM_PATH});
 const c=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'});
 const p=await c.newPage(),requests=[],errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html',body:html}):(requests.push(r.request().url()),r.abort()));
 await p.addInitScript(seed=>{for(const[k,v]of Object.entries(seed))localStorage.setItem(k,JSON.stringify(v))},seed);
 async function test(name,fn){try{await fn();report.tests.push({name,pass:true})}catch(e){report.tests.push({name,pass:false,error:String(e.stack)});process.exitCode=1}}
 try {
  await p.clock.setFixedTime(new Date(day+'T09:00:00Z'));await p.goto('https://focusflow.test/');await p.waitForFunction(()=>window.FF?.ready);
  await p.evaluate(()=>showPage('assistant'));await c.setOffline(true);
  await p.locator('#localFrom').fill('10:00');await p.locator('#localUntil').fill('11:00');
  async function ask(topic,goal=''){await p.locator('#localTopic').selectOption(topic);if(await p.locator('#localGoal').isVisible())await p.locator('#localGoal').fill(goal);
   await p.locator('#localGenerate').press('Enter');return p.locator('#localOutput').innerText()}
  const canonical=()=>p.evaluate(()=>[...Object.keys(localStorage)].filter(k=>['focusflowV5Tasks','focusflowHabits','focusflowSubjects','focusflowCalendarEvents','focusflowV5FocusLog'].includes(k)).sort().map(k=>localStorage.getItem(k)));
  const before=await canonical(),netBefore=requests.length;
  await test('Default excludes private records in every local topic',async()=>{
   for(const topic of ['goal','progress','priority','habit','space','study','day','focus']){
    const s=await ask(topic,topic==='goal'?'Write a report':'');assert(s.length);assert.doesNotMatch(s,/Missed item|Sync meeting|Lab booking|Stretch gently|Biology/)}
   assert.doesNotMatch(await p.locator('#a13Facts').innerText(),/25 min/);
  });
  await p.locator('#localUseRecords').check();
  await test('Daily plan fits event, buffer, task duration and reports overflow',async()=>{const s=await ask('day');assert.match(s,/10:35–11:00/);assert.match(s,/another window/);});
  await test('Explicit goal is used even with record permission',async()=>assert.match(await ask('day','Prepare a poster'),/Prepare a poster/));
  await test('Untimed requests ignore stale time inputs',async()=>{
   await p.locator('#localUntil').fill('09:00');
   assert.match(await ask('goal','Create slides'),/Create slides/);
   assert.equal(await ask('study'),'');
   assert.match(await p.locator('#localStatus').innerText(),/end after/);
   await p.locator('#localUntil').fill('11:00');
   assert.match(await ask('study','Diffusion'),/10:50 · Practise .5 min/);
  });
  await test('Priority and overdue list includes prior scheduled item',async()=>assert.match(await ask('priority'),/1 past-due.*Missed item/));
  await test('Goal breakdown uses entered goal and validation',async()=>{assert.match(await ask('goal','Submit a lab report'),/Submit a lab report/);assert.equal(await ask('goal'),'');assert.match(await p.locator('#localStatus').innerText(),/Enter a goal/)});
  await test('Study and focus suggestions fit free window',async()=>{assert.match(await ask('study'),/10:30–10:55 · Biology/);assert.match(await ask('focus','Edit my outline'),/10:30–10:55 · Edit my outline/)});
  await test('Habit routine and measured progress use opted-in data',async()=>{assert.match(await ask('habit'),/Stretch gently/);assert.match(await ask('progress'),/25 recorded focus minutes/)});
  await test('Free slots and overlaps distinguish commitments',async()=>{const s=await ask('space');assert.match(s,/30 min/);assert.match(s,/10:30–11:00/);assert.match(s,/Lab booking \/ Sync meeting/)});
  await test('Generation is read-only and offline, turning off access removes earlier output',async()=>{assert.deepEqual(await canonical(),before);assert.equal(requests.length,netBefore);await p.locator('#localUseRecords').uncheck();assert.equal(await p.locator('#localOutput').innerText(),'');assert(!await p.locator('#a13Facts').innerText().then(s=>s.includes('25 min')))});
  await test('Task planner rechecks an event introduced after preview before saving',async()=>{
   const result=await p.evaluate(()=>{
    const plan=FF.scheduleSuggestions({day:v5Today(),start:'11:00',end:'12:00',includeOverdue:true});const block=plan.planned[0];
    const e={...FF.events.records[0],id:'new-event',start:v5Today(),time:'11:00',duration:60,repeat:'none'};
    FF.events.write(null,e);const before=localStorage.getItem('focusflowV5Tasks');FF.applySuggestions(plan,[block.id]);
    return localStorage.getItem('focusflowV5Tasks')===before;
   });assert(result)
  });
  await test('Assistant both themes and 320/768/1440 px pass axe and keyboard generation',async()=>{
   await p.evaluate(fs.readFileSync(process.env.AXE_PATH||require.resolve('axe-core/axe.min.js'),'utf8'));
   for(const theme of ['light','dark'])for(const width of [320,768,1440]){
    await p.setViewportSize({width,height:880});await p.evaluate(t=>{applyGlobalTheme(t);showPage('assistant')},theme);await ask('goal','Read my notes');
    const scan=await p.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,issues:(await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)}));
    report.scans.push({theme,width,...scan});assert.deepEqual(scan,{overflow:false,issues:[]});
    if(!isWebKit&&width===320&&theme==='dark')await p.screenshot({path:path.join(output,'assistant-mobile-dark.png')});
   }
   assert.deepEqual(errors,[])
  });
 } finally {await browser.close();fs.writeFileSync(path.join(output,'local-assistant-'+engine+'-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
})().catch(e=>{console.error(e);process.exitCode=1});
