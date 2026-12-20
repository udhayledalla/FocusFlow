/* Versioned, additive migrations; local backup evidence and guarded recovery. */
(()=>{
 'use strict';
 const D=FF.dataProtection={schemaVersion:2,migration:'Not checked',historyLimit:1000,historyVisible:20};
 const schemaKey='focusflowDataSchema',generationKey='focusflowDataGeneration';
 const readWorkspace=()=>FFStorage.readSnapshot({raw:true,requireComplete:true}).data;
 const now=()=>new Date().toISOString(),config=()=>{const raw=FFStorage.getItem('focusflowProtection');return FF.memo('protection-config','current',[raw],()=>raw?FF.safeParse(raw):{reminderDays:7},1)},history=()=>{const raw=FFStorage.getItem('focusflowBackupHistory');return FF.memo('backup-history','current',[raw],()=>raw?FF.safeParse(raw):[],1)};
 D.onWrite=()=>{D.dirty=true};D.onStale=()=>{FF.timer?.dispose();D.dirty=true};
 D.steps=[
  {from:0,to:1,apply:data=>({...data,[schemaKey]:JSON.stringify({version:1,upgradedAt:now(),from:0})})},
  {from:1,to:2,apply:data=>({...data,[schemaKey]:JSON.stringify({...FF.safeParse(data[schemaKey]),version:2,upgradedAt:now(),from:1})})}
 ];
 D.prepareSnapshot=data=>{
  let next={...data},version=next[schemaKey]?FF.safeParse(next[schemaKey]).version:0;
  if(version>D.schemaVersion)throw Error('This workspace needs a newer FocusFlow version. Export a recovery copy; no records were changed.');
  while(version<D.schemaVersion){const step=D.steps.find(s=>s.from===version);if(!step)throw Error('No safe migration exists for this schema. Keep the original data.');next=step.apply(next);version=step.to}
  for(const[k,v]of Object.entries(next))if(FF.savedKeys.has(k)||/^focusflowReflection_/.test(k))FFStorage.validate(k,v);
  return next;
 };
 D.boot=()=>{
  if(FFStorage.blocked){D.migration='Paused for data recovery';return false}
  try{const before=readWorkspace(),next=D.prepareSnapshot(before),values={};for(const[k,v]of Object.entries(next))if(v!==before[k])values[k]=v;if(!before[generationKey]||values[schemaKey])values[generationKey]=FF.id('workspace');if(Object.keys(values).length)FFStorage.commit(values,{adoptGeneration:true});D.migration=Object.keys(values).length?'Safely upgraded to schema 2. Existing records were retained.':'Schema 2 is current.';return true}
  catch{const raw=FF.json(schemaKey,null),future=raw?.version>D.schemaVersion;D.migration=future?'A newer app version is required.':'Migration was not saved. Original records remain.';FFStorage.block(future?'This workspace uses a newer schema. It is protected from edits; export a recovery copy and use a compatible version.':'The schema upgrade could not be saved. Original records remain. Export a recovery copy, free browser storage and retry in Settings.',future?'future':'migration');return false}
 };
 D.workspaceToken=(data=readWorkspace())=>{const ignored=new Set(['focusflowTimerState','focusSessions','pomSessions','pomFocusedSeconds','focusflowReminderSeen','focusflowPendingReminders','focusflowBackupHistory']);return JSON.stringify(Object.entries(data).filter(([k])=>!ignored.has(k)).sort(([a],[b])=>a.localeCompare(b)))};
 D.counts=(data,missing='kept')=>Object.entries({Events:'focusflowCalendarEvents',Tasks:'focusflowV5Tasks',Habits:'focusflowHabits','Focus sessions':'focusflowV5FocusLog',Subjects:'focusflowSubjects','Manual study logs':'focusflowStudyLog','Revision topics':'focusflowRevisionTopics'}).map(([label,key])=>{if(!(key in data))return label+': '+missing;try{const records=FF.safeParse(data[key]);return label+': '+(Array.isArray(records)?records.length:'unreadable')}catch{return label+': unreadable'}}).join(' · ');
 D.record=(kind,filename,bytes)=>{
  if(FFStorage.blocked)return false;
  try{const list=[...history()];if(list.length>=D.historyLimit){FFStorage.report('The backup download was requested. Local history is full; existing history was kept.');return false}list.push({id:FF.id('backup'),at:now(),kind,filename,bytes,appVersion:FF.version});FFStorage.commit({focusflowBackupHistory:JSON.stringify(list)});D.dirty=true;return true}catch{return false}
 };
 D.capture=(recovery=false)=>{
  if(recovery||FFStorage.blocked)return FFStorage.readSnapshot({raw:true});
  FF.flushNotes?.();FF.timer?.checkpoint();
  const snapshot=FFStorage.readSnapshot();
  if(!snapshot.complete){const raw=FFStorage.readSnapshot({raw:true});return {...raw,complete:false}}
  const {data}=snapshot;
  Object.assign(data,{focusflowCalendarEvents:data.focusflowCalendarEvents||'[]',focusflowHabits:JSON.stringify(habits),focusflowV5Tasks:JSON.stringify(v5Tasks),focusflowV5FocusLog:JSON.stringify(v5FocusLog),focusflowTaskSeries:JSON.stringify(FF.series),focusflowPreferences:JSON.stringify(FF.preferences),focusflowSubjects:JSON.stringify(FF.student.subjects),focusflowStudyLog:JSON.stringify(FF.student.logs),focusflowRevisionTopics:JSON.stringify(FF.student.topics),focusflowStudentAvailability:JSON.stringify(FF.student.availability),pomFocusedSeconds:String(pomFocusedSeconds),pomSessions:String(pomSessions),focusSessions:String(focusSessions)});
  if(FF.timer)data.focusflowTimerState=JSON.stringify(FF.timer.state);delete data[generationKey];return snapshot;
 };
 D.export=(recovery=false,kind=null)=>{
  recovery=recovery||FFStorage.blocked;
  const {data,complete}=D.capture(recovery);
  recovery=recovery||!complete;
  const stamp=now(),filename='focusflow-'+(recovery?'recovery':'backup')+'-'+stamp.replace(/[:.]/g,'-')+'.json';
  const manifest={keys:Object.keys(data).sort()};
  if(!complete)manifest.incomplete=true;
  const payload={app:'FocusFlow',format:1,version:FF.version,schemaVersion:recovery?(FF.json(schemaKey,null)?.version||0):D.schemaVersion,kind:!complete?'incomplete-recovery':recovery?'recovery':'backup',exportedAt:stamp,manifest,data};
  if(!recovery)try{FF.validateBackup(payload)}catch{return D.export(true,'recovery')}
  FF.download(payload,filename);
  const saved=D.record(kind||(recovery?'recovery':'backup'),filename,new Blob([JSON.stringify(payload,null,2)]).size);
  const status=document.getElementById('ffBackupStatus');
  if(status)status.textContent=(!complete?'Incomplete recovery download requested. Some stored values could not be read. Keep this file for repair and retry when storage is available.':recovery?'Recovery download requested. Original stored values are included; repair or restore a validated backup before importing.':'Backup download requested. Check that the file was saved on your device.')+(!saved?' Local history could not be recorded.':'');
  D.render?.();return payload;
 };
 D.restore=(data,{expectedToken=null}={})=>{
  if(expectedToken!==null&&D.workspaceToken()!==expectedToken)throw Error('Your records changed after this preview. Select the backup again; nothing was replaced.');
  FF.validateBackup({app:'FocusFlow',format:1,data});
  const current=readWorkspace(),next=D.prepareSnapshot({...current,...data});
  if(next.focusflowTimerState){const timer=FF.safeParse(next.focusflowTimerState);timer.running=false;timer.deadline=0;timer.leaseExpires=0;timer.owner='restored';next.focusflowTimerState=JSON.stringify(timer)}
  const combined=new Map();for(const row of [...FF.json('focusflowBackupHistory',[]),...(data.focusflowBackupHistory?FF.safeParse(data.focusflowBackupHistory):[])])combined.set(row.id,row);if(combined.size>D.historyLimit)throw Error('Combined backup history exceeds the recording limit. Restore a backup with a smaller metadata history; no records were replaced.');next.focusflowBackupHistory=JSON.stringify([...combined.values()]);next[generationKey]=FF.id('workspace');
  FF.flushNotes?.();FF.timer?.pause();if(!Object.hasOwn(data,'focusflowTimerState')&&FF.timer)next.focusflowTimerState=JSON.stringify(FF.timer.state);FFStorage.commit(next,{recovery:true,adoptGeneration:true});FF.timer?.dispose();D.record('restored','Imported JSON backup',0);FF.reload();
 };
 D.importFile=async file=>{
  const status=document.getElementById('ffBackupStatus'),button=document.getElementById('ffImport');button.disabled=true;status.textContent='Reading and validating backup…';
  try{if(file.size>10*1024*1024)throw Error('Backup exceeds the 10 MB safety limit.');const payload=FF.parseBackupText(await file.text()),data=FF.validateBackup(payload),token=D.workspaceToken();status.textContent='Backup validated. Review the collection counts before restoring.';const source=typeof payload.exportedAt==='string'&&Number.isFinite(Date.parse(payload.exportedAt))?new Date(payload.exportedAt).toLocaleString():'Timestamp unavailable';FF.confirm('Restore the supplied collections?','Backup date: '+source+'. '+D.counts(data)+'. Supplied collections replace their current contents; omitted collections stay. Close all other FocusFlow tabs. A recovery download is requested first; imported timers stay paused.',()=>FF.attempt(()=>{
   try{
    if(D.workspaceToken()!==token)throw Error('Records changed while this preview was open. Select the backup again.');
    if(D.export(true,'before-restore').manifest.incomplete)throw Error('Browser storage could not be read completely. Select the backup again when storage is available.');
    D.restore(data,{expectedToken:token});
   }catch(error){status.textContent='Nothing was replaced. '+error.message;throw error}
  }))}
  catch(e){status.textContent='Nothing was replaced. '+e.message}
  finally{button.disabled=false;document.getElementById('ffBackupFile').value=''}
 };
 D.due=()=>{const cfg=config(),days=cfg.reminderDays??7;if(!days||FFStorage.blocked)return false;if(cfg.snoozedUntil&&Date.parse(cfg.snoozedUntil)>Date.now())return false;const last=history().filter(x=>x.kind==='backup').at(-1);return !last||Date.now()-Date.parse(last.at)>=days*86400000};
 D.snooze=()=>FF.attempt(()=>{FFStorage.commit({focusflowProtection:JSON.stringify({...config(),snoozedUntil:new Date(Date.now()+7*86400000).toISOString()})});D.render();return true});
 D.deleteAll=()=>{
  const input=document.getElementById('pDeletePhrase'),error=document.getElementById('pDeleteError');
  if(input.value!=='DELETE'){error.textContent='Type DELETE exactly to remove this browser’s FocusFlow data.';return false}
  try{if(D.deleteToken!==D.workspaceToken()){error.textContent='Records changed while this dialog was open. Close it and review again.';return false}}catch(e){error.textContent=e.message;return false}
  return FF.attempt(()=>{FF.timer?.pause();const values={focusflowHabits:'[]',focusflowV5Tasks:'[]',focusflowV5FocusLog:'[]',[schemaKey]:JSON.stringify({version:2,upgradedAt:now(),from:2}),[generationKey]:FF.id('workspace')};FFStorage.commit(values,{replace:true,recovery:true,adoptGeneration:true});FF.timer?.dispose();FF.drafts?.deleted();FF.ai?.deleted();D.deleteToken=null;FF.notificationReceipts?.clear();FF.reload();return true});
 };
 D.setup=()=>{
  const el=(tag,cls,text)=>v5Cell(tag,cls,text),host=document.getElementById('qDataSettings');
  const section=el('section','p-data-protection');section.innerHTML='<h3>Data protection</h3><p id="pSchemaStatus" class="product-muted" role="status"></p><p class="product-muted">Records stay in this browser. JSON files are not encrypted. There is no cloud backup. A download request does not prove the file was saved.</p><label class="q-field">Backup reminder<select id="pBackupReminder"><option value="0">Off</option><option value="1">Every day</option><option value="3">Every 3 days</option><option value="7">Every 7 days</option><option value="14">Every 14 days</option><option value="30">Every 30 days</option></select></label><p id="pBackupReminderStatus" class="product-muted" role="status"></p><div id="pRecoveryDetails" class="product-muted"></div><button type="button" class="v5-small-btn" id="pRetryMigration" hidden>Retry safe schema upgrade</button><details id="pBackupHistoryDisclosure"><summary>Backup request and restore history</summary><p class="product-muted">Local metadata only, with local timestamps. Downloaded files are managed by your browser. Existing history is retained up to the 1,000-entry recording limit.</p><div id="pBackupHistory"></div></details><div class="p-delete-zone"><h3>Delete data in this browser</h3><p class="product-muted">This removes FocusFlow tasks, habits, notes, study and focus history, settings and backup metadata from this browser location. Downloaded backups and other browser profiles are not deleted.</p><button type="button" class="v5-small-btn p-danger" id="pDeleteData">Review data deletion</button></div>';host.append(section);
  document.getElementById('pBackupReminder').onchange=e=>FF.attempt(()=>{FFStorage.commit({focusflowProtection:JSON.stringify({...config(),reminderDays:Number(e.target.value),snoozedUntil:null})});D.render()});
  document.getElementById('pRetryMigration').onclick=()=>{if(FFStorage.retryMigration()&&D.boot())FF.reload();else D.render()};
  const modal=el('div','modal');modal.id='pDeleteDataModal';modal.setAttribute('role','dialog');modal.setAttribute('aria-labelledby','pDeleteDataTitle');modal.innerHTML='<div class="modal-box"><h2 id="pDeleteDataTitle">Delete this browser’s FocusFlow data?</h2><p class="product-muted">This also removes this tab’s cached drafts; other tabs manage their own caches. This cannot be undone inside the app. Close other FocusFlow tabs and save a backup first if you want to keep these records.</p><p id="pDeleteCounts" class="product-muted"></p><label>Type DELETE to confirm<input id="pDeletePhrase" autocomplete="off" maxlength="6"></label><p id="pDeleteError" class="q-error" role="alert"></p><div class="modal-actions"><button type="button" class="cancel" id="pDeleteCancel">Cancel</button><button type="button" class="save p-danger" id="pDeleteConfirm">Delete local data</button></div></div>';document.body.append(modal);
  document.getElementById('pDeleteData').onclick=()=>FF.attempt(()=>{
   const records=readWorkspace();
   D.deleteToken=D.workspaceToken(records);
   document.getElementById('pDeletePhrase').value='';
   document.getElementById('pDeleteError').textContent='';
   document.getElementById('pDeleteCounts').textContent=D.counts(records,'0');
   FF.dialog('pDeleteDataModal');document.getElementById('pDeleteCancel').focus();
  });D.closeDelete=()=>{D.deleteToken=null;FF.closeDialog('pDeleteDataModal')};FF.dialogs.register('pDeleteDataModal',D.closeDelete);document.getElementById('pDeleteCancel').onclick=D.closeDelete;document.getElementById('pDeleteConfirm').onclick=D.deleteAll;
  const banner=el('section','product-card p-backup-nudge');banner.id='pBackupNudge';banner.hidden=true;banner.append(el('h2','','Keep a backup you control'),el('p','product-muted','Save a JSON copy of your records. Browser storage can be cleared or become unavailable. Check that the downloaded file is saved.'),ffButton('Export backup',()=>FF.exportBackup()),ffButton('Remind me in a week',D.snooze));document.getElementById('dashboardPage').append(banner);
  let previousRender='';D.render=()=>{const signature=JSON.stringify([FFStorage.getItem(schemaKey),FFStorage.getItem('focusflowProtection'),FFStorage.getItem('focusflowBackupHistory'),D.migration,FFStorage.blockReason,FFStorage.problem,D.due(),habits.length,v5Tasks.length,v5FocusLog.length,FF.student.logs.length,D.historyVisible]);if(signature===previousRender){D.dirty=false;return}previousRender=signature;document.getElementById('pSchemaStatus').textContent='Data schema '+(FF.json(schemaKey,null)?.version??'legacy')+' · '+D.migration;document.getElementById('pBackupReminder').value=String(config().reminderDays??7);document.getElementById('pBackupReminder').disabled=FFStorage.blocked;document.getElementById('pBackupReminderStatus').textContent=D.due()?'A backup download is due. Verify that your file was saved.':'No backup reminder is due.';document.getElementById('pRetryMigration').hidden=FFStorage.blockReason!=='migration';const issues=FFStorage.issues;document.getElementById('pRecoveryDetails').textContent=issues.length?issues.length+' stored collections or settings need recovery. Their original strings are preserved. Export the recovery file above; restoring a complete valid backup is the safest option.':FFStorage.blocked?FFStorage.problem:'Import validates records, dependencies, schema and the key manifest before asking to replace supplied collections.';const list=document.getElementById('pBackupHistory');list.replaceChildren();const rows=history().slice().reverse();if(!rows.length)list.append(el('p','product-muted','No backup download requests have been recorded here. Older downloaded files are not automatically discovered.'));for(const row of rows.slice(0,D.historyVisible)){const item=el('article','p-backup-entry');item.append(el('strong','',row.kind==='restored'?'Restore applied':'Download requested · '+row.kind),el('time','',new Date(row.at).toLocaleString()),el('small','product-muted',row.filename+' · '+row.bytes.toLocaleString()+' bytes · V'+row.appVersion));item.querySelector('time').dateTime=row.at;item.querySelector('time').title=row.at;list.append(item)}if(rows.length>D.historyVisible)list.append(ffButton('Show more backup history',()=>{D.historyVisible+=20;D.render()}));const meaningful=habits.length||v5Tasks.length||v5FocusLog.length||FF.student.logs.length;banner.hidden=!meaningful||!D.due();D.dirty=false};
  FF.dialogs.register('qConfirmModal',()=>FF.closeDialog('qConfirmModal'));D.render();
 };
 D.minute=()=>{if(!FF.ready)return;if(FF.page==='settings'||FF.page==='dashboard')D.render?.()};
 window.addEventListener('storage',event=>{if(event.key===generationKey||event.key===null)FFStorage.checkGeneration();if(['focusflowProtection','focusflowBackupHistory'].includes(event.key)){D.dirty=true;if(FF.ready&&(FF.page==='settings'||FF.page==='dashboard'))D.render?.()}});
 D.boot();
})();
