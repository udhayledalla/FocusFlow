/* One unified, local-time scheduler. Existing heartbeat calls it; no closed-page service. */
FF.reminderSeen=FF.json('focusflowReminderSeen',{});
(()=>{
 'use strict';const R=FF.reminders14={running:null,items:new Map(),completions:new Map(),limit:20,unsaved:null,error:'',truncated:false,epoch:0,closed:false};
 const options=()=>{const base=FF.engagement?.config({})||{hoursConfigured:false,hours:{start:'09:00',end:'17:00',days:[1,2,3,4,5]},reminders:{}};const saved=FF.json('focusflowPreferences',{}).engagement14||{};return{...base,...saved,hours:{...base.hours,...saved.hours},reminders:{...base.reminders,...saved.reminders}}};
 R.wall=(date,time)=>{if(!FF.valid.date(date)||!time||!FF.valid.time(time))return null;const y=Number(date.slice(0,4)),m=Number(date.slice(5,7))-1,d=Number(date.slice(8)),h=Number(time.slice(0,2)),min=Number(time.slice(3)),at=new Date(y,m,d,h,min);return at.getFullYear()===y&&at.getMonth()===m&&at.getDate()===d&&at.getHours()===h&&at.getMinutes()===min?at.getTime():null};
 R.key=async parts=>{if(!globalThis.crypto?.subtle){const raw=JSON.stringify(parts);let a=2166136261,b=5381;for(let i=0;i<raw.length;i++){a=Math.imul(a^raw.charCodeAt(i),16777619);b=Math.imul(b,33)^raw.charCodeAt(i)}return'r14-local-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(parts)));return'r14-'+[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')};
 R.candidates=async()=>{
  const now=Date.now(),today=v5Today(),c=options(),cfg=c.reminders,rows=[],hs=FF.json('focusflowHabits',habits),tasks=FF.json('focusflowV5Tasks',v5Tasks),focus=FF.json('focusflowV5FocusLog',v5FocusLog);R.truncated=false;
  const push=(kind,id,title,date,time,lead=0,key=null)=>{if(!Number.isInteger(lead)||lead<0||lead>1440)return;const target=R.wall(date,time);if(target===null)return;const at=target-lead*60000;if(at>now||now-at>86400000)return;rows.push({kind,id,title,date,time,lead,at,day:v5Date(new Date(at)),key})};
  const minute=new Date().getHours()*60+new Date().getMinutes(),clock=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
  if(cfg.habits!==false)for(const raw of hs){const h={history:{},skipped:{},weekdays:[0,1,2,3,4,5,6],...raw};if(h.reminder&&FF.isHabitDue(h,today)&&!h.history[today])push('habit',h.id,h.name,today,h.reminder,0,h.id)}
  if(cfg.events)for(const day of [FF.shift(today,-1),today,FF.shift(today,1)])for(const e of FF.events.on(day)){if(e.record.lead!==null)push('calendarEvent',e.record.id,e.title,day,e.time||cfg.allDay||'09:00',e.record.lead)}
  for(const t of tasks){if(t.done||!t.date&&!t.dueDate)continue;if(t.academicKind==='exam'){if(cfg.events)push('event',t.id,t.title,t.date,t.time||cfg.allDay||'09:00',cfg.deadlineLead??60);continue}if(cfg.tasks&&t.date)push('task',t.id,t.title,t.date,t.time||cfg.allDay||'09:00',t.reminderLeadMinutes??cfg.lead??15);if(cfg.deadlines&&t.dueDate)push('deadline',t.id,t.title,t.dueDate,t.dueTime||cfg.allDay||'09:00',cfg.deadlineLead??60)}
  if(cfg.focus&&c.hours.days.includes(new Date().getDay())&&(!c.hoursConfigured||minute>=clock(c.hours.start)&&minute<=clock(c.hours.end))&&!FF.timer?.state.running&&focus.filter(s=>s.date===today).reduce((n,s)=>n+s.minutes,0)<(FF.preferences.focusGoal||50))push('focus','daily-focus','Make room for your focus goal',today,cfg.focusAt||'09:00');
  for(const[id,e]of R.completions){if(now-e.at>900000){R.completions.delete(id);continue}if(!cfg[e.kind])continue;const saved=e.kind==='focusComplete'?focus.some(s=>s.id===e.id&&s.minutes>0):FF.json('focusflowTimerState',null)?.breakFinished?.id===e.id;if(saved)rows.push({...e,key:null,time:'',lead:0})}
  rows.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));if(rows.length>500){rows.length=500;R.truncated=true}
  return(await Promise.all(rows.map(async e=>({...e,key:e.key||await R.key(e.kind.endsWith('Complete')?[e.kind,e.id]:e.kind==='calendarEvent'?['event','calendar:'+e.id,e.date,e.time,e.lead]:[e.kind,e.id,e.date,e.time,e.lead])})))).filter(e=>e.key);
 };
 R.run=async(desktopAllowed,generation=FFStorage.generation,epoch=R.epoch)=>{
  if(R.closed||epoch!==R.epoch||generation!==FFStorage.generation||!FFStorage.checkGeneration()||FFStorage.blocked)return;const prefs=FF.json('focusflowPreferences',{});if(!prefs.reminders){R.items.clear();R.render();return}
  const candidates=await R.candidates();if(R.closed||epoch!==R.epoch||generation!==FFStorage.generation||!FFStorage.checkGeneration()||FFStorage.blocked)return;R.items=new Map(candidates.map(e=>[e.key,e]));const seen=FF.json('focusflowReminderSeen',{}),saved=FF.json('focusflowPendingReminders',{}),next=FF.clone(saved),now=Date.now();let changed=false;
  for(const key of Object.keys(next)){const e=R.items.get(key),p=next[key];if(!e||(e.kind==='habit'?seen[key]===e.day:Object.hasOwn(seen,key))||e.kind==='habit'&&p.date!==e.day||p.time!==e.time){delete next[key];changed=true}}
  for(const e of candidates)if(!(e.kind==='habit'?seen[e.key]===e.day:Object.hasOwn(seen,e.key))&&!next[e.key]){next[e.key]={date:e.day,time:e.time,until:0,notifiedAt:0};changed=true}
  const latest=FF.json('focusflowPreferences',{});if(!latest.reminders||!FF.same(latest.engagement14?.reminders,prefs.engagement14?.reminders)){R.render();return}const notify=Object.entries(next).filter(([key,p])=>R.items.has(key)&&p.until<=now&&!p.notifiedAt),canNotify=desktopAllowed&&latest.notifications&&'Notification'in window&&Notification.permission==='granted';
  let claimed=[];
  if(canNotify&&notify.length){try{const entries=await Promise.all(notify.map(async([key,p])=>({id:key,key:await R.key(['desktop-attempt',generation,key,p.date,p.time,p.until])})));claimed=await FF.notificationReceipts.claim(entries)}catch{R.unsaved=next;R.error='A desktop reminder receipt could not be saved. In-app reminders remain available; no desktop notification was attempted.';R.render();return}if(R.closed||epoch!==R.epoch||generation!==FFStorage.generation||!FFStorage.checkGeneration()||FFStorage.blocked)return;for(const[,p]of notify)p.notifiedAt=now;changed=true}
  // Only generated dismissal receipts expire; no task, habit, session or user note is removed.
  const cutoff=FF.shift(v5Today(),-35);let seenChanged=false;for(const[k,v]of Object.entries(seen))if(/^r14-(?:[a-f0-9]{64}|local-[a-f0-9]{16})$/.test(k)&&FF.valid.date(v)&&v<cutoff){delete seen[k];seenChanged=true}
  try{if(changed||seenChanged)FFStorage.commit({...changed?{focusflowPendingReminders:JSON.stringify(next)}:{},...seenChanged?{focusflowReminderSeen:JSON.stringify(seen)}:{}});FF.pendingReminders=next;FF.reminderSeen=seen;R.unsaved=null;R.error=''}catch{R.unsaved=next;R.error='Reminder state could not be saved. In-app alerts remain visible; no desktop notification was attempted.';R.render();return}
  if(canNotify&&claimed.length&&!R.closed&&epoch===R.epoch&&generation===FFStorage.generation&&FFStorage.checkGeneration()){try{const names=claimed.map(key=>R.items.get(key)?.title).filter(Boolean),cfg=options().reminders;new Notification('FocusFlow · '+claimed.length+' '+(claimed.length===1?'reminder':'reminders'),{body:cfg.privateTitles?names.join(', ').slice(0,500):'Open FocusFlow to review your reminders.',tag:'focusflow-reminders-'+v5Today(),silent:true})}catch{R.error='Browser could not display the notification. The receipt prevents duplicate attempts; in-app reminders remain available.'}}
  R.render();
 };
 FF.checkReminders=()=>{
  if(R.running)return R.running;
  const generation=FFStorage.generation,epoch=R.epoch;const work=async()=>{if(navigator.locks?.request&&globalThis.crypto?.subtle)await navigator.locks.request('focusflow-reminders14-'+generation,()=>R.run(true,generation,epoch));else await R.run(false,generation,epoch)};
  R.running=work().catch(()=>{R.error='Reminders could not be checked. Your records were not changed.';R.render()}).finally(()=>R.running=null);return R.running;
 };
 R.lock=work=>{const generation=FFStorage.generation,epoch=R.epoch,guard=()=>!R.closed&&epoch===R.epoch&&generation===FFStorage.generation&&FFStorage.checkGeneration()?work():false;return navigator.locks?.request?navigator.locks.request('focusflow-reminders14-'+generation,guard):Promise.resolve().then(guard)};
 FF.reminderAction=(id,action)=>R.lock(()=>FF.attempt(()=>{const pending=FF.json('focusflowPendingReminders',FF.pendingReminders),seen=FF.json('focusflowReminderSeen',FF.reminderSeen),p=pending[id];if(!p)return false;if(action==='snooze'){p.until=Date.now()+600000;p.notifiedAt=0}else{seen[id]=p.date;delete pending[id]}FFStorage.commit({focusflowPendingReminders:JSON.stringify(pending),focusflowReminderSeen:JSON.stringify(seen)});FF.pendingReminders=pending;FF.reminderSeen=seen;R.unsaved=null;R.render();return true}));
 R.completed=(mode,id)=>{const kind=mode==='study'?'focusComplete':'breakComplete';R.completions.set(kind+id,{kind,id,title:mode==='study'?'Focus session complete':'Break complete · return when ready',at:Date.now(),day:v5Today(),date:v5Today()});FF.checkReminders()};
 R.render=()=>{
  const root=document.getElementById('sReminders');if(!root)return;const pending=R.unsaved||FF.pendingReminders,due=Object.entries(pending).filter(([key,p])=>p.until<=Date.now()&&R.items.has(key)),enabled=FF.preferences.reminders;root.hidden=!enabled||!due.length&&!R.error;
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone,info=document.getElementById('p14Timezone');if(info)info.textContent='Device timezone: '+zone+'. Local wall times are re-evaluated on the next open-page check.'+(!navigator.locks?.request||!globalThis.crypto?.subtle||!globalThis.indexedDB?' Desktop reminders need available Web Locks, Web Crypto and IndexedDB; in-app reminders remain available.':'');
  const sig=JSON.stringify([enabled,due.map(([key,p])=>[key,p.until,R.items.get(key)?.title]),R.error,R.limit,R.truncated]);if(root.dataset.r14Signature===sig)return;root.dataset.r14Signature=sig;root.setAttribute('aria-label','Due reminders');root.replaceChildren();if(root.hidden)return;root.append(v5Cell('h2','',due.length+' '+(due.length===1?'reminder':'reminders')));
  for(const[key]of due.slice(0,R.limit)){
   const e=R.items.get(key),row=v5Cell('div','s-reminder-row');
   const open=()=>{
    if(e.kind==='habit')return FF.openHabit(e.id);
    if(e.kind==='focus'||e.kind==='focusComplete'||e.kind==='breakComplete')return showPage('pomodoro');
    if(e.kind==='calendarEvent'){
     const occurrence=FF.events.on(e.date).find(slot=>slot.record.id===e.id);
     if(occurrence)return FF.events.open(occurrence.record,occurrence.day);
     FF.toast('This calendar occurrence is no longer available.');FF.checkReminders();return;
    }
    return openTaskEditor(e.id);
   };
   const labels={habit:'Habit',task:'Task',deadline:'Deadline',event:'Exam',calendarEvent:'Calendar event',focus:'Focus invitation',focusComplete:'Focus complete',breakComplete:'Break complete'};
   row.append(ffButton(e.title,open),v5Cell('small','product-muted',labels[e.kind]),ffButton('Snooze 10m',()=>FF.reminderAction(key,'snooze')),ffButton('Dismiss today',()=>FF.reminderAction(key,'dismiss')));root.append(row);
  }
  if(due.length>R.limit)root.append(ffButton('Show more reminders',()=>{R.limit+=20;R.render()}));if(R.error)root.append(v5Cell('p','q-error',R.error));if(R.truncated)root.append(v5Cell('p','product-muted','This centre is limited to the first 500 due items. Review Tasks for the rest.'));root.append(v5Cell('p','product-muted','Runs while FocusFlow is open. Sleep and suspension can delay checks. No notifications are scheduled after closing the page.'));
 };
 window.addEventListener('pagehide',()=>{R.closed=true;R.epoch++;R.completions.clear()});window.addEventListener('pageshow',e=>{R.closed=false;if(e.persisted)Promise.resolve(R.running).then(()=>FF.checkReminders())});
 window.addEventListener('storage',e=>{if(FF.ready&&['focusflowPendingReminders','focusflowReminderSeen','focusflowHabits','focusflowV5Tasks','focusflowPreferences'].includes(e.key))FF.checkReminders()});
})();
