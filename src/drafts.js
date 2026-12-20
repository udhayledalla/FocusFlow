/* Per-tab draft recovery. Never a canonical record store or a cross-device backup. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),prefix='focusflowDraftV1:',limit=20,maxBytes=262144,totalBytes=2097152;
 const D=FF.drafts={entries:new Map(),issues:new Map(),active:new Map(),adapters:{},timer:null,storage:null,stopped:false};
 const text=(tag,cls,value)=>v5Cell(tag,cls,value);
 const own=(o,k)=>Object.hasOwn(o,k),obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
 D.valid=e=>{
  if(!obj(e)||e.version!==1||!FF.valid.id(e.id)||!own(D.adapters,e.kind)||!FF.valid.id(e.generation)||!Number.isFinite(e.at)||e.at<0||typeof e.label!=='string'||e.label.length>500||!obj(e.payload)||!Array.isArray(e.payload.fields)||!(e.payload.fields.length===D.adapters[e.kind].fields.length||e.kind==='task'&&D.adapters.task.fields.every(id=>['repeatInterval','p14TaskReminder'].includes(id)||e.payload.fields.some(f=>f?.id===id)))||new Set(e.payload.fields.map(f=>f.id)).size!==e.payload.fields.length||e.payload.fields.some(f=>!obj(f)||!D.adapters[e.kind].fields.includes(f.id)||typeof f.value!==(f.id.endsWith('Archived')?'boolean':'string')||typeof f.value==='string'&&f.value.length>10000)||!own(e,'baseline')||!(e.recordId===null||FF.valid.id(e.recordId)))return false;
  if(e.kind==='task'&&(!Array.isArray(e.payload.steps)||e.payload.steps.length>100||e.payload.steps.some(s=>!obj(s)||!FF.valid.id(s.id)||typeof s.title!=='string'||s.title.length>500||typeof s.done!=='boolean')||new Set(e.payload.steps.map(s=>s.id)).size!==e.payload.steps.length))return false;
  if(e.kind==='habit'&&(!Array.isArray(e.payload.days)||e.payload.days.length>7||e.payload.days.some(x=>!Number.isInteger(x)||x<0||x>6)))return false;
  if(e.kind==='journal')return FF.valid.date(e.day)&&typeof e.baseline==='string'&&e.baseline.length<=4000&&e.recordId!==null;
  if(e.kind==='review')return e.recordId!==null&&(e.baseline===null||FF.valid.log({date:'2000-01-01',minutes:0,review:e.baseline}));
  if(e.recordId===null)return e.baseline===null;
  const tests={task:FF.valid.task,habit:FF.valid.habit,subject:FF.valid.subject,log:FF.valid.studyLog,topic:FF.valid.topic};return tests[e.kind]?.(e.baseline)&& (e.kind==='habit'||e.baseline.id===e.recordId);
 };
 D.notify=(kind,message)=>{const a=D.adapters[kind];if(a?.status)a.status.textContent=message;if($('dCacheStatus'))$('dCacheStatus').textContent=message;};
 D.readPayload=kind=>{const a=D.adapters[kind],fields=a.fields.map(id=>{const n=$(id);return{id,value:n.type==='checkbox'?n.checked:n.value}});return {fields,...(kind==='task'?{steps:(FF.editSubtasks||[]).map(s=>({...s}))}:{}),...(kind==='habit'?{days:[...document.querySelectorAll('#habitWeekdays input:checked')].map(n=>Number(n.value))}:{})}};
 D.beforeOpen=kind=>{if(D.active.has(kind)){D.flush(kind);D.active.delete(kind)}};
 D.begin=(kind,recordId,baseline,day=null)=>{
  if(!D.adapters[kind]||D.stopped)return;if(D.active.has(kind))D.beforeOpen(kind);
  const a=D.adapters[kind],initial=D.readPayload(kind),entry={version:1,id:FF.id('draft'),kind,recordId:recordId||null,baseline:baseline??null,generation:FFStorage.generation,at:Date.now(),label:String(initial.fields[0]?.value||a.label).slice(0,500),payload:initial,...(day?{day}:{})};
  D.active.set(kind,{entry,initial:FF.clone(initial),recovered:false});a.status.textContent='Drafts cache in this tab after a short pause. Save the form to commit your record.';
 };
 D.store=entry=>{
  const raw=JSON.stringify(entry),bytes=new Blob([raw]).size;
  if(!D.valid(entry)){D.notify(entry.kind,'Draft is still in the editor; its contents exceed the draft format. Copy important text before closing.');return false}
  // Retain the current in-memory draft even when browser storage/quota fails. Never evict another draft.
  const previous=D.entries.get(entry.id);if(!previous&&D.entries.size>=limit){D.notify(entry.kind,'Draft cache is full (20). This draft is still in the editor. Copy important text before closing, or discard older drafts and edit again to retry.');return false}
  D.entries.set(entry.id,FF.clone(entry));D.updateCount();
  const total=[...D.entries.values()].reduce((n,x)=>n+new Blob([JSON.stringify(x)]).size,0);
  if(!D.storage||bytes>maxBytes||total>totalBytes){D.notify(entry.kind,'Draft retained in memory only. Cache is unavailable or full; download a copy before closing this tab.');return false}
  try{D.storage.setItem(prefix+entry.id,raw);D.notify(entry.kind,'Draft cached in this tab. It is not yet saved to your records.');return true}catch{D.notify(entry.kind,'Draft retained in memory only. Browser storage refused the cache; download a copy before closing this tab.');return false}
 };
 D.remove=id=>{
  try{D.storage?.removeItem(prefix+id)}catch{D.notify(D.entries.get(id)?.kind,'The browser could not remove the cached copy. It may reappear after reload.');return false}
  D.entries.delete(id);D.issues.delete(prefix+id);D.updateCount();return true;
 };
 D.flush=kind=>{const active=D.active.get(kind);if(!active||D.stopped||D.adapters[kind].fields.some(id=>!$(id)))return;active.entry.payload=D.readPayload(kind);active.entry.at=Date.now();active.entry.label=String(active.entry.payload.fields[0]?.value||D.adapters[kind].label).slice(0,500);if(FF.same(active.entry.payload,active.initial)&&!active.recovered){if(D.entries.has(active.entry.id))D.remove(active.entry.id);return}const fingerprint=JSON.stringify(active.entry.payload);if(active.cached===fingerprint)return;if(D.store(active.entry))active.cached=fingerprint};
 D.flushAll=()=>{clearTimeout(D.timer);D.timer=null;for(const kind of D.active.keys())D.flush(kind)};
 D.close=modal=>{for(const [kind,a]of Object.entries(D.adapters))if(a.modal===modal){D.flush(kind);D.active.delete(kind)}};
 D.saved=kind=>{const a=D.active.get(kind);if(a)D.remove(a.entry.id);D.active.delete(kind)};
 D.record=entry=>entry.kind==='task'?FF.json('focusflowV5Tasks',[]).find(x=>x.id===entry.recordId):entry.kind==='habit'||entry.kind==='journal'?FF.json('focusflowHabits',[]).find(x=>x.id===entry.recordId):entry.kind==='review'?FF.json('focusflowV5FocusLog',[]).find(x=>x.id===entry.recordId):FF.json({subject:'focusflowSubjects',log:'focusflowStudyLog',topic:'focusflowRevisionTopics'}[entry.kind],[]).find(x=>x.id===entry.recordId);
 D.eligible=e=>!FFStorage.blocked&&e.generation===FFStorage.generation&&(e.recordId===null||!!D.record(e));
 D.recover=id=>{
  const e=D.entries.get(id);if(!e||!D.valid(e)||!D.eligible(e)){FF.toast('This draft belongs to an older workspace or a removed record. Download it to copy text; it cannot replace current data.');return false}
  if(['subject','log','topic'].includes(e.kind)&&!FF.student.enabled){FF.toast('Enable Student tools before recovering this draft. Nothing was changed.');return false}
  FF.closeDialog('dDraftModal');D.adapters[e.kind].open(e);
  const a=D.active.get(e.kind);if(!a)return false;if(a.entry.id!==e.id)D.remove(a.entry.id);a.entry=FF.clone(e);a.recovered=true;a.cached=undefined;
  for(const field of e.payload.fields){const n=$(field.id);if(n.type==='checkbox')n.checked=field.value===true;else{if(n.tagName==='SELECT'&&![...n.options].some(o=>o.value===field.value))n.append(new Option(String(field.value)+' · retained draft',String(field.value)));n.value=String(field.value)}}
  if(e.kind==='task'){FF.editSubtasks=FF.clone(e.payload.steps);FF.renderSubtaskEditor();$('sSubtaskEditor').closest('details').open=e.payload.steps.length>0;$('qTaskAdvanced').open=e.payload.fields.some(f=>['qTaskTags','qTaskDependency','qTaskEnd'].includes(f.id)&&f.value||f.id==='qTaskRepeat'&&f.value!=='none');FF.taskEditBaseline=FF.clone(e.baseline);FF.student.syncTaskKind()}
  if(e.kind==='habit'){FF.habitEditBaseline=FF.clone(e.baseline);for(const cb of document.querySelectorAll('#habitWeekdays input'))cb.checked=e.payload.days.includes(Number(cb.value));FF.syncHabitFrequency()}
  if(e.kind==='subject')FF.student.subjectEditBaseline=FF.clone(e.baseline);
  if(e.kind==='log')FF.student.logEditBaseline=FF.clone(e.baseline);
  if(e.kind==='topic')FF.student.topicEditBaseline=FF.clone(e.baseline);
  if(e.kind==='review')FF.reviewBaseline=FF.clone(e.baseline);
  if(e.kind==='journal'){const key=e.recordId+'@'+e.day;FF.habitDrafts[key]=String(e.payload.fields[0].value);FF.habitDraftBases[key]=e.baseline;FF.renderHabitDetail();const state=D.active.get('journal');if(state){state.entry=FF.clone(e);state.recovered=true}}
  D.notify(e.kind,'Recovered draft. Review it, then Save. Newer-record conflict checks remain active.');$(e.payload.fields[0]?.id)?.focus();return true;
 };
 D.updateCount=()=>{const n=$('dDraftButton');if(n){n.textContent='Drafts'+(D.entries.size||D.issues.size?' ('+(D.entries.size+D.issues.size)+')':'');n.setAttribute('aria-label','Open unsaved draft recovery, '+D.entries.size+' drafts and '+D.issues.size+' unreadable cache entries')}};
 D.download=e=>FF.download({app:'FocusFlow',kind:'unsaved-draft-copy',version:1,exportedAt:new Date().toISOString(),draft:e},'FocusFlow-unsaved-draft-'+Date.now()+'.json');
 D.render=()=>{const list=$('dDraftList');list.replaceChildren();for(const e of [...D.entries.values()].sort((a,b)=>b.at-a.at)){const row=text('article','d-draft-row');row.append(text('strong','',e.label||D.adapters[e.kind].label),text('p','product-muted',D.adapters[e.kind].label+' · '+new Date(e.at).toLocaleString()+(D.eligible(e)?'':' · Recovery locked; copy/export only')));const controls=text('div','q-actions'),recover=ffButton('Recover',()=>D.recover(e.id));recover.disabled=!D.eligible(e);controls.append(recover,ffButton('Download copy',()=>D.download(e)),ffButton('Discard',()=>FF.confirm('Discard this unsaved draft?','Only this cached draft is removed. Saved tasks, habits, notes and history are kept.',()=>{D.remove(e.id);D.render()})));row.append(controls);list.append(row)}for(const [key,raw]of D.issues){const row=text('article','d-draft-row');row.append(text('strong','','Unreadable draft cache'),text('p','product-muted','Original cache bytes are kept. Export them for recovery; they cannot be applied as a form.'),ffButton('Download raw copy',()=>FF.download({kind:'raw-draft-recovery',key,raw},'FocusFlow-draft-recovery-'+Date.now()+'.json')),ffButton('Discard unreadable cache',()=>FF.confirm('Discard unreadable cached draft?','This removes only these cached bytes, not saved app records.',()=>{try{D.storage?.removeItem(key);D.issues.delete(key);D.updateCount();D.render()}catch{D.notify(null,'Could not remove cached bytes.')}})));list.append(row)}if(!list.children.length)list.append(text('p','product-muted','No unsaved editor drafts in this tab. Forms you edit can be recovered here after reload.'))};
 D.open=()=>{D.flushAll();D.render();FF.dialog('dDraftModal')};
 D.deleted=()=>{D.flushAll();D.stopped=true;for(const e of [...D.entries.values()])D.remove(e.id);for(const key of D.issues.keys())try{D.storage?.removeItem(key)}catch{}D.active.clear();D.entries.clear();D.issues.clear()};
 D.setup=()=>{
  const spec=(kind,label,host,modal,fields,open)=>{const root=host==='modal'?document.querySelector('#modal .modal-box'):$(host),status=text('p','q-save-status');status.setAttribute('role','status');status.dataset.draftStatus=kind;root.append(status);D.adapters[kind]={label,root,modal,fields:fields.split(' '),status,open}};
  spec('task','Task','v5TaskForm','v5TaskModal','v5TaskName v5TaskDescription v5TaskDate v5TaskTime ffDuration v5TaskPriority qTaskTags qTaskDependency qTaskRepeat repeatInterval qTaskEnd sActualMinutes stTaskSubject stTaskKind stTaskDueDate stTaskDueTime stTaskExam p14TaskReminder',e=>{v5Tasks=FF.json('focusflowV5Tasks',v5Tasks);openTaskEditor(e.recordId)});
  spec('habit','Habit','modal','modal','habitInput categoryInput habitSchedule qHabitEffort qHabitReminder sHabitWeeklyGoal',e=>{habits=FF.json('focusflowHabits',habits);e.recordId?editV5Habit(habits.findIndex(x=>x.id===e.recordId)):openModal()});
  spec('subject','Subject','stSubjectForm','stSubjectModal','stSubjectName stSubjectColor stSubjectGoal stSubjectArchived',e=>{FF.student.reload('focusflowSubjects');FF.student.openSubject(e.recordId)});
  spec('log','Study log','stLogForm','stLogModal','stLogNotes stLogSubject stLogStart stLogMinutes stLogTask',e=>{FF.student.reload('focusflowStudyLog');FF.student.openLog(e.recordId)});
  spec('topic','Revision topic','stTopicForm','stTopicModal','stTopicTitle stTopicSubject stTopicExam stTopicArchived',e=>{FF.student.reload('focusflowRevisionTopics');FF.student.openTopic(e.recordId)});
  spec('review','Focus review','qReviewForm','qReviewModal','qReviewCompleted qReviewRating qReviewImprove',e=>{v5FocusLog=FF.json('focusflowV5FocusLog',v5FocusLog);FF.openReview(e.recordId)});
  // Journal DOM is replaced by existing renders; status and root are refreshed by journalBegin.
  D.adapters.journal={label:'Habit journal',modal:'journal',fields:['qHabitJournal'],open:e=>{habits=FF.json('focusflowHabits',habits);FF.openHabit(e.recordId);FF.habitDay=e.day;FF.renderHabitDetail()}};
  const modal=text('div','modal');modal.id='dDraftModal';modal.setAttribute('aria-labelledby','dDraftTitle');modal.innerHTML='<div class="modal-box"><h2 id="dDraftTitle">Unsaved drafts in this tab</h2><p class="product-muted">Drafts use this tab’s session storage, not your saved records. They can survive reload, but closing the tab or browser eviction may remove them. They are not included in normal backups. Recover only on request; older-workspace drafts are copy/export only.</p><div id="dDraftList"></div><p id="dCacheStatus" class="q-save-status" role="status"></p><div class="modal-actions"><button type="button" id="dDraftClose" class="cancel">Close</button></div></div>';document.body.append(modal);$('dDraftClose').onclick=()=>FF.closeDialog('dDraftModal');const b=ffButton('Drafts',D.open);b.id='dDraftButton';$('ffB2Header').append(b);
  const info=text('p','product-muted','Unsaved drafts cache in this tab only and are separate from normal backups. Open Drafts to recover, download or discard them. Restoring another workspace locks older drafts for copy/export. Deleting saved data also removes this tab’s draft cache; other tabs must manage their own caches.');$('qDataSettings').append(info);
  try{D.storage=window.sessionStorage;for(let i=0;i<D.storage.length;i++){const key=D.storage.key(i);if(!key.startsWith(prefix))continue;const raw=D.storage.getItem(key);try{const e=FF.parseBackupText(raw);if(!D.valid(e)||key!==prefix+e.id)throw Error();D.entries.set(e.id,e)}catch{D.issues.set(key,raw)}}}catch{D.storage=null}
  const changed=event=>{for(const[k,a]of Object.entries(D.adapters))if(a.root?.contains(event.target)&&D.active.has(k)){clearTimeout(D.timer);D.timer=setTimeout(D.flushAll,500);break}};
  document.addEventListener('input',changed);document.addEventListener('change',changed);document.addEventListener('click',event=>{if(event.target.closest('#sAddSubtask,#sSubtaskEditor button')){clearTimeout(D.timer);D.timer=setTimeout(D.flushAll,500)}});
  window.addEventListener('pagehide',D.flushAll);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')D.flushAll()});D.updateCount();
 };
 D.journalBegin=(id,day,baseline)=>{if(!D.adapters.journal)return;const old=D.active.get('journal');if(old&&old.entry.recordId===id&&old.entry.day===day){D.adapters.journal.root=$('qHabitJournal').parentElement;D.adapters.journal.status=$('qHabitJournalStatus');return}if(old)D.active.delete('journal');D.adapters.journal.root=$('qHabitJournal').parentElement;D.adapters.journal.status=$('qHabitJournalStatus');D.begin('journal',id,baseline,day)};
})();
