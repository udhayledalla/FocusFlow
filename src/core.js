/* FocusFlow 5.0.6: safe local persistence and validation. No external runtime. */
const FF = window.FF = {version:'5.19',ready:false};
/* Targeted local writes, validation and restore/deletion generation guards. */
const FFStorage = (()=>{
 'use strict';
 const generationKey='focusflowDataGeneration',memory=new Map(),overrides=new Map(),validated=new Map(),unsaved=new Set(),issues=new Map();
 let native=null,problem='',blocked=false,blockReason='',generation=null;
 const metrics={reads:0,writes:0,commits:0,noops:0,failed:0};
 const parse=raw=>JSON.parse(raw,(key,value)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error('Unsafe saved object key');return value});FF.safeParse=parse;
 const isKey=k=>/^focusflow/.test(k)||/^(?:pomSessions|pomFocusedSeconds|pomStudyDuration|pomShortDuration|pomLongDuration|pomBreakDuration|focusSessions)$/.test(k);
 const read=k=>{metrics.reads++;return native?native.getItem(k):(memory.get(k)??null)};
 const write=(k,v)=>{metrics.writes++;if(v===null)native.removeItem(k);else native.setItem(k,v)};
 try{native=window.localStorage;generation=read(generationKey)}catch{native=null;problem='Browser storage is unavailable. Export your records before closing this page.'}
 function report(message){problem=message;const banner=document.getElementById('qStorageAlert');if(banner){banner.hidden=false;banner.querySelector('span').textContent=message}}
 function block(message,reason='recovery'){blocked=true;blockReason=reason;report(message)}
 function checkGeneration(){
  if(!native)return true;
  let actual;
  try{actual=read(generationKey)}catch{report('Browser storage cannot be read. Try again after storage becomes available.');return false}
  if(actual!==generation){block('Data was restored, deleted or cleared in another tab. This tab cannot save stale records. Reload it before continuing.','stale');FF.dataProtection?.onStale();return false}return true}
 function readSnapshot({raw=false,includeRecovery=false,requireComplete=false,prefix=''}={}){
  const data=Object.create(null);
  const include=key=>isKey(key)&&key.startsWith(prefix)&&(includeRecovery||key!=='focusflow504Recovery');
  let complete=!!native;
  if(native)try{
   const length=native.length;
   for(let i=0;i<length;i++){
    const key=native.key(i);
    if(key===null){complete=false;continue}
    if(!include(key))continue;
    try{const value=read(key);if(value===null)complete=false;else data[key]=value}
    catch{complete=false}
   }
   if(native.length!==length)complete=false;
  }catch{complete=false}
  if(!raw)for(const[key,value]of memory)if(include(key)&&(!native||unsaved.has(key)))data[key]=value;
  if(!complete){
   const message='Browser storage could not be read completely. Try again before restoring or deleting data.';
   if(native||requireComplete)report(message);
   if(requireComplete)throw Error(message);
  }
  return {data,complete};
 }
 const api={
  validate(k,raw){if(validated.get(k)!==raw){FF.validEntry(k,raw);validated.set(k,raw)}return true},
  getItem(k){if(overrides.has(k))return overrides.get(k);if(unsaved.has(k))return memory.get(k)??null;try{const v=read(k);if(v===null)memory.delete(k);else memory.set(k,v);return v}catch{report('Could not read browser storage. Export your data before closing.');return memory.get(k)??null}},
  setItem(k,v){v=String(v);try{api.commit({[k]:v});return true}catch(e){if(e.storageFailure&&blockReason!=='stale'){memory.set(k,v);unsaved.add(k)}FF.error?.(e.message);return false}},
  removeItem(k){try{return api.commit({},{remove:[k]})}catch(e){FF.error?.(e.message);return false}},
  readSnapshot,
  snapshot(raw=false,includeRecovery=false){return readSnapshot({raw,includeRecovery}).data},
  commit(values,{replace=false,recovery=false,adoptGeneration=false,remove=[]}={}){
   metrics.commits++;
   if(!checkGeneration())throw Error(problem);
   if(blocked&&!recovery)throw Error('Resolve the saved-data recovery warning in Settings first.');
   if(!native){const e=Error('Browser storage is unavailable. Export a backup before closing.');e.storageFailure=true;throw e}
   const pending=replace?{}:Object.fromEntries([...unsaved].filter(k=>memory.has(k)).map(k=>[k,memory.get(k)])),next={...pending,...values},before=new Map(),changes=[];
   for(const[k,value]of Object.entries(next)){if(!isKey(k))throw Error('Only FocusFlow data can be saved.');const raw=String(value),old=read(k);if(old===raw&&!FF.savedKeys?.has(k)&&!/^focusflowReflection_/.test(k))continue;api.validate(k,raw);if(old===raw)continue;before.set(k,old);changes.push([k,raw])}
   const deleting=new Set(remove);if(replace)for(const k of Object.keys(readSnapshot({raw:true,includeRecovery:true,requireComplete:true}).data))if(!(k in next))deleting.add(k);
   for(const k of deleting){if(k===generationKey&&!adoptGeneration)throw Error('Workspace generation changes require controlled data deletion.');if(!isKey(k))throw Error('Only FocusFlow data can be removed.');const old=read(k);if(old!==null){before.set(k,old);changes.push([k,null])}}
   if(!adoptGeneration&&Object.hasOwn(next,generationKey)&&next[generationKey]!==generation)throw Error('Workspace generation changes require a controlled restore.');
   if(!changes.length){metrics.noops++;return true}
   const attempted=[];
   try{for(const[k,v]of changes){attempted.push([k,v]);write(k,v)}}catch{
    metrics.failed++;let restored=true;
    for(const[k,v]of attempted.reverse())try{const current=read(k),old=before.get(k);if(current===old)continue;if(current!==v){restored=false;continue}write(k,old)}catch{restored=false}
    const message=restored?'Storage is full or unavailable. The change was not saved; previous stored data was restored. Export a backup and free browser storage.':'Storage failed during recovery. Keep this page open and export your records before making another change.';if(restored)report(message);else block(message,'recovery');const e=Error(message);e.storageFailure=restored;throw e;
   }
   for(const[k,v]of changes){if(v===null)memory.delete(k);else memory.set(k,v);unsaved.delete(k)}
   if(adoptGeneration)generation=read(generationKey);
   if(recovery){blocked=false;blockReason='';overrides.clear();issues.clear()}
   if(!blocked){problem='';const banner=document.getElementById('qStorageAlert');if(banner)banner.hidden=true}
   const changedKeys=changes.map(([k])=>k);FF.dataProtection?.onWrite(changedKeys);FF.experience?.onWrite(changedKeys);return true;
  },
  quarantine(k,value){overrides.set(k,value);issues.set(k,{key:k});block('Some saved data is invalid. Original records are kept. Export a recovery copy or restore a validated backup in Settings.','corrupt')},
  block,checkGeneration,report,
  retryMigration(){
   if(blockReason!=='migration')return !blocked;
   if(!native)try{native=window.localStorage;generation=read(generationKey)}catch{native=null;report('Browser storage is still unavailable. Try again when storage is available.');return false}
   blocked=false;blockReason='';return true;
  },
  get blocked(){return blocked},get blockReason(){return blockReason},get problem(){return problem},get issues(){return [...issues.values()]},get available(){return !!native},get generation(){return generation},metrics
 };return api;
})();

 // Validate JSON structure before parsing: bounded depth/nodes, duplicate keys and unsafe keys.
 FF.parseBackupText=text=>{
  if(typeof text!=='string'||new Blob([text]).size>10*1024*1024)throw Error('Backup exceeds the 10 MB safety limit.');
  let at=0,nodes=0;const space=()=>{while(/[\t\n\r ]/.test(text[at]||'\0'))at++},fail=()=>{throw Error('Backup is not valid JSON, has duplicate object keys or exceeds safe nesting limits.')};
  const string=()=>{if(text[at]!=='"')fail();const start=at++;while(at<text.length){const c=text[at++];if(c==='"'){try{return JSON.parse(text.slice(start,at))}catch{fail()}}if(c==='\\')at++;else if(c<' ')fail()}fail()};
  const primitive=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
  function value(depth){space();if(depth>40||++nodes>500000)fail();const c=text[at];if(c==='{'){at++;space();const keys=new Set();if(text[at]==='}'){at++;return}while(at<text.length){space();const key=string();if(keys.has(key)||['__proto__','prototype','constructor'].includes(key))fail();keys.add(key);space();if(text[at++]!==':')fail();value(depth+1);space();if(text[at]==='}'){at++;return}if(text[at++]!==',')fail()}fail()}else if(c==='['){at++;space();if(text[at]===']'){at++;return}while(at<text.length){value(depth+1);space();if(text[at]===']'){at++;return}if(text[at++]!==',')fail()}fail()}else if(c==='"')string();else{primitive.lastIndex=at;const match=primitive.exec(text);if(!match)fail();at=primitive.lastIndex}}
  value(0);space();if(at!==text.length)fail();try{return FF.safeParse(text)}catch{fail()}
 };

