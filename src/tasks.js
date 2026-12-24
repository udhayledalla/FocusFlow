/* The existing task form, agenda, dashboard and calendar share these actions. */
FF.series=FF.json('focusflowTaskSeries',[]);
FF.taskView='today';FF.taskFilters={query:'',priority:'all',tag:'',state:'all',readiness:'all',from:'',to:'',actual:'all'};
FF.syncRepeatInterval=()=>{
 const active=document.getElementById('qTaskRepeat').value==='interval';
 document.getElementById('repeatIntervalField').hidden=!active;
 document.getElementById('repeatInterval').disabled=!active;
 FF.renderRepeatHint();
};
FF.repeatLabel=repeat=>{
 const weekday=FF.valid.date(repeat.start)?v5Parse(repeat.start).toLocaleDateString(undefined,{weekday:'long'}):'the selected weekday';
 return {daily:'Daily',weekdays:'Weekdays',weekly:'Weekly on '+weekday,
  interval:'Every '+(repeat.intervalDays||'chosen number of')+' days',monthly:'Monthly on the selected date'}[repeat.repeat];
};
FF.renderRepeatHint=()=>{
 const $=id=>document.getElementById(id),task=v5EditingTask&&FF.index().tasksById.get(v5EditingTask);
 if(task){
  const series=task.seriesId&&FF.series.find(row=>row.id===task.seriesId);
  $('qTaskRepeatHint').textContent=task.seriesId
   ? (series?FF.repeatLabel(series)+(series.active===false?' · future repeats stopped':'')+' · ':'')+
     'Occurrence '+task.occurrenceDate+'. Editing applies to this task only.'
   : 'Repeating schedules are chosen when creating a task.';
  return;
 }
 const repeat=$('qTaskRepeat').value,date=$('v5TaskDate').value,end=$('qTaskEnd').value,interval=Number($('repeatInterval').value);
 $('qTaskRepeatHint').textContent=repeat==='none'?'No repeating schedule.':
  !FF.valid.date(date)?'Choose a scheduled start date first.':
  end&&end<date?'Choose an end date on or after the start date.':
  repeat==='interval'&&(!Number.isInteger(interval)||interval<1||interval>365)?'Choose 1 to 365 whole days between repeats.':
  FF.repeatLabel({repeat,start:date,intervalDays:interval})+' from '+date+
  (FF.valid.date(end)?' through '+end:'. No end date set.')+' Each occurrence can be edited or skipped.';
};
FF.taskTemplates=[
 {name:'Choose a template…'},
 {name:'Deep work',title:'Deep work',duration:60,priority:'high',tags:['focus'],description:'Choose one outcome. Silence distractions. Review the result.'},
 {name:'Weekly planning',title:'Weekly planning',duration:30,tags:['planning'],description:'Review the past week, clear your inbox, and choose three priorities.'},
 {name:'Study session',title:'Study session',duration:45,tags:['study'],description:'Set a learning goal, practise actively, then summarise what you learned.'},
 {name:'Movement break',title:'Movement break',duration:15,tags:['wellbeing'],description:'Step away, stretch, and move.'}
];
FF.taskList=()=>v5Tasks;
FF.commitTasks=(next,series=FF.series)=>{if(next.length>25000)throw Error('This local workspace has reached the task safety limit. Export a backup before adding more.');FFStorage.commit({focusflowV5Tasks:JSON.stringify(next),focusflowTaskSeries:JSON.stringify(series)});v5Tasks=next;FF.series=series;return true};

