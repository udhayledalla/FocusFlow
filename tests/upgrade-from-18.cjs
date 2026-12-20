/* Requires the original, verified release. Only disposable browser contexts are used. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'focusflow_v5_19.html'),'utf8');
const prior=fs.readFileSync(process.argv[2]||path.resolve(root,'../focusflow-batch-18/focusflow_v5_11.html'),'utf8');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
assert.equal(sha(prior),'8d53039a57208e5f138081962e125eb384e295b69f14d3d27bb6935d667e9cc6');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 const results=[];
 try{
  let app=prior;const ctx=await browser.newContext({timezoneId:'Asia/Kolkata'});await ctx.route('**/*',r=>r.fulfill({contentType:'text/html',body:app}));
  const p=await ctx.newPage(),ready=p=>p.waitForFunction(()=>window.FF?.ready);await p.goto('https://upgrade.test/');await ready(p);
  await p.evaluate(()=>{
   FF.taskMutation(ts=>{for(const id of ['a','b','c'])ts.push({id,title:id,date:'',time:'',duration:30,done:false,priority:'normal',extension:{retained:true}})});
   FFStorage.commit({focusflowHabits:JSON.stringify([{id:'h',name:'Study',history:{'2026-01-01':true},journal:{'2026-01-01':'Synthetic journal'}}]),focusflowV5FocusLog:JSON.stringify([{id:'l',date:'2026-01-01',minutes:25}])});
   FF.savePreferences({focusGoal:75});
  });await p.reload();await ready(p);
  const capture=page=>page.evaluate(()=>{FF.download=()=>{};return FF.exportBackup()});
  const before=await capture(p);assert.equal(before.version,'5.11');
  const keys=['focusflowV5Tasks','focusflowHabits','focusflowV5FocusLog','focusflowPreferences'];
  const data=page=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))])),keys);
  await p.reload();await ready(p);const snapshot=await data(p);app=html;await p.reload();await ready(p);
  assert.deepEqual(await data(p),snapshot);assert(await p.evaluate(b=>!!FF.validateBackup(b),before));results.push('Batch 18 upgrade retains tasks including extension fields, habits, journal, focus log and preferences.');
  await p.evaluate(()=>{FF.relationships.save('a',v5Tasks[0],['b','c'],[]);FF.archiveHabit('h',true);FF.events.write(null,{id:'meet',title:'Study club',start:'2026-12-01',time:'',duration:0,repeat:'daily',end:'',lead:null,exceptions:{'2026-12-05':null}})});
  const after=await capture(p);assert.equal(after.version,'5.19');assert.deepEqual(JSON.parse(after.data.focusflowV5Tasks)[0].extraPrerequisites,['c']);assert(JSON.parse(after.data.focusflowHabits)[0].archivePeriods.length);assert(Object.hasOwn(JSON.parse(after.data.focusflowCalendarEvents)[0].exceptions,'2026-12-05'));
  await p.evaluate(()=>FF.events.write(FF.events.records[0],null));await Promise.all([p.waitForEvent('load'),p.evaluate(b=>FF.restoreBackup(FF.validateBackup(b)),after)]);await ready(p);
  assert.deepEqual(await p.evaluate(()=>[FF.events.records[0].title,FF.events.on('2026-12-05').length,FF.parents(v5Tasks[0]),FF.archivedOn(habits[0],v5Today())]),['Study club',0,['b','c'],true]);results.push('Batch 21 export and restore preserve events, exceptions, multiple prerequisites and archived habits.');
  const rejected=await p.evaluate(b=>{const bad=structuredClone(b);const events=JSON.parse(bad.data.focusflowCalendarEvents);events[0].duration=-1;bad.data.focusflowCalendarEvents=JSON.stringify(events);try{FF.validateBackup(bad);return false}catch{return true}},after);assert(rejected);results.push('Invalid event import rejected before writes.');
  const roll=await browser.newContext();await roll.route('**/*',r=>r.fulfill({contentType:'text/html',body:prior}));const old=await roll.newPage();await old.goto('https://rollback.test/');await ready(old);
  assert(await old.evaluate(b=>{try{FF.validateBackup(b);return false}catch{return true}},after));
  await Promise.all([old.waitForEvent('load'),old.evaluate(b=>FF.restoreBackup(FF.validateBackup(b)),before)]);await ready(old);
  const recovered=await data(old);for(const k of keys.filter(k=>k!=='focusflowPreferences'))assert.deepEqual(recovered[k],JSON.parse(before.data[k]));assert.equal(recovered.focusflowPreferences.focusGoal,75);
  assert.equal(await p.evaluate(()=>FF.events.records.length),1);results.push('Fresh Batch 18 rejects new-format event data and restores its own pre-upgrade backup independently.');
  fs.writeFileSync(path.join(root,'test-results','upgrade-from-18-results.json'),JSON.stringify({artifactSha256:sha(html),baselineSha256:sha(prior),tests:results.map(name=>({name,pass:true})),passed:results.length,failed:0},null,2));console.log(results.join('\n'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
