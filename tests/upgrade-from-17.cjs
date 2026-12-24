/* Optional release-pair smoke check. Pass the preserved Batch 17 HTML as the argument. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function check(){
 const baseline=fs.readFileSync(process.argv[2],'utf8');
 const current=fs.readFileSync(path.join(root,'focusflow_v5_20.html'),'utf8');
 assert.equal(sha(baseline),'0f45a236f6ae9f1c88769836695df73a2eaac89507402397cb0e806145fc2111');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({timezoneId:'Asia/Kolkata'});
  let html=baseline;
  await ctx.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}));
  const p=await ctx.newPage();
  await p.goto('https://synthetic-upgrade.test/');
  await p.waitForFunction(()=>window.FF?.ready);
  assert.equal(await p.evaluate(()=>FF.version),'5.10');
  await p.evaluate(()=>{
   const day=v5Today();
   FF.taskMutation(ts=>ts.push({id:'old-task',title:'Review',time:'',date:day,duration:20,priority:'high',tags:['work'],done:false,extension:{keep:true}}));
   FFStorage.commit({focusflowHabits:JSON.stringify([{id:'old-habit',name:'Read',schedule:'daily',weekdays:[0,1,2,3,4,5,6],history:{[day]:true},journal:{[day]:'Synthetic note'},skipped:{},done:true}]),focusflowV5FocusLog:JSON.stringify([{id:'old-focus',date:day,minutes:20,notes:'Synthetic review'}])});
   FF.savePreferences({name:'Synthetic student',focusGoal:45});
  });
  await p.reload();await p.waitForFunction(()=>window.FF?.ready);
  const snapshot=()=>p.evaluate(()=>{
   const keys=['focusflowV5Tasks','focusflowHabits','focusflowV5FocusLog','focusflowPreferences'];
   return Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))]));
  });
  const backup=await p.evaluate(()=>{let archive;FF.download=b=>archive=b;FF.exportBackup();return archive});
  // Exporting marks a getting-started step in V5.10. Compare after that operation.
  await p.reload();await p.waitForFunction(()=>window.FF?.ready);
  const before=await snapshot();
  html=current;await p.reload();await p.waitForFunction(()=>window.FF?.ready);
  assert.equal(await p.evaluate(()=>FF.version),'5.20');assert.deepEqual(await snapshot(),before);
  assert(await p.evaluate(b=>{const d=FF.validateBackup(b);return JSON.parse(d.focusflowV5Tasks).some(t=>t.id==='old-task'&&t.extension.keep)},backup));
  const report={artifactSha256:sha(current),baselineSha256:sha(baseline),passed:1,failed:0,scope:'Real V5.10 and V5.20 app bytes on one synthetic origin. Compared four persisted collections and validated the V5.10 export.'};
  fs.writeFileSync(path.join(root,'test-results','upgrade-from-17-results.json'),JSON.stringify(report,null,2));
  console.log(report);
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