(()=>{
 'use strict';
 const parse=FF.safeParse;
 const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const date=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const [y,m,d]=s.split('-').map(Number),value=new Date(Date.UTC(y,m-1,d));return y>=1900&&y<=2199&&value.getUTCFullYear()===y&&value.getUTCMonth()+1===m&&value.getUTCDate()===d};
 const str=(s,max=10000)=>typeof s==='string'&&s.length<=max;
 const id=s=>str(s,180)&&s.length>0&&!['__proto__','prototype','constructor'].includes(s);
 const time=s=>typeof s==='string'&&(/^([01]\d|2[0-3]):[0-5]\d$/.test(s)||s==='');
 const number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 const dayMap=(m,test)=>obj(m)&&Object.entries(m).every(([k,v])=>date(k)&&test(v));
 function pauses(v){return Array.isArray(v)&&v.length<=1000&&v.every((p,i)=>obj(p)&&date(p.from)&&(p.to===null||date(p.to)&&p.to>p.from)&&(!i||v[i-1].to!==null&&v[i-1].to<=p.from))}
 function habit(h){return obj(h)&&(!('archivePeriods'in h)||pauses(h.archivePeriods))&&(!('category'in h)||str(h.category,500))&&(!('done'in h)||typeof h.done==='boolean')&&(!h.pausePeriods||pauses(h.pausePeriods))&&(!h.milestonesSeen||Array.isArray(h.milestonesSeen)&&h.milestonesSeen.length<=4&&h.milestonesSeen.every(x=>[7,30,100,365].includes(x)))&&str(h.name,500)&&h.name.trim()&&(!('id'in h)||id(h.id))&&(!('history'in h)||dayMap(h.history,v=>typeof v==='boolean'))&&(!h.schedule||['daily','weekdays','weekly'].includes(h.schedule))&&(!h.weekdays||Array.isArray(h.weekdays)&&h.weekdays.every(d=>Number.isInteger(d)&&d>=0&&d<=6))&&(!h.skipped||dayMap(h.skipped,v=>typeof v==='boolean'))&&(!h.journal||dayMap(h.journal,v=>str(v,4000)))&&(!h.createdDate||date(h.createdDate))&&(!h.effort||Number.isInteger(h.effort)&&number(h.effort,1,5))&&(!h.reminder||time(h.reminder))&&(!('weeklyGoal'in h)||Number.isInteger(h.weeklyGoal)&&number(h.weeklyGoal,1,7))&&(!h.scheduleHistory||Array.isArray(h.scheduleHistory)&&h.scheduleHistory.every(x=>obj(x)&&(!x.from||date(x.from))&&['daily','weekdays','weekly'].includes(x.schedule)&&Array.isArray(x.weekdays)&&x.weekdays.every(d=>Number.isInteger(d)&&number(d,0,6))&&(!('weeklyGoal'in x)||Number.isInteger(x.weeklyGoal)&&number(x.weeklyGoal,1,7))))}
 function subtask(x){return obj(x)&&id(x.id)&&str(x.title,500)&&x.title.trim()&&typeof x.done==='boolean'}
 function academic(t){return (!('subjectId'in t)||t.subjectId===''||id(t.subjectId))&&(!('academicKind'in t)||['','study','assignment','exam'].includes(t.academicKind))&&(!('examId'in t)||t.examId===''||id(t.examId))&&(!('dueDate'in t)||t.dueDate===''||date(t.dueDate))&&(!('dueTime'in t)||time(t.dueTime))}
 function segments(a){return Array.isArray(a)&&a.length<=10000&&a.every((x,i)=>obj(x)&&number(x.from,-3e12,8e12)&&number(x.to,x.from,8e12)&&(!i||a[i-1].to<=x.from))}
 function instant(v){return str(v,40)&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v))&&Date.parse(v)>=Date.UTC(1899,0,1)&&Date.parse(v)<Date.UTC(2201,0,1)}
 function subject(x){return obj(x)&&id(x.id)&&str(x.name,120)&&x.name.trim()&&['violet','blue','teal','amber','rose','green','slate','indigo'].includes(x.color)&&Number.isInteger(x.weeklyGoalMinutes)&&number(x.weeklyGoalMinutes,0,10080)&&(!('archived'in x)||typeof x.archived==='boolean')}
 function studyLog(x){return obj(x)&&id(x.id)&&id(x.subjectId)&&instant(x.startedAt)&&instant(x.endedAt)&&Date.parse(x.endedAt)>Date.parse(x.startedAt)&&number(x.minutes,1,720)&&Math.abs((Date.parse(x.endedAt)-Date.parse(x.startedAt))/60000-x.minutes)<.0001&&(!x.taskId||id(x.taskId))&&str(x.notes||'',4000)&&x.source==='manual'}
 function topic(x){return obj(x)&&id(x.id)&&id(x.subjectId)&&str(x.title,300)&&x.title.trim()&&(!x.examId||id(x.examId))&&(!('archived'in x)||typeof x.archived==='boolean')&&Array.isArray(x.history)&&x.history.length<=2000&&x.history.every(v=>obj(v)&&id(v.id)&&instant(v.at)&&(v.confidence===null||Number.isInteger(v.confidence)&&number(v.confidence,1,5))&&str(v.notes||'',2000))&&new Set(x.history.map(v=>v.id)).size===x.history.length}
 function availability(x){return obj(x)&&typeof x.configured==='boolean'&&time(x.start)&&x.start!==''&&time(x.end)&&x.end!==''&&x.end>x.start&&Array.isArray(x.weekdays)&&x.weekdays.length>0&&new Set(x.weekdays).size===x.weekdays.length&&x.weekdays.every(d=>Number.isInteger(d)&&number(d,0,6))}
 function task(t){return obj(t)&&(!('extraPrerequisites'in t)||listOfIds(t.extraPrerequisites))&&(!('relatedTasks'in t)||listOfIds(t.relatedTasks))&&(!('reminderLeadMinutes'in t)||t.reminderLeadMinutes===null||Number.isInteger(t.reminderLeadMinutes)&&number(t.reminderLeadMinutes,0,1440))&&academic(t)&&(!('manualOrder'in t)||number(t.manualOrder,0,1e9))&&id(t.id)&&str(t.title,500)&&t.title.trim()&&(t.date===''||date(t.date))&&(!('time'in t)||time(t.time))&&(!('duration'in t)||number(t.duration,5,720))&&(!('done'in t)||typeof t.done==='boolean')&&(!t.priority||['low','normal','high'].includes(t.priority))&&(!t.tags||Array.isArray(t.tags)&&t.tags.length<=12&&t.tags.every(v=>str(v,40)))&&(!t.dependsOn||id(t.dependsOn))&&(!t.seriesId||id(t.seriesId)&&date(t.occurrenceDate))&&(!t.completedAt||str(t.completedAt,40)&&Number.isFinite(Date.parse(t.completedAt)))&&(!t.description||str(t.description,10000))&&(!('actualMinutes'in t)||t.actualMinutes===null||number(t.actualMinutes,0,43200))&&(!t.subtasks||Array.isArray(t.subtasks)&&t.subtasks.length<=100&&t.subtasks.every(subtask)&&new Set(t.subtasks.map(x=>x.id)).size===t.subtasks.length)}
 function log(s){return obj(s)&&(!s.subjectId||id(s.subjectId))&&(!s.taskId||id(s.taskId))&&(!s.studySegments||segments(s.studySegments)&&s.studySegments.reduce((n,x)=>n+x.to-x.from,0)<=s.minutes*60000+1)&&(!('goal'in s)||str(s.goal,500))&&date(s.date)&&number(s.minutes,0,1080)&&(!s.id||id(s.id))&&(!s.notes||str(s.notes,4000))&&(!s.distractions||Array.isArray(s.distractions)&&s.distractions.length<=500&&s.distractions.every(x=>obj(x)&&str(x.text,500)&&str(x.at,40)))&&(!s.review||obj(s.review)&&str(s.review.completed,2000)&&str(s.review.improve,2000)&&number(s.review.rating,1,5))}
 function validSavedViews(views){
  const oneOf=(value,options)=>options.includes(value);
  return Array.isArray(views)&&views.length<=30&&new Set(views.map(v=>v?.id)).size===views.length&&views.every(v=>{
   if(!obj(v)||!id(v.id)||!str(v.name,60)||!v.name.trim()||!obj(v.filters))return false;
   const f=v.filters;
   return oneOf(v.view,['today','all','upcoming','inbox','overdue','history'])&&oneOf(v.sort,['schedule','priority','manual'])&&oneOf(v.days,[7,14,30,90])&&str(v.subject,180)&&str(f.query,500)&&str(f.tag,40)&&oneOf(f.priority,['all','high','normal','low'])&&oneOf(f.state,['all','pending','done'])&&oneOf(f.readiness,['all','waiting','ready'])&&oneOf(f.actual,['all','missing','logged'])&&(f.from===''||date(f.from))&&(f.to===''||date(f.to));
  });
 }
 function series(s){return obj(s)&&(!('reminderLeadMinutes'in s)||s.reminderLeadMinutes===null||Number.isInteger(s.reminderLeadMinutes)&&number(s.reminderLeadMinutes,0,1440))&&academic(s)&&(!s.blockedDates||dayMap(s.blockedDates,v=>typeof v==='boolean'))&&id(s.id)&&str(s.title,500)&&date(s.start)&&(['daily','weekdays','weekly','monthly'].includes(s.repeat)||s.repeat==='interval'&&Number.isInteger(s.intervalDays)&&number(s.intervalDays,1,365))&&(!s.end||date(s.end)&&s.end>=s.start)&&(!('active'in s)||typeof s.active==='boolean')&&time(s.time)&&number(s.duration,5,720)&&['low','normal','high'].includes(s.priority)&&obj(s.skipped)&&dayMap(s.skipped,v=>typeof v==='boolean')&&(!s.tags||Array.isArray(s.tags)&&s.tags.length<=12&&s.tags.every(x=>str(x,40)))&&(!s.generatedThrough||date(s.generatedThrough))&&(!s.subtasks||Array.isArray(s.subtasks)&&s.subtasks.length<=100&&s.subtasks.every(subtask))}
 const listOfIds=v=>Array.isArray(v)&&v.length<=64&&new Set(v).size===v.length&&v.every(id);
 FF.parents=t=>[...new Set([t.dependsOn,...(t.extraPrerequisites||[])].filter(Boolean))];
 FF.references=t=>[...FF.parents(t),...(t.relatedTasks||[])];
 // Shared by startup validation, imports and the calendar before UI initialization.
 FF.eventDateMatches=(event,day,current)=>{
  if(day<event.start||event.end&&day>event.end)return false;
  if(event.repeat==='none')return day===event.start;
  if(event.repeat==='daily')return true;
  current??=new Date(day+'T00:00:00Z');
  if(event.repeat==='weekly')return current.getUTCDay()===new Date(event.start+'T00:00:00Z').getUTCDay();
  const last=new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+1,0)).getUTCDate();
  return event.repeat==='monthly'&&current.getUTCDate()===Math.min(Number(event.start.slice(-2)),last);
 };
 function validEvent(e){
  const slot=x=>obj(x)&&str(x.title,300)&&x.title.trim()&&time(x.time)&&Number.isInteger(x.duration)&&
   (x.time?x.duration>=1&&Number(x.time.slice(0,2))*60+Number(x.time.slice(3))+x.duration<=1440:x.duration===0);
  return slot(e)&&id(e.id)&&date(e.start)&&['none','daily','weekly','monthly'].includes(e.repeat)&&
   (e.end===''||date(e.end)&&e.end>=e.start)&&obj(e.exceptions)&&Object.keys(e.exceptions).length<=3660&&
   Object.entries(e.exceptions).every(([day,x])=>date(day)&&FF.eventDateMatches(e,day)&&(x===null||slot(x)))&&
   (e.lead===null||Number.isInteger(e.lead)&&number(e.lead,0,1440));
 }
 function checkTaskGraph(tasks){
  const records=new Map(tasks.map(t=>[t.id,t])),count=new Map(),children=new Map(),queue=[];
  for(const t of tasks){
   const parents=FF.parents(t);
   for(const ref of t.relatedTasks||[])if(!records.has(ref)||ref===t.id)throw Error('Invalid related task.');
   count.set(t.id,parents.length);
   if(!parents.length)queue.push(t.id);
   for(const parent of parents){
    if(!records.has(parent))throw Error('A task prerequisite is missing.');
    if(!children.has(parent))children.set(parent,[]);
    children.get(parent).push(t.id);
   }
  }
  for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])||[]){
   const n=count.get(child)-1;count.set(child,n);if(!n)queue.push(child);
  }
  if(queue.length!==tasks.length)throw Error('Task prerequisites contain a cycle.');
 }
 FF.checkTaskGraph=checkTaskGraph;
 function undoSnapshot(value,kind){if(!obj(value))return false;if(kind==='day')return Object.keys(value).every(k=>['history','skipped'].includes(k))&&['history','skipped'].every(k=>obj(value[k])&&typeof value[k].present==='boolean'&&typeof value[k].value==='boolean');return Object.keys(value).every(k=>['name','category','schedule','weekdays','effort','reminder','weeklyGoal','scheduleHistory','pausePeriods'].includes(k))&&habit({...value,id:'undo-habit',history:{},skipped:{},journal:{}})}
 const keys=new Set(['focusflowCalendarEvents','focusflowHabits','focusflowV5Tasks','focusflowV5FocusLog','focusSessions','pomSessions','pomFocusedSeconds','pomStudyDuration','pomShortDuration','pomLongDuration','pomBreakDuration','focusflowGlobalTheme','focusflowBreakProvider','focusflowBreakMusicUrl','focusflowCompletionSound','focusflowCalendarView','focusflowPlannerNotes','focusflowTaskSeries','focusflowPreferences','focusflowTimerState','focusflowReminderSeen','focusflow504Schema','focusflow505Schema','focusflowTopPriorities','focusflowHabitUndo','focusflowPendingReminders','focusflowPomodoroPresets','focusflowQuickUsage','focusflowSubjects','focusflowStudyLog','focusflowRevisionTopics','focusflowStudentAvailability','focusflowDataSchema','focusflowDataGeneration','focusflowProtection','focusflowBackupHistory']);

 FF.widgetIds53=['stats','study','timeline','deadlines','mode','habits','timer','weeklyGoal','thought','tasks','recent','week'];
 FF.validOnboarding53=x=>obj(x)&&(!('step'in x)||Number.isInteger(x.step)&&number(x.step,0,3))&&(!('done'in x)||typeof x.done==='boolean')&&(!('skipped'in x)||typeof x.skipped==='boolean')&&(!('samplesAdded'in x)||typeof x.samplesAdded==='boolean')&&(!('tourIndex'in x)||Number.isInteger(x.tourIndex)&&number(x.tourIndex,0,5))&&(!('habitId'in x)||id(x.habitId))&&(!('checklist'in x)||Array.isArray(x.checklist)&&x.checklist.length<=5&&new Set(x.checklist).size===x.checklist.length&&x.checklist.every(k=>['goals','task','habit','focus','backup'].includes(k)))&&(!('completed'in x)||Array.isArray(x.completed)&&x.completed.length<=10&&new Set(x.completed).size===x.completed.length&&x.completed.every(k=>['mode','goals','habit','walkthrough','task','focus','backup'].includes(k)))&&(!x.draft||obj(x.draft)&&(!('name'in x.draft)||str(x.draft.name,80))&&(!('mode'in x.draft)||['student','professional','personal'].includes(x.draft.mode))&&(!('focusGoal'in x.draft)||Number.isInteger(x.draft.focusGoal)&&number(x.draft.focusGoal,5,720))&&(!('weekGoal'in x.draft)||Number.isInteger(x.draft.weekGoal)&&number(x.draft.weekGoal,1,7))&&(!('intent'in x.draft)||str(x.draft.intent,140))&&(!('habit'in x.draft)||str(x.draft.habit,500))&&(!('frequency'in x.draft)||['daily','weekly'].includes(x.draft.frequency))&&(!('focusDuration'in x.draft)||Number.isInteger(x.draft.focusDuration)&&number(x.draft.focusDuration,1,180)));
 FF.validDashboard53=x=>obj(x)&&['order','hidden'].every(k=>!(k in x)||Array.isArray(x[k])&&x[k].length<=FF.widgetIds53.length&&new Set(x[k]).size===x[k].length&&x[k].every(id=>FF.widgetIds53.includes(id)));
 FF.feedbackCategories=['general','onboarding','tasks','habits','calendar','focus','study','accessibility','performance','data'];
 FF.validFeedback53=x=>obj(x)&&['feedback','bug'].includes(x.kind)&&str(x.summary,180)&&str(x.details,4000)&&str(x.expected,2000)&&str(x.actual,2000)&&str(x.steps,4000)&&typeof x.includeEnvironment==='boolean'&&(!('rating'in x)||x.rating===null||Number.isInteger(x.rating)&&number(x.rating,1,5))&&(!('category'in x)||FF.feedbackCategories.includes(x.category))&&(!('includeUsage'in x)||typeof x.includeUsage==='boolean');
 FF.validAI13=x=>obj(x)&&Object.keys(x).every(k=>['endpoint','scopes'].includes(k))&&x.endpoint==='/api/assistant'&&obj(x.scopes)&&Object.entries(x.scopes).every(([k,v])=>['tasks','habits','focus','subjects','history'].includes(k)&&typeof v==='boolean');
 FF.validEngagement14=c=>{if(!obj(c)||Object.keys(c).some(k=>!['layout','overview','density','weekStart','calendar','hoursConfigured','hours','quick','achievements','celebrate','reminders'].includes(k)))return false;const has=(k,test)=>!(k in c)||test(c[k]);return has('layout',v=>['balanced','focused','compact'].includes(v))&&has('overview',v=>['balanced','focus'].includes(v))&&has('density',v=>['comfortable','compact'].includes(v))&&has('weekStart',v=>[0,1].includes(v))&&has('calendar',v=>['month','week','day'].includes(v))&&['hoursConfigured','achievements','celebrate'].every(k=>has(k,v=>typeof v==='boolean'))&&has('hours',v=>obj(v)&&Object.keys(v).every(k=>['start','end','days'].includes(k))&&time(v.start)&&v.start&&time(v.end)&&v.end>v.start&&Array.isArray(v.days)&&v.days.length>0&&v.days.length<=7&&new Set(v.days).size===v.days.length&&v.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6))&&has('quick',v=>obj(v)&&Object.keys(v).every(k=>['pinned','hidden'].includes(k))&&['pinned','hidden'].every(k=>Array.isArray(v[k])&&v[k].length<=8&&new Set(v[k]).size===v[k].length&&v[k].every(x=>['task','inbox','habit','focus','upcoming','history','settings','study'].includes(x))))&&has('reminders',v=>obj(v)&&Object.keys(v).every(k=>['habits','tasks','deadlines','events','focus','focusComplete','breakComplete','lead','deadlineLead','allDay','focusAt','privateTitles'].includes(k))&&Object.entries(v).every(([k,x])=>['lead','deadlineLead'].includes(k)?Number.isInteger(x)&&x>=0&&x<=1440:['allDay','focusAt'].includes(k)?!!x&&time(x):typeof x==='boolean'))};
 function validEntry(k,raw){
  const decode=()=>FF.jsonKeys?.has(k)?FF.parseBackupText(raw):parse(raw);
  if(!str(raw,4000000))throw Error('Invalid value for '+k);
  if(/^focusflowReflection_\d{4}-(0[1-9]|1[0-2])$/.test(k))return;
  if(!keys.has(k))throw Error('Unsupported saved key: '+k);
  if(['focusflowCalendarEvents','focusflowHabits','focusflowV5Tasks','focusflowV5FocusLog','focusflowTaskSeries','focusflowSubjects','focusflowStudyLog','focusflowRevisionTopics'].includes(k)){const a=decode(),check={focusflowCalendarEvents:validEvent,focusflowHabits:habit,focusflowV5Tasks:task,focusflowV5FocusLog:log,focusflowTaskSeries:series,focusflowSubjects:subject,focusflowStudyLog:studyLog,focusflowRevisionTopics:topic}[k];if(!Array.isArray(a)||a.length>25000||!a.every(check))throw Error('Invalid records in '+k);const ids=a.filter(x=>x.id).map(x=>x.id);if(new Set(ids).size!==ids.length)throw Error('Duplicate record IDs in '+k);if(k==='focusflowV5Tasks'){const occurrences=a.filter(t=>t.seriesId).map(t=>t.seriesId+'@'+t.occurrenceDate);if(new Set(occurrences).size!==occurrences.length)throw Error('Duplicate recurring occurrence identity');checkTaskGraph(a);}return}
  if(['pomStudyDuration','pomShortDuration','pomLongDuration','pomBreakDuration'].includes(k)){const max={pomStudyDuration:10800,pomShortDuration:3600,pomLongDuration:5400,pomBreakDuration:5400}[k];if(!Number.isInteger(Number(raw))||!number(Number(raw),60,max))throw Error('Invalid timer duration');return}
  if(['pomSessions','focusSessions','pomFocusedSeconds'].includes(k)){if(!raw.trim()||!number(Number(raw),0,1e12)||k!=='pomFocusedSeconds'&&!Number.isInteger(Number(raw)))throw Error('Invalid counter');return}
  const enums={focusflowGlobalTheme:['light','dark'],focusflowBreakProvider:['spotify','apple'],focusflowCompletionSound:['on','off'],focusflowCalendarView:['month','week','day'],focusflow504Schema:['1'],focusflow505Schema:['1']};if(enums[k]){if(!enums[k].includes(raw))throw Error('Invalid '+k);return}
  if(k==='focusflowDataGeneration'){if(!id(raw))throw Error('Invalid workspace generation');return}if(k==='focusflowBreakMusicUrl'){if(raw.length>3000)throw Error('Music link too long');return}
  const v=decode();
  if(k==='focusflowDataSchema'){if(!obj(v)||!Number.isInteger(v.version)||v.version<1||v.version>10000||v.upgradedAt&&!instant(v.upgradedAt))throw Error('Invalid data schema version');return}
  if(k==='focusflowProtection'){if(!obj(v)||'reminderDays'in v&&![0,1,3,7,14,30].includes(v.reminderDays)||v.snoozedUntil&&!instant(v.snoozedUntil))throw Error('Invalid backup reminder preferences');return}
  if(k==='focusflowBackupHistory'){if(!Array.isArray(v)||v.length>1000||v.some(x=>!obj(x)||!id(x.id)||!instant(x.at)||!['backup','recovery','before-restore','restored'].includes(x.kind)||!str(x.filename,160)||!number(x.bytes,0,20000000)||!str(x.appVersion,20)))throw Error('Invalid backup history');return}

  if(k==='focusflowStudentAvailability'){if(!availability(v))throw Error('Invalid daily study window');return}
  if(k==='focusflowPlannerNotes'){if(!dayMap(v,x=>str(x,4000)))throw Error('Invalid day notes');return}
  if(k==='focusflowReminderSeen'){if(!obj(v)||Object.entries(v).some(([a,b])=>!id(a)||!str(b,40)))throw Error('Invalid reminder history');return}
  if(k==='focusflowPomodoroPresets'){if(!obj(v)||Object.keys(v).some(k=>!['study','short','long'].includes(k))||Object.entries({study:180,short:60,long:90}).some(([mode,max])=>!Array.isArray(v[mode])||!v[mode].length||v[mode].length>6||new Set(v[mode]).size!==v[mode].length||v[mode].some(x=>!Number.isInteger(x)||!number(x,1,max))))throw Error('Use 1–6 unique whole-minute presets within each mode’s duration limits.');return}
  if(k==='focusflowQuickUsage'){if(!obj(v)||Object.entries(v).some(([k,x])=>!['task','inbox','habit','focus','upcoming','history','settings','study'].includes(k)||!Number.isInteger(x)||!number(x,0,1000000)))throw Error('Invalid quick action preferences');return}
  if(k==='focusflowPreferences'){if(obj(v)&&'savedTaskViews'in v&&!validSavedViews(v.savedTaskViews))throw Error('Invalid saved task filters');if(obj(v)&&'engagement14'in v&&!FF.validEngagement14(v.engagement14))throw Error('Invalid working-style preferences');if(obj(v)&&'ai13'in v&&!FF.validAI13(v.ai13))throw Error('Invalid AI privacy preferences');if(obj(v)&&('workspaceMode'in v&&!['student','professional','personal'].includes(v.workspaceMode)||'dailyIntent'in v&&!str(v.dailyIntent,140)||'shortcuts'in v&&typeof v.shortcuts!=='boolean'||'onboarding53'in v&&!FF.validOnboarding53(v.onboarding53)||'dashboard53'in v&&!FF.validDashboard53(v.dashboard53)||'feedbackDraft'in v&&!FF.validFeedback53(v.feedbackDraft)))throw Error('Invalid workspace experience preferences');if(!obj(v)||('studentMode'in v&&typeof v.studentMode!=='boolean')||('onboardingDismissed'in v&&typeof v.onboardingDismissed!=='boolean')||('name'in v&&!str(v.name,80))||('focusGoal'in v&&(!Number.isInteger(v.focusGoal)||!number(v.focusGoal,5,720)))||('reminders'in v&&typeof v.reminders!=='boolean')||('notifications'in v&&typeof v.notifications!=='boolean')||('reducedMotion'in v&&typeof v.reducedMotion!=='boolean')||('weekGoal'in v&&(!Number.isInteger(v.weekGoal)||!number(v.weekGoal,1,7))))throw Error('Invalid preferences');return}
  if(k==='focusflowTopPriorities'){if(!dayMap(v,x=>Array.isArray(x)&&x.length<=3&&x.every(id)&&new Set(x).size===x.length))throw Error('Invalid Top 3 priorities');return}
  if(k==='focusflowHabitUndo'){if(!Array.isArray(v)||v.length>20||v.some(x=>!obj(x)||!id(x.id)||!id(x.habitId)||!str(x.label,100)||!obj(x.before)||!obj(x.after)||!['day','edit'].includes(x.kind)||!undoSnapshot(x.before,x.kind)||!undoSnapshot(x.after,x.kind)||x.kind==='day'&&!date(x.day)||!number(x.at,0,1e15)))throw Error('Invalid habit undo history');return}
  if(k==='focusflowPendingReminders'){if(!obj(v)||Object.entries(v).some(([k,x])=>!id(k)||!obj(x)||!date(x.date)||!time(x.time)||!number(x.until,0,1e15)||!number(x.notifiedAt,0,1e15)))throw Error('Invalid pending reminders');return}
  if(k==='focusflowTimerState')FF.validateTimer(v);
 }
 FF.validateTimer=s=>{if(!obj(s)||s.version!==1||!['study','short','long'].includes(s.mode)||!obj(s.modes)||!number(s.savedAt,0,1e15)||typeof s.running!=='boolean'||!id(s.owner)||!number(s.leaseExpires,0,1e15)||!number(s.deadline,0,1e15)||!number(s.accountedAt,0,1e15))throw Error('Invalid timer recovery state');for(const [k,max]of [['study',10800],['short',3600],['long',5400]]){const m=s.modes[k];if(!obj(m)||!number(m.duration,60,max)||!number(m.remainingMs,0,m.duration*1000)||!str(m.notes,4000)||(!(!m.subjectId||id(m.subjectId)))||(!(!m.taskId||id(m.taskId)))||(m.studySegments&&(!segments(m.studySegments)||m.studySegments.reduce((n,x)=>n+x.to-x.from,0)>m.elapsedMs+1))||('goal'in m&&!str(m.goal,500))||!Array.isArray(m.distractions)||m.distractions.length>500||m.distractions.some(d=>!obj(d)||!str(d.text,500)||!str(d.at,40))||!number(m.elapsedMs,0,m.duration*1000)||!id(m.id)||Math.abs(m.elapsedMs+m.remainingMs-m.duration*1000)>1)throw Error('Invalid recovered '+k+' timer')}if(s.breakFinished&&(!obj(s.breakFinished)||!id(s.breakFinished.id)||!number(s.breakFinished.at,0,1e15)||!['short','long'].includes(s.breakFinished.mode)))throw Error('Invalid break recovery record');if(s.running&&(!s.deadline||!s.accountedAt||Math.abs(s.deadline-s.accountedAt-s.modes[s.mode].remainingMs)>1))throw Error('Invalid timer deadline');return s};
 FF.valid={obj,date,id,time,habit,task,log,series,subtask,subject,studyLog,topic,availability,segments};FF.validEntry=validEntry;FF.savedKeys=keys;FF.jsonKeys=new Set([...keys].filter(k=>!['pomStudyDuration', 'pomShortDuration', 'pomLongDuration', 'pomBreakDuration', 'pomSessions', 'focusSessions', 'pomFocusedSeconds', 'focusflowDataGeneration', 'focusflowGlobalTheme', 'focusflowBreakProvider', 'focusflowCompletionSound', 'focusflowCalendarView', 'focusflow504Schema', 'focusflow505Schema', 'focusflowBreakMusicUrl'].includes(k)));
 FF.validateBackup=payload=>{if(!obj(payload)||payload.app!=='FocusFlow'||payload.format!==1||!obj(payload.data))throw Error('Choose a FocusFlow JSON backup (format 1).');if('schemaVersion'in payload&&(!Number.isInteger(payload.schemaVersion)||payload.schemaVersion<0||payload.schemaVersion>2))throw Error('This backup uses a newer or invalid data schema. Keep it and open a compatible FocusFlow version.');if(payload.kind==='incomplete-recovery'||payload.manifest?.incomplete===true)throw Error('This recovery file is incomplete. Keep it for repair and use a complete backup for ordinary restore. Nothing was replaced.');if('version'in payload&&!str(payload.version,30)||'exportedAt'in payload&&!instant(payload.exportedAt)||'kind'in payload&&!['backup','recovery'].includes(payload.kind))throw Error('Invalid backup metadata. No records were replaced.');const entries=Object.entries(payload.data);if(!entries.length||entries.length>1000)throw Error('Backup has no records or too many entries.');for(const[k,v]of entries)FFStorage.validate(k,v);if(payload.data.focusflowDataSchema&&parse(payload.data.focusflowDataSchema).version>2)throw Error('This data needs a newer FocusFlow version. No records were replaced.');if(payload.data.focusflowDataSchema&&'schemaVersion'in payload&&FF.safeParse(payload.data.focusflowDataSchema).version!==payload.schemaVersion)throw Error('Backup schema metadata is inconsistent. Nothing was replaced.');if(payload.manifest){if(!obj(payload.manifest)||!Array.isArray(payload.manifest.keys)||payload.manifest.keys.length!==entries.length||new Set(payload.manifest.keys).size!==entries.length||entries.some(([k])=>!payload.manifest.keys.includes(k)))throw Error('Backup is incomplete: its manifest does not match its data keys.')}return payload.data};
 FF.id=prefix=>prefix+'-'+(window.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
 FF.json=(k,fallback)=>{try{const v=parse(FFStorage.getItem(k));return v===null?fallback:v}catch{return fallback}};
 FF.preferences={name:'',focusGoal:50,weekGoal:5,reminders:false,notifications:false,reducedMotion:false};
 for(const [k,raw]of Object.entries(FFStorage.snapshot(true))){try{FFStorage.validate(k,raw)}catch(e){if(keys.has(k)||/^focusflowReflection_/.test(k)){let safe=null;try{const x=parse(raw),test={focusflowCalendarEvents:validEvent,focusflowHabits:habit,focusflowV5Tasks:task,focusflowV5FocusLog:log,focusflowTaskSeries:series,focusflowSubjects:subject,focusflowStudyLog:studyLog,focusflowRevisionTopics:topic}[k];if(test&&Array.isArray(x)){const seen=new Set();safe=JSON.stringify(x.filter(v=>test(v)&&(!v.id||!seen.has(v.id)&&seen.add(v.id))))}}catch{}FFStorage.quarantine(k,safe,e.message)}}}
 Object.assign(FF.preferences,FF.json('focusflowPreferences',{}));
 FF.attempt=fn=>{try{return fn()}catch(e){FF.error?.(e.message);return false}};
})();


