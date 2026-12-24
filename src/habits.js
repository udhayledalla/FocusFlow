/* Habit history remains date-keyed booleans. Skips and journal entries are separate. */
function v5Normalize(){
 let changed=false;const ids=new Set(),today=v5Today();habits=habits.filter(h=>h&&typeof h==='object'&&typeof h.name==='string');
 habits.forEach(h=>{if(!h.id||ids.has(h.id)){h.id=FF.id('habit');changed=true}ids.add(h.id);if(!h.history||Array.isArray(h.history)){h.history=h.done?{[v5Today()]:true}:{};changed=true}if(!h.schedule){h.schedule='daily';changed=true}if(!Array.isArray(h.weekdays)){h.weekdays=[0,1,2,3,4,5,6];changed=true}h.skipped=h.skipped||{};h.journal=h.journal||{};h.done=!!h.history[today]&&!h.skipped[today]});if(changed&&!FFStorage.blocked)saveHabits();
}
FF.habitSchedule=(h,date)=>{if(FF.archivedOn(h,date)&&!h.history?.[date]||h.createdDate&&date<h.createdDate||FF.habitPaused(h,date)&&!h.history?.[date])return false;const r=FF.rule(h,date);return r.schedule==='daily'||r.weekdays.includes(v5Parse(date).getDay())};
function v5Scheduled(h,date){return FF.habitSchedule(h,date)&&!h.skipped?.[date]}
function v5Streak(h){return FF.recordMemo('historical-streak',h,v5Today(),[habits,FF.revisions.habits],()=>calculateHabitStreak(h))}
function calculateHabitStreak(h){
 const today=v5Today();
 if(FF.rule(h,today).schedule==='weekly'){
  const first=h.createdDate||Object.keys(h.history||{}).sort()[0]||v5Today(),start=FF.weekStart(first),last=FF.weekStart(today);let longest=0,run=0;
  for(let d=start;d<=last;d=FF.shift(d,7)){const w=FF.habitWeek(h,d);if(FF.rule(h,w.end).schedule!=='weekly'||w.end>=today&&!w.met)continue;if(w.target===0)continue;run=w.met?run+1:0;longest=Math.max(longest,run);}
  return {current:run,longest,unit:'weeks'};
 }
 const keys=Object.keys(h.history).filter(k=>h.history[k]&&FF.valid.date(k)&&k<=today&&v5Scheduled(h,k)).sort();let longest=0,run=0,prev=null;
 for(const key of keys){let adjacent=false;if(prev){const d=v5Parse(prev);do{d.setDate(d.getDate()+1)}while(v5Date(d)<key&&!v5Scheduled(h,v5Date(d)));adjacent=v5Date(d)===key}run=adjacent?run+1:1;longest=Math.max(longest,run);prev=key}
 let current=0;if(keys.length){const d=v5Parse(today);if(!h.history[today])d.setDate(d.getDate()-1);while(v5Date(d)>=keys[0]){const day=v5Date(d);if(v5Scheduled(h,day)){if(!h.history[day])break;current++}d.setDate(d.getDate()-1)}}return {current,longest,unit:'days'};
}
function saveHabits(){try{FFStorage.commit({focusflowHabits:JSON.stringify(habits)});return true}catch(e){habits=FF.json('focusflowHabits',habits);FF.error?.(e.message);return false}}
FF.habitFields=h=>{const out={};for(const k of ['name','category','schedule','weekdays','effort','reminder','weeklyGoal','scheduleHistory','pausePeriods'])if(k in h)out[k]=FF.clone(h[k]);return out};
FF.daySnapshot=(h,day)=>({history:{present:Object.hasOwn(h.history||{},day),value:!!h.history?.[day]},skipped:{present:Object.hasOwn(h.skipped||{},day),value:!!h.skipped?.[day]}});
FF.habitMutation=(id,fn,refresh=true,undo=null)=>FF.attempt(()=>{
 const next=FF.json('focusflowHabits',habits).slice(),index=next.findIndex(h=>h.id===id);if(index<0)throw Error('This habit no longer exists. Close the editor and try again.');
 const h=next[index]=FF.clone(next[index]);h.history??={};h.skipped??={};h.journal??={};
 const before=undo?(undo.kind==='day'?FF.daySnapshot(h,undo.day):FF.habitFields(h)):null;fn(h);const values={focusflowHabits:JSON.stringify(next)};let history=FF.json('focusflowHabitUndo',FF.undoHistory),recorded=false;
 if(undo){const after=undo.kind==='day'?FF.daySnapshot(h,undo.day):FF.habitFields(h);if(!FF.same(before,after)){recorded=true;history=[...history,{...undo,id:FF.id('undo'),habitId:id,before,after,at:Date.now()}].slice(-20);values.focusflowHabitUndo=JSON.stringify(history)}}
 FFStorage.commit(values);habits=next;FF.undoHistory=history;v5Normalize();if(refresh){FF.refresh(['habits']);FF.checkReminders?.()}if(undo&&recorded)FF.toast(FF.pendingMilestone||undo.label,()=>FF.undoHabit(id),'Undo');FF.pendingMilestone='' ;return true;
});
FF.setHabitDay=(id,day,state)=>{FF.pendingMilestone='';return FF.habitMutation(id,h=>{if(FF.archivedOn(h,day))throw Error('Restore the habit before changing an archived day.');const wasDone=!!h.history[day];if(!FF.valid.date(day)||day>v5Today()||!FF.habitSchedule(h,day))throw Error('Check-ins are available for scheduled past or current days.');if(state==='skip'){h.skipped[day]=true;delete h.history[day]}else{delete h.skipped[day];h.history[day]=state==='done'}h.done=!!h.history[v5Today()];if(state==='done'&&!wasDone)FF.markMilestone(h)},true,{kind:'day',day,label:state==='skip'?'Habit day skipped.':state==='done'?'Habit completed.':'Habit check-in cleared.'})};
FF.undoHabit=habitId=>FF.attempt(()=>{
 const stack=FF.json('focusflowHabitUndo',FF.undoHistory),at=habitId?stack.findLastIndex(x=>x.habitId===habitId):stack.length-1;if(at<0){FF.toast('No habit changes to undo.');return false}const action=stack[at],next=FF.json('focusflowHabits',habits).map(h=>({...h,history:{...h.history},skipped:{...h.skipped},journal:{...h.journal},...(h.pausePeriods?{pausePeriods:FF.clone(h.pausePeriods)}:{})})),h=next.find(h=>h.id===action.habitId);if(!h)throw Error('This habit was deleted. Restore a backup to recover its history.');
 const current=action.kind==='day'?FF.daySnapshot(h,action.day):FF.habitFields(h);if(!FF.same(current,action.after))throw Error('This part of the habit changed since that action. Undo will not overwrite the newer change.');
 if(action.kind==='day')for(const key of ['history','skipped']){if(action.before[key].present)h[key][action.day]=action.before[key].value;else delete h[key][action.day]}else{for(const key of Object.keys(FF.habitFields(h)))delete h[key];Object.assign(h,FF.clone(action.before))}
 const today=v5Today();h.done=!!h.history[today]&&!h.skipped[today];stack.splice(at,1);FFStorage.commit({focusflowHabits:JSON.stringify(next),focusflowHabitUndo:JSON.stringify(stack)});habits=next;FF.undoHistory=stack;FF.refresh(['habits']);FF.toast('Habit change undone.');return true;
});
function toggleHabit(index){const h=habits[index];if(h)FF.setHabitDay(h.id,v5Today(),h.history[v5Today()]?'open':'done')}
function v5HabitControls(index){const h=habits[index],wrap=v5Cell('div','v5-habit-actions');for(const [label,fn]of [['Details',()=>FF.openHabit(h.id)],['Edit',()=>editV5Habit(index)],['Skip today',()=>FF.setHabitDay(h.id,v5Today(),'skip')],['↑',()=>moveV5Habit(index,-1)],['↓',()=>moveV5Habit(index,1)],['Delete',()=>deleteV5Habit(index)]])wrap.append(ffButton(label,fn));return wrap}
function openModal(){FF.drafts?.beforeOpen('habit');
 v5EditingHabit=null;document.querySelector('#modal h2').textContent='Add a habit';document.querySelector('#modal .save').textContent='Add habit';
 for(const [id,value]of [['habitInput',''],['categoryInput','Study'],['habitSchedule','daily'],['qHabitEffort',''],['qHabitReminder',''],['sHabitWeeklyGoal','3']])document.getElementById(id).value=value;
 document.querySelectorAll('#habitWeekdays input').forEach(x=>x.checked=true);FF.syncHabitFrequency?.();document.getElementById('qHabitError').textContent='';FF.drafts?.begin('habit',v5EditingHabit,v5EditingHabit?FF.habitEditBaseline:null);document.getElementById('modal').style.display='flex';ffOpenDialog('modal',document.activeElement);
}
function editV5Habit(i){FF.drafts?.beforeOpen('habit');
 const h=habits[i];if(!h)return;v5EditingHabit=h.id;FF.habitEditBaseline=FF.habitFields(h);document.querySelector('#modal h2').textContent='Edit habit';document.querySelector('#modal .save').textContent='Save changes';
 for(const [id,value]of [['habitInput',h.name],['categoryInput',h.category],['habitSchedule',h.schedule],['qHabitEffort',h.effort||''],['qHabitReminder',h.reminder||''],['sHabitWeeklyGoal',h.weeklyGoal||3]])document.getElementById(id).value=value;
 if(h.category&&![...document.getElementById('categoryInput').options].some(o=>o.value===h.category)){document.getElementById('categoryInput').append(new Option(h.category,h.category));document.getElementById('categoryInput').value=h.category}document.querySelectorAll('#habitWeekdays input').forEach(x=>x.checked=h.weekdays.includes(Number(x.value)));FF.syncHabitFrequency?.();document.getElementById('qHabitError').textContent='';FF.drafts?.begin('habit',v5EditingHabit,v5EditingHabit?FF.habitEditBaseline:null);document.getElementById('modal').style.display='flex';ffOpenDialog('modal',document.activeElement);
}
function closeModal(){document.getElementById('modal').style.display='none';ffCloseDialog()}
function addHabit(){
 const name=document.getElementById('habitInput').value.trim(),schedule=document.getElementById('habitSchedule').value,weekdays=Array.from(document.querySelectorAll('#habitWeekdays input:checked'),x=>Number(x.value));const weeklyGoal=Number(document.getElementById('sHabitWeeklyGoal').value);const effort=Number(document.getElementById('qHabitEffort').value)||null,reminder=document.getElementById('qHabitReminder').value;
 const err=document.getElementById('qHabitError');err.textContent='';if(!name||name.length>500||schedule!=='daily'&&!weekdays.length||schedule==='weekly'&&(!Number.isInteger(weeklyGoal)||weeklyGoal<1||weeklyGoal>weekdays.length)){err.textContent='Enter a habit name, eligible weekdays, and a weekly goal no larger than the eligible days.';err.focus();return}
 const fields={name,category:document.getElementById('categoryInput').value||'Other',schedule,weekdays,effort,reminder,...(schedule==='weekly'?{weeklyGoal}:{})};
 let undoAction=null;const ok=FF.attempt(()=>{const next=FF.json('focusflowHabits',habits).map(h=>({...h}));if(v5EditingHabit){const h=next.find(h=>h.id===v5EditingHabit);if(!h)throw Error('This habit changed in another tab. Close the form and try again.');FF.assertUnchanged(FF.habitFields(h),FF.habitEditBaseline);const before=FF.habitFields(h);if(h.schedule!==schedule||JSON.stringify(h.weekdays)!==JSON.stringify(weekdays)||h.weeklyGoal!==fields.weeklyGoal){const effective=(h.schedule==='weekly'||schedule==='weekly')?FF.shift(FF.weekStart(v5Today()),7):v5Today();const past=(h.scheduleHistory||[{from:h.createdDate||'',schedule:h.schedule,weekdays:h.weekdays,...(h.weeklyGoal?{weeklyGoal:h.weeklyGoal}:{})}]).filter(s=>s.from<effective);fields.scheduleHistory=[...past,{from:effective,schedule,weekdays,...(schedule==='weekly'?{weeklyGoal}:{})}]}Object.assign(h,fields);if(schedule!=='weekly')delete h.weeklyGoal;undoAction={id:FF.id('undo'),habitId:h.id,kind:'edit',label:'Habit edited.',before,after:FF.habitFields(h),at:Date.now()}}else next.push({...fields,id:FF.id('habit'),createdDate:v5Today(),history:{},skipped:{},journal:{},done:false});const stack=undoAction?[...FF.json('focusflowHabitUndo',FF.undoHistory),undoAction].slice(-20):FF.undoHistory;FFStorage.commit({focusflowHabits:JSON.stringify(next),focusflowHabitUndo:JSON.stringify(stack)});habits=next;FF.undoHistory=stack;return true});if(ok){FF.drafts.saved('habit');closeModal();FF.refresh(['habits']);FF.toast(undoAction?'Habit edited.':'Habit saved.',undoAction?()=>FF.undoHabit(undoAction.habitId):null,'Undo')}else err.textContent='Habit was not saved. Your draft is kept. Review newer changes by reopening, or resolve the storage warning.';
}
function moveV5Habit(i,delta){const j=i+delta;if(j<0||j>=habits.length)return;const next=habits.slice();[next[i],next[j]]=[next[j],next[i]];FF.attempt(()=>{FFStorage.commit({focusflowHabits:JSON.stringify(next)});habits=next;FF.refresh(['habits'])})}
function deleteV5Habit(i){const h=habits[i];if(!h)return;FF.confirm('Delete this habit?','Its completion history, skip days and journal will also be removed. Export a backup first if you want to keep them.',()=>FF.attempt(()=>{const next=FF.json('focusflowHabits',habits).filter(x=>x.id!==h.id);FFStorage.commit({focusflowHabits:JSON.stringify(next)});habits=next;if(FF.habitId===h.id)FF.habitId=null;FF.refresh(['habits'])}))}
FF.openHabit=id=>{const already=FF.page==='habits';FF.habitId=id;FF.habitDay=v5Today();FF.heatmapFocus=v5Today();showPage('habits');if(already)FF.renderHabitDetail();FF.flushRender?.();document.getElementById('qHabitDetailTitle')?.focus()};
FF.renderAllHabits=()=>{
 const box=document.getElementById('qAllHabits');if(!box)return;FF.renderHabitFilterOptions?.();box.replaceChildren();const matches=habits.filter(FF.habitMatches);for(const h of matches.slice(0,FF.habitLimit)){const row=v5Cell('div','q-habit-summary'),b=ffButton(h.name,()=>FF.openHabit(h.id));b.classList.add('q-text-button');b.dataset.ffFocusKey='habit-detail:'+h.id;row.append(b,v5Cell('small','',h.category+' · '+(h.schedule==='daily'?'Daily':h.schedule==='weekly'?(h.weeklyGoal||3)+' days per week':h.weekdays.map(d=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', '))+(FF.habitPaused(h,v5Today())?' · Paused':h.skipped?.[v5Today()]?' · Skipped today':'')));const rate=FF.habitProgress(h,FF.shift(v5Today(),-29),v5Today()).rate;row.append(v5Cell('span','p-consistency',rate===null?'No closed period yet':rate+'% consistency'));const today=v5Today(),week=FF.habitWeek(h,today);
  const strip=v5Cell('div','week-strip');
  let checked=0;
  for(const date of FF.days(week.start,week.end)){
   const done=!!h.history?.[date],state=done?'Done':h.skipped?.[date]?'Skipped':v5Scheduled(h,date)?(date<today?'Missed':'Scheduled'):'Rest';
   if(done)checked++;
   const cell=v5Cell('span','',v5Parse(date).toLocaleDateString(undefined,{weekday:'narrow'}));
   cell.dataset.state=state;
   cell.title=date+' · '+state;
   cell.setAttribute('aria-hidden','true');
   if(date===today)cell.classList.add('current');
   strip.append(cell);
  }
  const weekly=FF.rule(h,today).schedule==='weekly';
  const summary=weekly ? week.done+' of '+week.target+' this week' : checked+' check-in'+(checked===1?'':'s')+' this week';
  strip.append(v5Cell('small','',summary));
  row.append(strip);
  box.append(row)}if(matches.length>FF.habitLimit)box.append(ffButton('Show more habits ('+Math.min(matches.length,FF.habitLimit)+' of '+matches.length+' shown)',()=>{FF.habitLimit+=50;FF.renderAllHabits()}));if(!matches.length){
  const empty=v5Cell('div','ff-empty');
  empty.append(v5Cell('strong','',habits.length?'No habits match these filters.':'Start with one small habit.'));
  empty.append(habits.length?ffButton('Reset habit filters',()=>document.getElementById('sClearHabits').click()):ffButton('Create a habit',()=>openModal()));
  box.append(empty);
 }
};
FF.renderHabitDetail=()=>{FF.drafts?.flush('journal');
 const box=document.getElementById('qHabitDetail');if(!box)return;const h=habits.find(h=>h.id===FF.habitId);box.hidden=!h;if(!h)return;
 const day=FF.habitDay||v5Today(),stats=v5Streak(h);box.replaceChildren();const undo=ffButton('Undo last habit change',()=>FF.undoHabit(h.id));undo.disabled=!FF.undoHistory.some(x=>x.habitId===h.id);box.append(undo);const back=ffButton('All habits',()=>{FF.habitId=null;box.hidden=true});const title=v5Cell('h2','',h.name);title.id='qHabitDetailTitle';title.tabIndex=-1;box.append(back,title,ffButton(FF.archivedOn(h,v5Today())?'Restore habit':'Archive habit',()=>FF.archiveHabit(h.id,!FF.archivedOn(h,v5Today()))),v5Cell('p','product-muted',h.category+' · '+(h.schedule==='daily'?'Every day':h.schedule==='weekly'?(h.weeklyGoal||3)+' days per week':h.weekdays.map(d=>['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d]).join(', '))+(h.effort?' · Effort '+h.effort+' / 5':'')));
 const metrics=v5Cell('div','q-metrics');for(const [label,value]of [['Current streak',stats.current+' '+stats.unit],['Best streak',stats.longest+' '+stats.unit],['Last 30 days',(()=>{const rate=FF.habitProgress(h,FF.shift(v5Today(),-29),v5Today()).rate;return rate===null?'—':rate+'%'})()],['Skipped days',Object.values(h.skipped||{}).filter(Boolean).length]])metrics.append(ffMetric(label,value,''));if(FF.rule(h,day).schedule==='weekly'){const week=FF.habitWeek(h,day);metrics.append(ffMetric('This week',week.done+' / '+week.target,week.met?'Weekly goal reached':'Flexible days; the week is still open.'))}box.append(metrics,v5Cell('p','product-muted','Skipped days are excluded from completion rates and preserve your streak. Weekly goals are assessed after Sunday; the current week stays open.'));
 const choose=v5Cell('label','q-field','History date');const date=v5Cell('input');date.type='date';date.id='qHabitHistoryDate';date.value=day;date.max=v5Today();date.onchange=()=>{if(FF.valid.date(date.value)&&date.value<=v5Today()){FF.habitDay=date.value;FF.heatmapFocus=date.value;FF.renderHabitDetail();document.getElementById('qHabitHistoryDate').focus({preventScroll:true})}};choose.append(date);box.append(choose);
 FF.renderHabitExperience(box,h);
 const archived=FF.archivedOn(h,day),scheduled=FF.habitSchedule(h,day),skipped=!!h.skipped?.[day],completed=!!h.history[day];
 const state=completed?'Completed':archived?'Archived':FF.habitPaused(h,day)?'Paused':skipped?'Skipped':scheduled?'No check-in recorded':'Not scheduled';
 box.append(v5Cell('p','q-day-state',day+' · '+state));
 const actions=v5Cell('div','q-actions');
 for(const [label,value,key]of [['Mark complete','done','complete'],[skipped?'Undo skip':'Skip this day',skipped?'open':'skip','skip'],['Clear check-in','open','clear']]){
  const b=ffButton(label,()=>FF.setHabitDay(h.id,day,value));b.dataset.ffFocusKey='habit-day:'+key;
  b.disabled=archived||!scheduled||day>v5Today()||(key==='complete'&&completed)||(key==='clear'&&!completed&&!skipped);
  actions.append(b);
 }
 box.append(actions);
 if(archived||!scheduled)box.append(v5Cell('p','product-muted','This day is available for review. Check-ins are limited to scheduled, unarchived days.'));
 else if(day<v5Today()&&!completed&&!skipped)box.append(v5Cell('p','product-muted','If you did the habit on this day, record it here. You can also leave the day open.'));

 const journal=v5Cell('label','q-field','Journal for '+day);const note=v5Cell('textarea');note.id='qHabitJournal';note.rows=4;note.maxLength=4000;const draftKey=h.id+'@'+day;FF.habitDrafts??={};FF.habitDraftBases??={};let savedJournal=Object.hasOwn(FF.habitDraftBases,draftKey)?FF.habitDraftBases[draftKey]:h.journal?.[day]||'';note.value=FF.habitDrafts[draftKey]??h.journal?.[day]??'';note.oninput=()=>{if(!Object.hasOwn(FF.habitDraftBases,draftKey))FF.habitDraftBases[draftKey]=savedJournal;FF.habitDrafts[draftKey]=note.value};journal.append(note);const status=v5Cell('span','q-save-status','Press Save journal to keep this note.');status.id='qHabitJournalStatus';status.setAttribute('role','status');box.append(journal,ffButton('Save journal',()=>{if(FF.habitMutation(h.id,x=>{FF.assertUnchanged(x.journal[day]||'',savedJournal);x.journal[day]=note.value},false)){FF.drafts.saved('journal');savedJournal=note.value;FF.drafts.journalBegin(h.id,day,savedJournal);delete FF.habitDrafts[draftKey];delete FF.habitDraftBases[draftKey];status.textContent='Journal saved on this device.';}else status.textContent='Journal was not saved. Your draft is kept. Review newer changes or the storage warning.';}),ffButton('Reload saved journal',()=>FF.confirm('Reload the saved journal?','This discards this unsaved journal draft only. Copy any text you want to keep first. Saved history and notes are not deleted.',()=>{FF.drafts.saved('journal');delete FF.habitDrafts[draftKey];delete FF.habitDraftBases[draftKey];FF.renderHabitDetail();document.getElementById('qHabitJournal')?.focus()})),status);
 FF.drafts?.journalBegin(h.id,day,savedJournal);
 const history=v5Cell('div','q-history');for(let i=0;i<30;i++){const d=v5Parse(v5Today());d.setDate(d.getDate()-i);const k=v5Date(d);if(!FF.habitSchedule(h,k))continue;const b=ffButton(k+' · '+(h.skipped?.[k]?'Skipped':h.history[k]?'Completed':'Not completed'),()=>{FF.habitDay=k;FF.renderHabitDetail()});history.append(b)}const disclosure=v5Cell('details','p-history-disclosure');disclosure.open=!!FF.habitHistoryOpen;disclosure.ontoggle=()=>FF.habitHistoryOpen=disclosure.open;disclosure.append(v5Cell('summary','','Recent check-ins'),history);box.append(disclosure);const recent=FF.habitProgress(h,FF.shift(v5Today(),-6),v5Today());
 const insight=recent.due?recent.done+' check-ins from '+recent.due+' assessed opportunities over the past seven days. Adjust the routine if your week has changed.':'There are no assessed opportunities in the past seven days yet. Check in when it fits.';
 box.append(v5Cell('p','q-insight',insight));
};



FF.archiveHabit=(id,archive)=>FF.habitMutation(id,h=>{
 const day=v5Today(),periods=h.archivePeriods||[],last=periods.at(-1);
 if(FF.archivedOn(h,day)===archive)throw Error('The archive status changed. Reopen the habit to review its current state.');
 if(last?.from>day)throw Error('Check your device date before changing archive status.');
 if(archive)periods.push({from:day,to:null});
 else if(last.from===day)periods.pop();else last.to=day;
 h.archivePeriods=periods;
});
