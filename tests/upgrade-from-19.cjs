/* Exercise an exact preserved release with fresh, separate browser origins. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const previousReleases = {
 26: {version:'5.19', filename:'focusflow_v5_19.html', sha:'d17e376b895f3148bcc7ee35023d7dce928712df5edb6af64109cacaa8f8c495'},
 25: {version:'5.18', filename:'focusflow_v5_18.html', sha:'4ce11883bd7e14ceec68d4ccd868b2e8b0bda98efac35fb71d617df5cfe4cace'},
 24: {version:'5.17', filename:'focusflow_v5_17.html', sha:'336916691a2e982f7f49b86afdf281aabdd4aa9a5a12bf1b8551d521d425c5a6'},
 23: {version:'5.16', filename:'focusflow_v5_16.html', sha:'e481c9807134364b3ae5c031a622457beb4eb8bf1e8df701489aeca85fd197b3'},
 22: {version:'5.15', filename:'focusflow_v5_15.html', sha:'3da6a80be1dce15306d7c83c3acb23a00a1f1c22a96bf51f77d07579135d7d13'},
 19: {version:'5.12', filename:'focusflow_v5_12.html', sha:'96cb47ff96269238db90197e7fe59c234e8ce662acf236455a7e354fb9ce9fd7'},
 20: {version:'5.13', filename:'focusflow_v5_13.html', sha:'78974a9099bbbab4b63b6ffa92b77b3617647ae18b625cbf53dab56409fab315'},
 21: {version:'5.14', filename:'focusflow_v5_14.html', sha:'8b7c7628049fc250f5e62d299e1f8c56a064ef8c44d11798042ba539c84a1313'},
};
const priorBatch = Number(process.env.FOCUSFLOW_BASELINE_BATCH || 19);
const release = previousReleases[priorBatch];
assert(release, 'Choose preserved Batch 19 through 26');
const prior = fs.readFileSync(process.argv[2] || path.resolve(root,'../focusflow-batch-'+priorBatch,release.filename),'utf8');
const current = fs.readFileSync(path.join(root,'focusflow_v5_20.html'),'utf8');
assert.equal(sha(prior),release.sha);
const keys=['focusflowCalendarEvents','focusflowV5Tasks','focusflowHabits','focusflowV5FocusLog','focusflowPreferences'];
const read=page=>page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,JSON.parse(localStorage.getItem(key))])),keys);
const save=page=>page.evaluate(()=>{FF.download=()=>{};return FF.exportBackup()});
const ready=page=>page.waitForFunction(()=>window.FF?.ready);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 const tests=[];
 try{
  const previous=await browser.newContext({timezoneId:'Asia/Kolkata'}),rollback=await browser.newContext({timezoneId:'Asia/Kolkata'});
  let served=prior;
  await previous.route('https://up.test/**',route=>route.fulfill({contentType:'text/html',body:served}));
  await rollback.route('https://rollback.test/**',route=>route.fulfill({contentType:'text/html',body:prior}));
  const page=await previous.newPage();await page.goto('https://up.test/');await ready(page);
  assert.equal(await page.evaluate(()=>FF.version),release.version);
  await page.evaluate(()=>{
   FF.taskMutation(tasks=>tasks.push({id:'a',title:'A',date:'',done:false},{id:'b',title:'B',date:'',done:false,relatedTasks:['a']}));
   FFStorage.commit({focusflowHabits:JSON.stringify([{id:'h',name:'Practice',history:{'2026-01-01':true},createdDate:'2026-01-01',journal:{'2026-01-01':'Synthetic history'}}]),focusflowV5FocusLog:JSON.stringify([{id:'f',date:'2026-01-01',minutes:25}])});
   FF.events.write(null,{id:'e',title:'Planning',time:'',duration:0,start:'2026-01-01',repeat:'daily',end:'2026-01-05',exceptions:{'2026-01-03':null},lead:null});
   FF.savePreferences({focusGoal:100});
  });
  await page.reload();await ready(page);await page.evaluate(()=>FF.archiveHabit('h',true));
  const priorBackup=await save(page);
  await page.reload();await ready(page);const before=await read(page);
  served=current;await page.reload();await ready(page);
  assert.equal(await page.evaluate(()=>FF.version),'5.20');assert.deepEqual(await read(page),before);
  tests.push({name:'Batch '+priorBatch+' upgrade preserves events and exceptions, links, archived habits, history, focus and settings',pass:true});
  const candidateBackup=await save(page);assert.equal(candidateBackup.version,'5.20');assert.equal(candidateBackup.schemaVersion,priorBackup.schemaVersion);
  const old=await rollback.newPage();await old.goto('https://rollback.test/');await ready(old);
  for(const backup of [priorBackup,candidateBackup]){
   await Promise.all([old.waitForEvent('load'),old.evaluate(data=>FF.restoreBackup(FF.validateBackup(data)),backup)]);await ready(old);
   const restored=await read(old);
   for(const key of keys.slice(0,4))assert.deepEqual(restored[key],JSON.parse(backup.data[key]),key);
   assert.equal(restored.focusflowPreferences.focusGoal,100);
  }
  tests.push({name:'Independent Batch '+priorBatch+' rollback restores original and release-candidate snapshots',pass:true});
  if(priorBatch>=21){
   const snapshot=await read(old);
   const diagnostic={...candidateBackup,kind:'incomplete-recovery',manifest:{...candidateBackup.manifest,incomplete:true}};
   assert.equal(await old.evaluate(backup=>{
    try{FF.validateBackup(backup);return false}catch{return true}
   },diagnostic),true);
   assert.deepEqual(await read(old),snapshot);
   tests.push({name:'V'+release.version+' rejects an incomplete V5.20 diagnostic without changing records',pass:true});
  }
  const report={artifactSha256:sha(current),baselineSha256:sha(prior),tests,passed:tests.length,failed:0};
  fs.writeFileSync(path.join(root,'test-results','upgrade-from-'+priorBatch+'-results.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
