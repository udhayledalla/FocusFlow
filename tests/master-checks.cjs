/* Final-release checks use one disposable Chromium profile and a synthetic provider. */
const { chromium } = require('playwright');
const http = require('node:http'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const report = {artifactSha256:digest('focusflow_v5_20.html'),backendSha256:digest('backend/server.mjs'),tests:[]};
(async () => {
 const {createHandler} = await import('../backend/server.mjs');
 const server=http.createServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let calls=0, status=404;
 server.on('request',createHandler({origin,key:'synthetic-master-fixture',fetchImpl:async (url,opts)=>{
  ++calls;assert.equal(url,'https://api.openai.com/v1/responses');
  const body=JSON.parse(opts.body);assert.equal(body.input[0].role,'user');
  return new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({answer:'Synthetic fixture',proposals:[]})}]}]}),{status});
 }}));
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try {
  const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin);await p.waitForFunction(()=>window.FF?.ready);
  await p.evaluate(()=>{showPage('assistant');FF.savePreferences({ai13:{endpoint:'/api/assistant',scopes:{tasks:true}}})});
  await p.locator('#a13Prompt').fill('Plan one synthetic task');await p.locator('#a13Send').click();
  await p.evaluate(()=>FF.savePreferences({ai13:{endpoint:'/api/assistant',scopes:{}}}));
  await p.locator('#a13ConsentSend').click();assert.equal(calls,0);
  assert.match(await p.locator('#a13Status').innerText(),/permissions changed/);
  report.tests.push({name:'Revoking a category after preview cancels transmission',pass:true});
  await p.locator('#a13Send').click();await p.locator('#a13ConsentSend').click();
  await p.waitForFunction(()=>!FF.ai.busy);assert.match(await p.locator('#a13Status').innerText(),/model or project/);
  assert.equal(calls,1);await p.locator('#a19Retry').click();assert.equal(calls,1);
  assert(await p.locator('#a13ConsentModal').isVisible());status=200;await p.locator('#a13ConsentSend').click();
  await p.waitForFunction(()=>!FF.ai.busy);assert.equal(calls,2);
  await p.locator('#a13Check').click();await p.waitForFunction(()=>!document.querySelector('#a13Check').disabled);
  assert.match(await p.locator('.a13-connection').innerText(),/replied in this tab/);
  report.tests.push({name:'Model error, explicit retry preview and per-tab success with fixture provider',pass:true});
  const start=Date.now();
  const original=await p.evaluate(()=>JSON.stringify([v5Tasks,habits,v5FocusLog]));
  const heartbeat=await p.evaluate(()=>FF.heartbeat);let rounds=0;
  while(Date.now()-start<60000){
   await p.evaluate(()=>{showPage('tasks');showPage('calendar');showPage('assistant')});
   await p.locator('#localTopic').selectOption('goal');await p.locator('#localGoal').fill('Draft a review');
   await p.locator('#localGenerate').press('Enter');assert.match(await p.locator('#localOutput').innerText(),/finish line/);
   rounds++;await new Promise(resolve=>setTimeout(resolve,750));
  }
  assert.equal(await p.evaluate(()=>FF.heartbeat),heartbeat);
  assert.equal(await p.evaluate(()=>JSON.stringify([v5Tasks,habits,v5FocusLog])),original);
  assert.equal(calls,2);assert.deepEqual(errors,[]);
  report.tests.push({name:'One-minute navigation soak keeps one heartbeat and preserves canonical records',pass:true,rounds,elapsedMs:Date.now()-start});
 }catch(e){report.tests.push({name:'Master checks',pass:false,error:e.stack});process.exitCode=1}
 finally{await b.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.writeFileSync(path.join(root,'test-results/master-checks-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
})().catch(e=>{console.error(e);process.exitCode=1});