FF.taskMutation=fn=>FF.attempt(()=>{const next=FF.clone(FF.json('focusflowV5Tasks',v5Tasks)),series=FF.json('focusflowTaskSeries',FF.series).map(s=>({...s,skipped:{...s.skipped}}));const result=fn(next,series);if(result===false)return false;FF.commitTasks(next,series);FF.refresh(['tasks']);return true});
FF.isBlocked=t=>FF.parents(t).some(id=>!FF.index().tasksById.get(id)?.done);
FF.completeTask=(id,done)=>FF.taskMutation(next=>{const t=next.find(x=>x.id===id);if(!t)return false;if(done&&t.subtasks?.some(x=>!x.done)){FF.error('Finish the subtasks before completing this task.');return false}if(done&&FF.parents(t).some(id=>!next.find(x=>x.id===id)?.done)){FF.error('Complete the prerequisite task first.');return false}t.done=done;if(done)t.completedAt=new Date().toISOString();else delete t.completedAt});
FF.deleteTask=id=>{const task=v5Tasks.find(t=>t.id===id);if(!task)return;FF.confirm(task.seriesId?'Skip this occurrence?':'Delete this task?',task.seriesId?'Only this occurrence is removed. The repeating series and other dates stay in place. You can undo while the series is unchanged.':'This removes the task. Habits and focus history stay in place. A guarded Undo is available after deletion.',()=>{let entry;const ok=FF.taskMutation((next,series)=>{const index=next.findIndex(t=>t.id===id);if(index<0){FF.error('This task was already removed. No other task was changed.');return false}const current=next[index];if(next.some(t=>FF.references(t).includes(id))){FF.error('Another task depends on this one. Change that prerequisite before deleting.');return false}entry={task:FF.clone(current),index};if(current.seriesId){const s=series.find(s=>s.id===current.seriesId);if(s){entry.seriesBefore=FF.clone(s);s.skipped[current.occurrenceDate]=true;entry.seriesAfter=FF.clone(s)}}next.splice(index,1)});if(ok)FF.toast(task.seriesId?'Occurrence skipped. The series is kept.':'Task deleted.',()=>FF.experience.restoreTask(entry),'Undo')})};
FF.skipTask=id=>FF.deleteTask(id);
FF.stopSeries=id=>FF.confirm('Stop future repeats?','Completed history and today’s task stay. Future unfinished occurrences are removed.',()=>FF.taskMutation((next,series)=>{const s=series.find(x=>x.id===id);if(!s)return false;const removed=new Set(next.filter(t=>t.seriesId===id&&!t.done&&t.occurrenceDate>v5Today()).map(t=>t.id));if(next.some(t=>!removed.has(t.id)&&FF.references(t).some(id=>removed.has(id)))){FF.error('A future occurrence is a prerequisite. Remove that dependency first.');return false}s.active=false;for(let i=next.length-1;i>=0;i--)if(removed.has(next[i].id))next.splice(i,1)}));
FF.rescheduleToday=id=>{const t=v5Tasks.find(t=>t.id===id);return t?FF.reschedule(id,v5Today(),t.time||''):false};
FF.ensureOccurrences=(days=30)=>{
 if(FFStorage.blocked||!FF.series.some(s=>s.active!==false))return;
 const next=v5Tasks.slice(),ids=new Set(next.map(t=>t.id)),occurrences=new Set(next.filter(t=>t.seriesId).map(t=>t.seriesId+'@'+t.occurrenceDate));const series=FF.series.map(s=>({...s,skipped:{...s.skipped},...(s.blockedDates?{blockedDates:{...s.blockedDates}}:{})}));let changed=false;
 const horizon=new Date();horizon.setDate(horizon.getDate()+days);const visibleStart=new Date(v5Year,v5Month,1),visibleEnd=new Date(v5Year,v5Month+1,7);
 for(const s of series){if(s.active===false)continue;const ranges=[];const start=v5Parse(s.generatedThrough||s.start);if(s.generatedThrough)start.setDate(start.getDate()+1);ranges.push([v5Date(start),v5Date(horizon)],[v5Date(visibleStart),v5Date(visibleEnd)],...Object.keys(s.blockedDates||{}).map(day=>[day,day]));
  for(const [from,to]of ranges){const d=v5Parse(from<s.start?s.start:from),end=s.end&&s.end<to?s.end:to;let count=0;for(;v5Date(d)<=end;d.setDate(d.getDate()+1)){if(++count>40000)throw Error('Repeating task range is too large. Export a backup and shorten the series.');const day=v5Date(d),scheduled=FF.repeatOn(s,day);const taskId=s.id+'@'+day;if(!scheduled||s.skipped[day]||ids.has(taskId)||occurrences.has(taskId))continue;const item=FF.student.studyOccurrence(s,day);if(s.academicKind==='study'){try{FF.student.validateScheduled(item,null,next)}catch{if(!s.blockedDates?.[day]){s.blockedDates??={};s.blockedDates[day]=true;changed=true}continue}}if(s.blockedDates?.[day]){delete s.blockedDates[day];changed=true}next.push(item);ids.add(taskId);occurrences.add(taskId);changed=true}}
  const through=v5Date(horizon);if(!s.generatedThrough||s.generatedThrough<through){s.generatedThrough=through;changed=true}
 }
 if(changed)FF.attempt(()=>FF.commitTasks(next,series));
};
function openTaskEditor(id){if(FF.ai)FF.ai.reviewing=null;FF.drafts?.beforeOpen('task');
 const t=v5Tasks.find(x=>x.id===id);v5EditingTask=t?.id||null;FF.taskEditBaseline=t?FF.clone(t):null;
 document.getElementById('v5TaskTitle').textContent=t?'Edit task':'Add task';
 for(const [input,value]of [['v5TaskName',t?.title||''],['v5TaskDescription',t?.description||''],['v5TaskDate',t?t.date:(FF.newTaskInbox?'':v5Selected)],['v5TaskTime',t?.time||''],['ffDuration',t?.duration||30],['v5TaskPriority',t?.priority||'normal'],['qTaskTags',(t?.tags||[]).join(', ')],['qTaskRepeat','none'],['repeatInterval','2'],['qTaskEnd','']])document.getElementById(input).value=value;
 FF.editSubtasks=FF.clone(t?.subtasks||[]);FF.renderSubtaskEditor();document.getElementById('sActualMinutes').value=t?.actualMinutes??'';document.getElementById('qTemplate').value='0';document.getElementById('qTaskError').textContent='';
 const repeat=document.getElementById('qTaskRepeat');repeat.disabled=!!t;
 document.getElementById('qTaskAdvanced').open=!!(t?.seriesId||t?.dependsOn||t?.tags?.length);
 const dep=document.getElementById('qTaskDependency');dep.replaceChildren(new Option('No prerequisite',''));for(const x of v5Tasks.filter(x=>x.id!==t?.id&&!x.done).slice(0,500))dep.append(new Option(x.title+(x.date?' · '+x.date:' · Inbox'),x.id));if(t?.dependsOn&&!Array.from(dep.options).some(o=>o.value===t.dependsOn)){const p=v5Tasks.find(x=>x.id===t.dependsOn);if(p)dep.append(new Option(p.title+(p.done?' · completed':p.date?' · '+p.date:' · Inbox'),p.id))}dep.value=t?.dependsOn||'';
 document.getElementById('qTaskSeriesActions').hidden=!t?.seriesId;
 document.getElementById('qSkipOccurrence').onclick=()=>{closeTaskEditor();FF.skipTask(t.id)};document.getElementById('qStopSeries').onclick=()=>{closeTaskEditor();FF.stopSeries(t.seriesId)};
 FF.student.initTaskFields(t);FF.syncRepeatInterval();document.getElementById('p14TaskReminder').value=t?.reminderLeadMinutes??'';FF.newTaskInbox=false;FF.drafts?.begin('task',t?.id||null,FF.taskEditBaseline);document.getElementById('v5TaskModal').style.display='flex';ffOpenDialog('v5TaskModal',document.activeElement);
}
function closeTaskEditor(){if(FF.ai)FF.ai.reviewing=null;document.getElementById('v5TaskModal').style.display='none';ffCloseDialog()}
function rescheduleV5Task(id){FF.openReschedule(id)}
FF.saveTask=event=>{
 event.preventDefault();const error=document.getElementById('qTaskError');error.textContent='';
 try{
  const read=id=>document.getElementById(id).value;
  FF.readSubtaskEditor();const fields={title:read('v5TaskName').trim(),description:read('v5TaskDescription').trim(),date:read('v5TaskDate'),time:read('v5TaskTime'),duration:Number(read('ffDuration')),priority:read('v5TaskPriority'),tags:[...new Set(read('qTaskTags').split(',').map(s=>s.trim()).filter(Boolean))],dependsOn:read('qTaskDependency'),actualMinutes:read('sActualMinutes')===''?null:Number(read('sActualMinutes')),subtasks:FF.clone(FF.editSubtasks||[]),reminderLeadMinutes:read('p14TaskReminder')===''?null:Number(read('p14TaskReminder'))};Object.assign(fields,FF.student.readTaskFields(fields));
  if(!fields.title){document.getElementById('v5TaskName').focus();throw Error('Enter a task title before saving.')}
  if(fields.time&&!fields.date){document.getElementById('v5TaskDate').focus();throw Error('Choose a date for this start time or clear the time to save in Inbox.')}
  if(!FF.valid.task({...fields,id:v5EditingTask||'new',done:false}))throw Error('Use a title, a valid date (or leave it blank for Inbox), a duration from 5 to 720 minutes, and up to 12 tags of 40 characters.');
  const next=FF.clone(FF.json('focusflowV5Tasks',v5Tasks)),series=FF.json('focusflowTaskSeries',FF.series).map(s=>({...s,skipped:{...s.skipped}}));
  const existing=next.find(t=>t.id===v5EditingTask);if(v5EditingTask&&!existing)throw Error('This task changed in another tab. Close the editor and search for it again.');
  if(existing)FF.assertUnchanged(existing,FF.taskEditBaseline);const taskId=existing?.id||FF.id('task');FF.student.validateScheduled({...existing,...fields,id:taskId},existing,next);if(fields.dependsOn){
   const byId=new Map(next.map(task=>[task.id,task]));
   const seen=new Set([taskId]);let current=fields.dependsOn;
   while(current){
    if(seen.has(current))throw Error('A task cannot depend on itself, directly or through another task.');
    seen.add(current);
    const parent=byId.get(current);
    if(!parent)throw Error('The prerequisite no longer exists. Choose another task.');
    current=parent.dependsOn;
   }
  }
  const repeat=read('qTaskRepeat');if(!existing&&repeat!=='none'){
   if(fields.actualMinutes!==null)throw Error('Record actual time on each occurrence after creating the series.');if(!fields.date)throw Error('Choose a start date for a repeating task.');if(fields.date<v5Today())throw Error('Start a new repeating series today or later. Create an ordinary task for past dates.');if(fields.dependsOn)throw Error('Add prerequisites to individual occurrences after creating the series.');
   const end=read('qTaskEnd');if(end&&(!FF.valid.date(end)||end<fields.date))throw Error('The repeat end date must follow the start date.');
   const s={...fields,id:FF.id('series'),start:fields.date,end,repeat,skipped:{},active:true};if(repeat==='interval'){s.intervalDays=Number(read('repeatInterval'));if(!Number.isInteger(s.intervalDays)||s.intervalDays<1||s.intervalDays>365)throw Error('Choose a repeat interval of 1 to 365 whole days.')}FF.student.validateSeries(s,next);series.push(s);
  }else if(existing){Object.assign(existing,fields);if(existing.done&&fields.subtasks.some(x=>!x.done)){existing.done=false;delete existing.completedAt}}else next.push({...fields,id:taskId,done:false,createdAt:new Date().toISOString()});
  FF.commitTasks(next,series);if(fields.date){v5Selected=fields.date;const d=v5Parse(v5Selected);v5Year=d.getFullYear();v5Month=d.getMonth()}FF.ensureOccurrences();FF.drafts.saved('task');FF.ai?.taskSaved(taskId);closeTaskEditor();FF.refresh(['tasks']);FF.toast(existing?'Task updated.':repeat!=='none'?'Repeating task created.':'Task added'+(!fields.date?' to Inbox.':'.'));
 }catch(e){error.textContent=e.message;error.focus()}
};
FF.applyTemplate=()=>{const t=FF.taskTemplates[Number(document.getElementById('qTemplate').value)];if(!t?.title)return;for(const [id,value]of [['v5TaskName',t.title],['v5TaskDescription',t.description],['ffDuration',t.duration],['v5TaskPriority',t.priority||'normal'],['qTaskTags',t.tags.join(', ')]])document.getElementById(id).value=value};
FF.renderTaskRow=(t,{recent=false}={})=>{
 const row=v5Cell('div','v5-task q-task-row'+(t.done?' done':''));row.dataset.taskId=t.id;row.dataset.priority=t.priority||'normal';
 const check=v5Cell('input');check.dataset.ffFocusKey='task-check:'+t.id;check.type='checkbox';check.checked=!!t.done;check.setAttribute('aria-label',(t.done?'Reopen ':'Complete ')+t.title);check.onchange=()=>{if(!FF.completeTask(t.id,check.checked))check.checked=!!t.done};
 const main=v5Cell('div','v5-task-main');const title=v5Cell('button','q-text-button',t.title);title.type='button';title.dataset.ffFocusKey='task-edit:'+t.id;title.onclick=()=>openTaskEditor(t.id);main.append(title,v5Cell('small','',(t.date||'Inbox')+(t.time?' · '+t.time:'')+' · Est. '+(t.duration||30)+'m'+(t.actualMinutes!=null?' / Actual '+t.actualMinutes+'m':'')+(t.seriesId?' · repeats':'')+(FF.isBlocked(t)?' · waiting for prerequisite':'')));
 if(t.tags?.length){const tags=v5Cell('div','q-tags');for(const tag of t.tags)tags.append(v5Cell('span','q-tag',tag));main.append(tags)}
 const actions=v5Cell('div','v5-task-actions');if(recent)actions.append(ffButton('Undo',()=>FF.completeTask(t.id,false)));else{actions.append(ffButton('Edit',()=>openTaskEditor(t.id)));if(!t.done&&t.date&&t.date<v5Today())actions.append(ffButton('Today',()=>FF.rescheduleToday(t.id)));actions.append(ffButton('Reschedule',()=>rescheduleV5Task(t.id)),ffButton(t.seriesId?'Skip once':'Delete',()=>FF.deleteTask(t.id)))}
 if(t.subtasks?.length){const details=v5Cell('details','s-subtasks');details.open=FF.openTaskSteps?.has(t.id)||false;const summary=v5Cell('summary','',(t.subtasks.filter(x=>x.done).length)+' / '+t.subtasks.length+' subtasks');details.append(summary);details.ontoggle=()=>{FF.openTaskSteps??=new Set();if(details.open)FF.openTaskSteps.add(t.id);else FF.openTaskSteps.delete(t.id)};for(const sub of t.subtasks){const label=v5Cell('label','s-subtask-check'),input=v5Cell('input');input.type='checkbox';input.checked=sub.done;input.dataset.ffFocusKey='subtask:'+t.id+'/'+sub.id;input.setAttribute('aria-label','Subtask '+sub.title);input.onchange=()=>FF.toggleSubtask(t.id,sub.id,input.checked);label.append(input,v5Cell('span','',sub.title));details.append(label)}main.append(details)}row.append(check,main,actions);FF.decorateTaskRow(row,t,recent);FF.student.decorateTaskRow(row,t);if(FF.page==='tasks'&&!recent)actions.append(ffButton('Links',()=>FF.relationships.open(t.id)));return row;
};
FF.renderTasks=()=>{
 const $=id=>document.getElementById(id),host=$('qTaskList');if(!host)return;const today=v5Today(),f=FF.taskFilters;FF.student.syncTaskFilter();
 const horizon=FF.shift(today,FF.deadlineDays);
 const {counts,tags,views}=FF.memo('task-list-views','current',[v5Tasks,FF.revisions.tasks,today,horizon,FF.student.enabled],()=>{
  const views={today:[],inbox:[],overdue:[],all:v5Tasks,upcoming:[],history:[]};
  const counts={today:0,inbox:0,overdue:0,all:0,upcoming:0,history:0},tags=new Set();
  for(const task of v5Tasks){
   for(const tag of task.tags||[])tags.add(tag);
   if(task.date===today){views.today.push(task);if(!task.done)counts.today++}
   if(!task.date){views.inbox.push(task);if(!task.done)counts.inbox++}
   if(task.done){views.history.push(task);counts.history++;continue}
   counts.all++;
   const date=FF.student.upcomingDate(task);
   if(date&&date<today){views.overdue.push(task);counts.overdue++}
   if(date>today&&date<=horizon){views.upcoming.push(task);counts.upcoming++}
  }
  return {counts,tags:[...tags].sort(),views};
 },1);
 document.querySelectorAll('[data-task-view]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.taskView===FF.taskView));b.querySelector('span').textContent=counts[b.dataset.taskView]??0});
 const tagSelect=$('qFilterTag');if(JSON.stringify(tags)!==tagSelect.dataset.tags){tagSelect.replaceChildren(new Option('All tags',''));for(const tag of tags)tagSelect.append(new Option(tag,tag));tagSelect.dataset.tags=JSON.stringify(tags);tagSelect.value=f.tag;}
 if(f.tag&&![...tagSelect.options].some(o=>o.value===f.tag))tagSelect.append(new Option(f.tag+' · no matching tasks',f.tag));tagSelect.value=f.tag;
 const filtered=(views[FF.taskView]||v5Tasks).filter(FF.taskMatches),list=FF.sortTasks(filtered,FF.taskView==='history'?'completed':FF.taskSort);FF.visibleTaskIds=list.slice(0,FF.taskView==='history'?FF.completedLimit:FF.taskLimit).filter(t=>!t.done).map(t=>t.id);
 $('pDeadlineWindow').closest('label').hidden=FF.taskView!=='upcoming';$('pTaskSort').disabled=FF.taskView==='history';$('pTaskSort').value=FF.taskView==='history'?'completed':FF.taskSort;
 host.replaceChildren();const activeFilters=[f.query.trim(),f.tag,f.from,f.to,FF.student.enabled&&FF.student.taskSubject,...[f.priority,f.state,f.readiness,f.actual].map(value=>value!=='all')].filter(Boolean).length;
 $('qTaskCount').textContent=list.length+' matching '+(list.length===1?'task':'tasks')+(activeFilters?' · '+activeFilters+' active '+(activeFilters===1?'filter':'filters'):'')+(FF.taskView==='upcoming'?(FF.student.enabled?' · due or scheduled dates in the next ':' · scheduled dates in the next ')+FF.deadlineDays+' days':'')+(FF.taskView==='history'?' · newest completions first':'');
 if(!list.length){const empty=v5Cell('div','ff-empty');empty.innerHTML=ffIcon('inbox');empty.append(v5Cell('strong','',FF.taskView==='history'?'Your completed work belongs here.':'A little room for what matters.'),v5Cell('span','',FF.taskView==='inbox'?'Capture an idea without choosing a date. Schedule it when you’re ready.':FF.taskView==='overdue'?'No overdue tasks match these filters. Keep your next plan realistic.':FF.taskView==='history'?'Complete a task to build your history, or clear the search filters.':FF.taskView==='upcoming'?'No upcoming tasks match. Choose another horizon or plan a future date.':'Try clearing the filters, add a task, or use a planning template.'),ffButton('Clear filters',()=>FF.clearTaskFilters()));if(FF.taskView!=='history')empty.append(ffButton('Add a task',()=>{FF.newTaskInbox=FF.taskView==='inbox';if(FF.taskView==='today')v5Selected=v5Today();openTaskEditor()}));host.append(empty)}
 const visible=list.slice(0,FF.taskView==='history'?FF.completedLimit:FF.taskLimit);FF.taskTools.render(visible);FF.relationships.render();for(const t of visible){const row=FF.renderTaskRow(t);FF.taskTools.decorate(row,t);host.append(row)}if(visible.length<list.length)host.append(ffButton(FF.taskView==='history'?'Show more completed tasks':'Show more tasks ('+visible.length+' of '+list.length+' shown)',()=>{if(FF.taskView==='history')FF.completedLimit+=50;else FF.taskLimit+=100;FF.renderTasks()}));
};


FF.toggleSubtask=(id,subId,done)=>FF.taskMutation(next=>{const t=next.find(t=>t.id===id),sub=t?.subtasks?.find(x=>x.id===subId);if(!sub)throw Error('This subtask no longer exists.');sub.done=done;if(done)sub.completedAt=new Date().toISOString();else{delete sub.completedAt;if(t.done){t.done=false;delete t.completedAt}}});
FF.readSubtaskEditor=()=>{for(const input of document.querySelectorAll('#sSubtaskEditor input[data-step-id]')){const sub=FF.editSubtasks.find(x=>x.id===input.dataset.stepId);if(sub)sub.title=input.value.trim()}};
FF.renderSubtaskEditor=()=>{const box=document.getElementById('sSubtaskEditor');if(!box)return;box.replaceChildren();for(const [i,sub]of (FF.editSubtasks||[]).entries()){const row=v5Cell('div','s-step-editor'),input=v5Cell('input');input.value=sub.title;input.maxLength=500;input.dataset.stepId=sub.id;input.setAttribute('aria-label','Subtask '+(i+1)+' title');input.oninput=()=>sub.title=input.value;const remove=ffButton('Remove',()=>{FF.readSubtaskEditor();FF.editSubtasks=FF.editSubtasks.filter(x=>x.id!==sub.id);FF.renderSubtaskEditor();document.querySelector('#sSubtaskEditor input')?.focus()});remove.setAttribute('aria-label','Remove subtask '+(i+1));row.append(input,remove);box.append(row)}};
FF.addSubtask=()=>{FF.readSubtaskEditor();if(FF.editSubtasks.length>=100){FF.toast('A task can contain up to 100 subtasks.');return}FF.editSubtasks.push({id:FF.id('step'),title:'',done:false});FF.renderSubtaskEditor();document.querySelector('#sSubtaskEditor .s-step-editor:last-child input')?.focus()};


