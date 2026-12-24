/* Read-only, on-demand planning. Local permission is transient and independent of provider consent. */
(() => {
 const local = FF.localAssistant = {};
 const byId = id => document.getElementById(id);
 const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3));
 const clock = value => String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
 const timed = topic => ['day','space','focus','study'].includes(topic);
 const topics = [
  ['day','Plan today'], ['priority','Priorities and overdue work'], ['goal','Break down a goal'],
  ['study','Plan a study block'], ['focus','Choose a focus session'], ['habit','Build a habit routine'],
  ['progress','Review progress'], ['space','Check conflicts and free time']
 ];
 local.allowed = () => !!byId('localUseRecords')?.checked && !FFStorage.blocked && FF.ai.generation===FFStorage.generation;
 function schedule(day, read, start, end) {
  const now = new Date();
  const from = Math.max(minutes(start), Math.ceil((now.getHours()*60+now.getMinutes())/5)*5);
  const until = minutes(end);
  const blocks = [];
  if (read) {
   for (const date of [FF.shift(day,-1),day]) {
    for (const task of FF.tasksOn(date)) {
     if (!task.time) continue;
     const begin = minutes(task.time) - (date===day ? 0 : 1440);
     blocks.push({start:begin,end:begin+(task.duration||30),title:task.title});
    }
   }
   for (const event of FF.events.on(day)) {
    if (event.time) blocks.push({start:minutes(event.time),end:minutes(event.time)+event.duration,title:event.title});
   }
  }
  const slots=[], conflicts=[];
  let cursor=from, latest=null;
  for (const block of blocks.filter(b=>b.end>from && b.start<until).sort((a,b)=>a.start-b.start || b.end-a.end)) {
   if (latest && block.start<latest.end && conflicts.length<4) conflicts.push(latest.title+' / '+block.title);
   if (!latest || latest.end<block.end) latest=block;
   if (cursor<block.start) slots.push([cursor,block.start]);
   cursor=Math.max(cursor,block.end);
  }
  if(cursor<until) slots.push([cursor,until]);
  return {slots,conflicts};
 }
 local.advice = ({topic, goal, start, end, read}) => {
  const day=v5Today();
  goal=(goal||'').trim();
  if (timed(topic)) {
   if (!start || !end || !FF.valid.time(start) || !FF.valid.time(end) || start>=end) throw Error('Choose a same-day window with an end after its start.');
   if (FF.student.clockWindowChanged(day,start,end)) throw Error('Choose a window on one side of the clock change.');
  }
  const result=[];
  if(topic==='goal'){
   if(!goal.trim()) throw Error('Enter a goal above, such as “Prepare my biology presentation”.');
   return ['Define a finish line for “'+goal.trim()+'”. Write one sentence that describes what you can hand in or show.',
    'Spend five minutes listing the materials and decisions you need. Choose the first item you can act on without waiting.',
    'Make a small first version in one focus block. End by checking it against your finish line and recording the next action.'];
  }
  if(topic==='habit'){
   const due=read?habits.filter(h=>FF.isHabitDue(h,day)):[];
   if(read) result.push(due.length+' habits are scheduled today.'+(due.length?' Try one check-in for '+due[0].name+'.':''));
   result.push('After an activity you already do, try two minutes of '+(goal.trim()||'one habit you choose')+'.',
    'Choose a weekly goal if your days vary. Review the frequency after a week of check-ins.');
   return result;
  }
  if(topic==='progress'){
   if(!read)return ['Allow local records to see your totals. You can also review them directly in Progress.'];
   const today=FF.tasksOn(day),from=FF.shift(day,-6);
   let done=0,due=0;for(const habit of habits){const p=FF.habitProgress(habit,from,day);done+=p.done;due+=p.due}
   const focus=FF.days(from,day).reduce((sum,date)=>sum+(FF.index().focusMinutes.get(date)||0),0);
   return [today.filter(t=>t.done).length+' of '+today.length+' tasks scheduled for today are marked complete.',
    'Last seven days: '+done+' completed habit opportunities out of '+due+' assessed, and '+Math.round(focus)+' recorded focus minutes.'];
  }
  const tasks = read ? v5Tasks.filter(t=>!t.done && (!t.date || t.date<=day)).slice() : [];
  const priorities=read?FF.priorityIds(day):[];
  const priority=t=>{const i=priorities.indexOf(t.id);return i<0?10+({high:0,normal:1,low:2}[t.priority]??1):i};
  tasks.sort((a,b)=>priority(a)-priority(b)||(a.dueDate||a.date||'9999').localeCompare(b.dueDate||b.date||'9999')||a.title.localeCompare(b.title));
  const ready=tasks.filter(t=>!FF.isBlocked(t));
  if(topic==='priority'){
   if(!read)return ['Enable local records to rank your open tasks. The order uses Top 3, priority, then the earliest deadline or scheduled date.'];
   const overdue=v5Tasks.filter(t=>!t.done && ((t.dueDate&&t.dueDate<day)||(t.date&&t.date<day)));
   const blocked=tasks.find(t=>FF.isBlocked(t));
   const blocker=blocked && v5Tasks.find(t=>t.id===blocked.dependsOn);
   return ['Ready tasks, in Top 3 and priority order: '+(ready.slice(0,4).map(t=>t.title).join(' · ')||'none')+'.',
    overdue.length+' past-due or previously scheduled tasks'+(overdue.length?': '+overdue.slice(0,4).map(t=>t.title).join(' · '):'')+'.',
    ...(blocker?['Finish “'+blocker.title+'” to unblock “'+blocked.title+'”.']:[]),
    'Open Tasks to reschedule a missed date or review blocked prerequisites.'];
  }
  const {slots,conflicts}=schedule(day,read,start,end);
  const free=slots.reduce((n,[a,b])=>n+b-a,0);
  if(!read)result.push('Using only the time window you entered. Saved commitments have not been checked.');
  if(topic==='space'){
   result.push((read?'Available':'Entered')+' time remaining: '+free+' min.',
    ...slots.slice(0,5).map(([a,b])=>clock(a)+'–'+clock(b)+' · '+(b-a)+' min'));
   if(read)result.push(conflicts.length?'Overlapping commitments include '+conflicts.join('; ')+'.':'No timed overlaps in this window.');
   return result;
  }
  if(topic==='day' && read && !goal){
   const plan=FF.scheduleSuggestions({day,start,end,buffer:5,includeOverdue:true});
   for(const b of plan.planned.slice(0,6))result.push(clock(b.start)+'–'+clock(b.end)+' · '+b.title);
   if(plan.planned.length>6)result.push((plan.planned.length-6)+' further blocks are available in the Tasks planner.');
   if(plan.unplaced.length)result.push(plan.unplaced.length+' tasks need another window or a prerequisite. Consider moving '+plan.unplaced[0].title+' instead of shortening every break.');
   if(!plan.planned.length)result.push('No unscheduled task fits this window. Review existing blocks or capture one small next step.');
   return result;
  }
  const preferred=read?Math.round(FF.timer.state.modes.study.duration/60):25;
  if(!slots.length && !free)return [...result,'No free time remains here. Try a later window or check your commitments in Planner.'];
  const slot=slots.find(([a,b])=>b-a>=Math.min(preferred,25))||slots.find(([a,b])=>b-a>=5);
  if(!slot)return [...result,'No five-minute block remains in this window. Choose a later window or leave the work for tomorrow.'];
  const duration=Math.min(preferred,slot[1]-slot[0]);
  const studyTasks=read && topic==='study' ? ready.filter(t=>t.subjectId && !t.time) : [];
  const subject=read && topic==='study' ? FF.student.subjects.find(s=>!s.archived)?.name : '';
  const label=goal.trim()|| (topic==='study'?studyTasks[0]?.title||subject||'one revision topic':ready.find(t=>!t.time)?.title||'one small next step');
  result.push(clock(slot[0])+'–'+clock(slot[0]+duration)+' · '+label+' ('+duration+' min).');
  if(topic==='study'){
   if(duration<5)result.push('Write one question about '+label+' and answer it from memory.');
   else {
    const recall=Math.floor(duration*0.4), check=Math.floor(duration*0.4);
    result.push(clock(slot[0])+' · Recall ('+recall+' min). List what you remember without notes.',
     clock(slot[0]+recall)+' · Check ('+check+' min). Compare with your notes and correct one gap.',
     clock(slot[0]+recall+check)+' · Practise ('+(duration-recall-check)+' min). Write and answer a question about the gap.');
   }
  }
  else if(topic==='day' && goal)result.push('This block is reserved in the suggestion only. Add it in Planner to save it. Clear the goal to plan from your available tasks.');
  else result.push('Use Pomodoro for this block. Leave a short break before the next commitment.');
  return result;
 };
 local.setup = host => {
  const section=v5Cell('section','product-card local-assistant');
  section.innerHTML='<h2>Local assistant</h2><p>Rule-based planning on this device. No live AI, account or API key required.</p><label>Help me with<select id="localTopic"></select></label><label>Goal or topic (optional)<input id="localGoal" maxlength="240" placeholder="Prepare a biology presentation"></label><div class="q-form-row"><label>Available from<input type="time" id="localFrom"></label><label>Until<input type="time" id="localUntil"></label></div><label class="q-check-label"><input type="checkbox" id="localUseRecords">Use my tasks, calendar, habits, focus and subjects on this device for this tab</label><button type="button" class="add-btn" id="localGenerate">Get local guidance</button><p id="localStatus" role="status"></p><ol id="localOutput"></ol>';
  host.before(section);
  for(const [value,label] of topics) byId('localTopic').append(new Option(label,value));
  const now=new Date(),start=Math.min(now.getHours()*60+now.getMinutes(),1438);
  byId('localFrom').value=clock(start);byId('localUntil').value=clock(Math.min(1439,start+120));
  local.clear=()=>{byId('localOutput').replaceChildren();byId('localStatus').textContent=''};
  byId('localUseRecords').onchange=()=>{local.clear();FF.ai.renderFacts()};
  const topic=byId('localTopic'),goal=byId('localGoal'),status=byId('localStatus');
  const updateFields=()=>{
   const kind=topic.value;
   section.querySelector('.q-form-row').hidden=!timed(kind);
   goal.placeholder=kind==='study'?'Cell division':kind==='habit'?'Read two pages':'Prepare a biology presentation';
   goal.parentElement.firstChild.textContent=kind==='goal'?'Goal (required)':kind==='habit'?'Habit (optional)':'Goal or topic (optional)';
   goal.required=kind==='goal';
   goal.parentElement.hidden=['priority','progress','space'].includes(kind);
  };
  topic.addEventListener('change',updateFields);
  updateFields();
  goal.addEventListener('keydown',e=>{
   if(e.key==='Enter' && !e.isComposing){e.preventDefault();byId('localGenerate').click()}
  });
  section.addEventListener('input',local.clear);
  byId('localGenerate').onclick=()=>{
   local.clear();
   status.dataset.state='ready';
   try {
    if(byId('localUseRecords').checked && (!local.allowed()||!FFStorage.checkGeneration()))throw Error('Workspace changed or storage needs attention. Reopen the assistant before including records.');
    const advice=local.advice({topic:byId('localTopic').value,goal:byId('localGoal').value,start:byId('localFrom').value,end:byId('localUntil').value,read:local.allowed()});
    byId('localOutput').replaceChildren(...advice.map(text=>v5Cell('li','',text)));
    byId('localStatus').textContent='Local suggestion ready. Your records have not been changed.';
   }catch(error){
    status.dataset.state='error';
    status.textContent=error.message;
    if(goal.required&&!goal.value.trim())goal.focus();
    else if(timed(topic.value))byId('localFrom').focus();
   }
  };
 };
})();
