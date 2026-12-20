/* Coalesce data changes and render the active page once. Hidden views stay lazy. */
FF.page='dashboard';FF.revisions={tasks:0,habits:0,focus:0,prefs:0,calendar:0,student:0,studentClock:0};FF.renderStats={flushes:0,pages:{}};
(()=>{
 const cache=new Map();let queued=false,busy=false;
 const dependencies={dashboard:['calendar','tasks','habits','focus','prefs','student','studentClock'],habits:['habits','prefs'],tasks:['tasks','student','studentClock','prefs'],focus:['focus','prefs','student'],calendar:['tasks','habits','focus','calendar','student','studentClock','prefs'],progress:['tasks','habits','focus','prefs','student'],pomodoro:['focus','prefs','student'],settings:['prefs','student'],study:['student','tasks','focus','prefs','studentClock'],assistant:['tasks','habits','focus','prefs','student','studentClock']};
 const signature=page=>(dependencies[page]||[]).map(k=>FF.revisions[k]).join(':');
 FF.refresh=(changes=['tasks','habits','focus','prefs'])=>{for(const key of changes)FF.revisions[key]=(FF.revisions[key]||0)+1;if(!FF.ready||queued)return;queued=true;queueMicrotask(()=>{queued=false;FF.flushRender()})};
 FF.flushRender=(force=false)=>{
  if(!FF.ready||busy)return;busy=true;try{
   const active=document.activeElement,key=active?.dataset.ffFocusKey,aria=active?.getAttribute('aria-label'),task=active?.closest('[data-task-id]')?.dataset.taskId;
   const page=FF.page,sig=signature(page);FF.renderStats.flushes++;
   if(force||cache.get(page)!==sig){FF.renderStats.pages[page]=(FF.renderStats.pages[page]||0)+1;
    if(page==='dashboard'){renderHabits();updateStats();ffDesignRefresh();FF.renderBriefing();v502DashboardTasks();ffOverview();FF.renderUndoControls?.()}
    if(page==='habits'){renderHabits();renderProductPages();FF.renderAllHabits();FF.renderHabitDetail();ffHabits();renderV5Heatmap();FF.renderUndoControls?.()}
    if(page==='tasks')FF.renderTasks();
    if(page==='focus'){FF.renderFocus()}
    if(page==='calendar')FF.calendar?.render();
    if(page==='progress'){renderProductPages();FF.renderComparisons?.()}
    if(page==='pomodoro')FF.renderTimerContext();
    if(page==='assistant')FF.ai?.render();if(page==='settings')FF.renderSettings();if(page==='study')FF.student.render();
    cache.set(page,signature(page));
   }
   if((page==='settings'||page==='dashboard')&&FF.dataProtection.dirty)FF.dataProtection.render?.();FF.student.applyMode();FF.experience.render();ffBatch2Refresh();FF.engagement?.render();FF.renderTimerContext();FF.renderReminders?.();
   if(active&&!active.isConnected&&!FF.dialogs.open){const root=document.getElementById(page+'Page');let replacement=key?[...root.querySelectorAll('[data-ff-focus-key]')].find(n=>n.dataset.ffFocusKey===key&&!n.closest('[hidden]')&&n.getClientRects().length):null;if(!replacement&&task&&aria)replacement=[...root.querySelectorAll('[data-task-id]')].filter(n=>n.dataset.taskId===task).flatMap(n=>[...n.querySelectorAll('[aria-label]')]).find(n=>n.getAttribute('aria-label')===aria);if(replacement)replacement.focus({preventScroll:true});else{const fallback=root.querySelector('h1,h2');if(fallback){fallback.tabIndex=-1;fallback.focus({preventScroll:true})}}}
  }finally{busy=false}
 };
})();
FF.renderChecklist=()=>{
 const page=FF.page,host=document.getElementById(page==='habits'?'habitsPageList':'habitList');host.replaceChildren();
 let shown=0,total=0;for(const [i,h]of habits.entries()){if(!FF.isHabitDue(h,v5Today()))continue;total++;if(shown++>=FF.checklistLimit)continue;const row=v5Cell('div','habit');row.dataset.habitId=h.id;const check=v5Cell('button','check'+(h.done?' done':''),h.done?'✓':'');check.type='button';check.dataset.ffFocusKey='habit-check:'+h.id;check.setAttribute('aria-label','Complete '+h.name);check.setAttribute('aria-pressed',String(!!h.done));check.onclick=()=>toggleHabit(i);
  const info=v5Cell('div','habit-info'),name=v5Cell('div','habit-name',h.name),stats=v5Streak(h);let detail=h.category+' · '+v5Rate(h,30)+'% recent';if(FF.rule(h,v5Today()).schedule==='weekly'){const w=FF.habitWeek(h,v5Today());detail+=' · '+w.done+'/'+w.target+' this week'}info.append(name,v5Cell('div','habit-meta',detail),v5HabitControls(i));const streak=v5Cell('span','streak',stats.current+' '+stats.unit);row.append(check,info,streak);host.append(row)
 }
 if(total>FF.checklistLimit)host.append(ffButton('Show more scheduled habits',()=>{FF.checklistLimit+=50;FF.renderChecklist()}));
 if(!host.children.length){const e=v5Cell('div','ff-empty');e.innerHTML=ffIcon('habits');e.append(v5Cell('strong','',habits.length?'Your scheduled habits are complete or resting.':'Start with one small habit.'),ffButton('Add a habit',()=>openModal()));host.append(e)}
};
FF.productStats=()=>{
 const due=habits.filter(h=>FF.isHabitDue(h,v5Today())),done=due.filter(h=>h.history?.[v5Today()]).length,percent=due.length?Math.round(done/due.length*100):0;
 for(const [id,value]of [['habitsPageCount',done+' of '+due.length+' completed'],['progressPagePercent',percent+'%'],['progressPageHabits',done+' / '+due.length],['progressPageSessions',focusSessions]]){const n=document.getElementById(id);if(n)n.textContent=value}
 document.getElementById('progressPageBar').style.width=percent+'%';document.getElementById('progressPageMessage').textContent=due.length?'Scheduled habit check-ins completed today.':'No habits are due today. Weekly habits can be completed on any eligible day.';
};
FF.renderAgenda=()=>{document.getElementById('v5DayLabel').textContent=v5Parse(v5Selected).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});const box=document.getElementById('v5Agenda'),tasks=FF.tasksOn(v5Selected).filter(t=>FF.student.calendarVisible(t)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));box.replaceChildren();for(const t of tasks.slice(0,FF.agendaLimit))box.append(FF.renderTaskRow(t));if(tasks.length>FF.agendaLimit)box.append(ffButton('Show more tasks for this day',()=>{FF.agendaLimit+=100;FF.renderAgenda()}));if(!tasks.length)box.append(v5Cell('p','v5-empty','No tasks scheduled for this day. Add a dated task or reschedule one from Inbox.'));const focus=document.getElementById('v5DayFocus'),sessions=FF.focusOn(v5Selected);focus.replaceChildren(v5Cell('p','product-muted',sessions.length+' completed sessions · '+Math.round(sessions.reduce((n,s)=>n+s.minutes,0))+' focused minutes'))};
FF.habitGridKey=(event,button)=>{const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[event.key];if(!delta)return;event.preventDefault();const table=button.closest('table'),rows=[...table.rows];let row=rows.indexOf(button.closest('tr')),col=button.closest('td').cellIndex;while(true){row+=delta[0];col+=delta[1];if(row<1||row>=rows.length||col<1||col>=rows[row].cells.length-1)return;const next=rows[row].cells[col].querySelector('button:not(:disabled)');if(next){table.querySelectorAll('button[tabindex="0"]').forEach(n=>n.tabIndex=-1);next.tabIndex=0;next.focus();return}}};


