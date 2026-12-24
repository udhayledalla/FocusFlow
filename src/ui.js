/* Product views share the original navigation, forms and design tokens. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),el=(tag,cls,text)=>v5Cell(tag,cls,text);
 let toastTimeout=null;
 FF.toast=(message,action,label='Open')=>{clearTimeout(toastTimeout);const box=$('qToast');box.querySelector('span').textContent=message;const b=$('qToastAction');b.hidden=!action;b.textContent=label;b.onclick=()=>{box.hidden=true;action?.()};box.hidden=false;toastTimeout=setTimeout(()=>{if(!box.contains(document.activeElement))box.hidden=true},action?20000:8000)};
 FF.error=message=>FF.toast(message,()=>showPage('settings'),'Data settings');
 $('qToastClose').onclick=()=>$('qToast').hidden=true;
 FF.dialog=id=>{if(id==='qQuickModal')FF.sortQuickActions();return FF.dialogs.openDialog(id,id==='qConfirmModal'?'.cancel':id==='qCommandModal'?'#qCommandInput':null)};
 FF.closeDialog=id=>{FF.dialogs.close(id);if(id==='qConfirmModal')document.getElementById('qConfirmAccept').onclick=null};
 FF.confirm=(title,message,fn)=>{$('qConfirmTitle').textContent=title;$('qConfirmText').textContent=message;$('qConfirmAccept').textContent=/^Delete/.test(title)?'Delete':/^Skip/.test(title)?'Skip occurrence':/^Restart/.test(title)?'Restart guide':/^Add a small example/.test(title)?'Add examples':'Confirm';$('qConfirmAccept').onclick=()=>{FF.closeDialog('qConfirmModal');fn()};FF.dialog('qConfirmModal');document.querySelector('#qConfirmModal .cancel')?.focus()};
 // The existing header search becomes the global command entry point.
 ffSearch.readOnly=true;ffSearch.placeholder='Search or run a command';ffSearch.setAttribute('aria-label','Open global search and commands');ffSearch.setAttribute('role','button');ffSearch.setAttribute('aria-haspopup','dialog');ffSearch.onclick=()=>FF.openCommand();ffSearch.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();FF.openCommand()}};
 const quick=el('button','add-btn q-global-add');quick.id='qGlobalAdd';quick.type='button';quick.innerHTML=ffIcon('plus')+'<span>Quick add</span>';quick.onclick=()=>FF.dialog('qQuickModal');$('ffB2Header').append(quick);
 const navTask=document.querySelector('.nav button[data-page="tasks"]');navTask?.setAttribute('aria-label','Tasks, Inbox and overdue');
 for(const b of document.querySelectorAll('[data-quick]'))b.onclick=()=>{const action=b.dataset.quick;FF.closeDialog('qQuickModal');FF.runQuickAction(action)};
 FF.openCommand=()=>{if(FF.dialogs.open||!$('ff3ImmersiveTimer').hidden)return;FF.dialog('qCommandModal');$('qCommandInput').value='';FF.experience.searchLimit=50;FF.renderCommands();$('qCommandInput').focus()};
 FF.renderCommands=()=>{
  const q=$('qCommandInput').value.trim(),box=$('qCommandResults'),results=FF.experience.findCommands(q);box.replaceChildren();
  $('qCommandCount').textContent=results.length?(results.length>FF.experience.searchLimit?'Showing '+Math.min(FF.experience.searchLimit,results.length)+' of '+results.length+' results':results.length+' results'):'No matches. Try a title, subject, note, session goal, or “Inbox”.';
  for(const r of results.slice(0,FF.experience.searchLimit)){const b=ffButton(r.label,()=>{FF.closeDialog('qCommandModal');r.fn()});box.append(b)}$('xMoreSearch').hidden=results.length<=FF.experience.searchLimit;
 };
 $('qCommandInput').addEventListener('input',()=>{FF.experience.searchLimit=50;FF.renderCommands()});
 $('qCommandModal').addEventListener('keydown',FF.experience.navigateCommand);
 document.addEventListener('keydown',FF.experience.shortcut);
 const briefing=el('div','q-briefing');briefing.id='qBriefing';document.querySelector('.ff-hero-copy').append(briefing);
 if(!$('v502TodayTasks')){const tasks=el('section','card');tasks.id='v502TodayTasks';$('dashboardPage').append(tasks)}const recent=el('section','card');recent.id='qRecentTasks';$('v502TodayTasks').after(recent);
 FF.dailyScore=()=>{const today=v5Today(),tasks=v5Tasks.filter(t=>t.date===today),due=habits.filter(h=>FF.isHabitDue(h,today)),minutes=v5FocusLog.filter(s=>s.date===today).reduce((n,s)=>n+s.minutes,0);let points=30*Math.min(1,minutes/FF.preferences.focusGoal),weights=30;if(tasks.length){points+=40*tasks.filter(t=>t.done).length/tasks.length;weights+=40}if(due.length){points+=30*due.filter(h=>h.history[today]).length/due.length;weights+=30}return {score:Math.round(points/weights*100),tasks,due,minutes,goal:FF.preferences.focusGoal}};
 FF.renderBriefing=()=>{
  const {score,tasks,due,minutes,goal}=FF.dailyScore();
  const h=new Date().getHours();document.querySelector('main > .header h1').textContent=(h<12?'Good morning':h<17?'Good afternoon':'Good evening')+(FF.preferences.name?', '+FF.preferences.name:'.');
  $('ffDailyPercent').textContent=score+'%';$('ffDailyItems').textContent='Daily completion score';const ring=$('ffDailyRing');ring.style.setProperty('--daily-fill',score+'%');ring.setAttribute('aria-label','Daily completion score');ring.setAttribute('aria-valuenow',score);ring.setAttribute('aria-valuetext',score+' percent. Tasks, habits, and completed focus time.');ring.querySelector('span').textContent='Daily score';document.querySelector('.ff-meter-title').textContent='Meaningful progress';
  const box=$('qBriefing'),summary=el('dl','q-briefing-summary ff-daily-metrics');
  const today=v5Today();
  for(const [label,value] of [
   ['Tasks complete',tasks.length?tasks.filter(t=>t.done).length+' / '+tasks.length:'No plan'],
   ['Habit check-ins',due.length?due.filter(h=>h.history?.[today]).length+' / '+due.length:'None due'],
   ['Focus minutes',Math.round(minutes)+' / '+goal],
  ]){
   const item=el('div','ff-daily-metric');item.append(el('dt','',label),el('dd','',value));summary.append(item);
  }
  box.replaceChildren();
  if(FF.preferences.dailyIntent)box.append(el('p','q-briefing-intent',FF.preferences.dailyIntent));
  FF.renderPriorities(box);box.append(summary);FF.student.renderDashboard();FF.renderDailyExperience({score,tasks,due,minutes,goal});
  const info=el('details','q-score-info');info.append(el('summary','','How the score works'),el('p','product-muted','Tasks contribute 40%, scheduled habits 30%, and your completed focus goal 30%. If no tasks or habits are planned, their weight is redistributed. Skips, opening pages, and distractions do not earn points.'));box.append(info);
  $('qRecentTasks').replaceChildren(el('h2','','Recently completed'));const recent=v5Tasks.filter(t=>t.done).sort((a,b)=>(b.completedAt||b.date||'').localeCompare(a.completedAt||a.date||'')).slice(0,5);if(!recent.length)$('qRecentTasks').append(el('p','product-muted','Completed tasks will appear here. You can undo a completion at any time.'));for(const t of recent)$('qRecentTasks').append(FF.renderTaskRow(t,{recent:true}));
  const overdue=v5Tasks.filter(t=>t.date&&t.date<v5Today()&&!t.done);const old=box.querySelector('.q-overdue');if(old)old.remove();if(overdue.length){const b=ffButton(overdue.length+' overdue · Review and reschedule',()=>{FF.taskView='overdue';showPage('tasks')});b.classList.add('q-overdue');box.append(b)}
  // Keep the existing weekly goal configurable without creating a second goal widget.
  const base=v5Parse(v5Today());base.setDate(base.getDate()-(base.getDay()+6)%7);const end=new Date(base);end.setDate(end.getDate()+6);const days=new Set(v5FocusLog.filter(s=>s.date>=v5Date(base)&&s.date<=v5Date(end)).map(s=>s.date)).size,weekGoal=FF.preferences.weekGoal;ffGoal.querySelector('.ff-goal-value').textContent=Math.min(days,weekGoal)+' / '+weekGoal;ffGoal.querySelector('p').textContent='Complete '+weekGoal+' focused days this week.';ffGoal.querySelector('.progress-bar').style.width=Math.min(100,days/weekGoal*100)+'%';ffGoal.querySelector('[role=progressbar]').setAttribute('aria-valuemax',weekGoal);ffGoal.querySelector('[role=progressbar]').setAttribute('aria-valuenow',Math.min(days,weekGoal));
 };
 const all=el('section','product-card');all.innerHTML='<div class="card-header"><h2>All habits</h2><span class="product-muted">Including rest days</span></div><div id="qAllHabits"></div>';$('habitsPage').querySelector('.product-page-head').after(all);const detail=el('section','product-card q-habit-detail');detail.id='qHabitDetail';detail.hidden=true;all.before(detail);
 const context=el('section','q-session-context');context.id='qSessionContext';context.innerHTML='<label for="qFocusNotes">Session intention & notes</label><textarea id="qFocusNotes" maxlength="4000" rows="3" placeholder="One outcome for this session…"></textarea><span id="qFocusNoteStatus" class="q-save-status" role="status">Notes save after a short pause in typing.</span><label for="qDistractionText">Notice a distraction (optional)</label><div class="q-distraction-row"><input id="qDistractionText" maxlength="500" placeholder="What pulled your attention?"><button type="button" class="v5-small-btn" id="qRecordDistraction">Record</button></div><span id="qDistractionCount" class="q-save-status">0 distractions recorded</span>';
 document.querySelector('.pomodoro-controls').after(context);let noteTimeout=null,noteDirty=false;
 FF.flushNotes=()=>{clearTimeout(noteTimeout);if(noteDirty&&FF.timer){noteDirty=false;FF.timer.setContext({notes:$('qFocusNotes').value,goal:$('pSessionGoal').value});$('qFocusNoteStatus').textContent=FFStorage.problem?'Check the storage warning; export a backup.':'Saved on this device.'}};
 const contextChanged=()=>{noteDirty=true;$('qFocusNoteStatus').textContent='Saving…';clearTimeout(noteTimeout);noteTimeout=setTimeout(FF.flushNotes,600)};$('qFocusNotes').addEventListener('input',contextChanged);FF.contextChanged=contextChanged;$('qFocusNotes').addEventListener('blur',FF.flushNotes);
 $('qRecordDistraction').onclick=()=>{if(FF.timer.distraction($('qDistractionText').value))$('qDistractionText').value=''};
 const completion=el('div','q-completion-actions');completion.id='qCompletionActions';completion.hidden=true;completion.append(ffButton('Review session',()=>FF.openReview(FF.timer.state.modes.study.id)),ffButton('Short break',()=>FF.beginBreak('short')),ffButton('Long break',()=>FF.beginBreak('long')));context.before(completion);
 FF.renderTimerContext=()=>{if(!FF.timer)return;FF.renderSessionOutcome();FF.student.syncTimer();$('qFocusNotes').disabled=FF.timer.remote;$('qRecordDistraction').disabled=FF.timer.remote};
 const summary=el('section','product-card');summary.id='qFocusSummary';summary.innerHTML='<h2>Today’s focus</h2><div id="qFocusMetrics" class="q-metrics"></div><div id="qFocusHistory"></div>';$('focusPage').append(summary);const launch=document.querySelector('.focus-launch-card');launch.querySelector('p').textContent='Continue your saved timer, record distractions, and reflect on completed sessions. Your history stays on this device.';
 FF.historyLimit=30;
 FF.renderFocus=()=>{
  const sessions=v5FocusLog.filter(s=>s.date===v5Today()),mins=sessions.reduce((n,s)=>n+s.minutes,0);$('qFocusMetrics').replaceChildren(ffMetric('Completed time',Math.round(mins)+'m','Goal '+FF.preferences.focusGoal+'m'),ffMetric('Sessions',sessions.length,'Completed today'),ffMetric('Distractions',sessions.reduce((n,s)=>n+(s.distractions?.length||0),0),'Recorded in completed sessions'));
  const box=$('qFocusHistory');box.replaceChildren(el('h3','','Session history'));FF.renderFocusCalendar();if(!v5FocusLog.length){box.append(el('p','product-muted','Your first completed session will appear here with its notes and review. Start a focus block in Pomodoro to begin.'));return}
  const month=v5Date(FF.focusMonth).slice(0,7),query=FF.focusFilters.query.toLowerCase();const filtered=v5FocusLog.filter(s=>(FF.focusDay==='month'?s.date.startsWith(month):!FF.focusDay||s.date===FF.focusDay)&&(FF.focusFilters.review==='all'||FF.focusFilters.review==='reviewed'&&s.review||FF.focusFilters.review==='pending'&&!s.review)&&(!query||[s.goal,s.notes,s.review?.completed,s.review?.improve,...(s.distractions||[]).map(x=>x.text)].join(' ').toLowerCase().includes(query)));$('sFocusFilterLabel').textContent=(FF.focusDay==='month'?month:FF.focusDay||'All dates')+' · '+filtered.length+' matching sessions · '+Math.round(filtered.reduce((sum,s)=>sum+s.minutes,0))+' min';const sorted=filtered.slice().sort((a,b)=>(b.at||b.date).localeCompare(a.at||a.date));for(const s of sorted.slice(0,FF.historyLimit)){const row=el('article','q-session-history');const head=el('div','q-actions');row.classList.toggle('reviewed',!!s.review);head.append(el('strong','',s.date+' · '+Math.round(s.minutes)+'m'),ffButton(s.review?'View / edit review':'Review session',()=>FF.openReview(s.id)));row.append(head);if(FF.student.enabled&&s.subjectId)row.append(FF.student.subjectChip(s.subjectId));if(s.goal)row.append(el('p','p-session-goal','Goal · '+s.goal));if(s.notes)row.append(el('p','q-notes-copy',s.notes));row.append(el('small','',(s.distractions?.length||0)+' distractions'+(s.review?' · Focus '+s.review.rating+' / 5':' · Not reviewed')));if(s.review?.completed)row.append(el('p','q-notes-copy',s.review.completed));box.append(row)}if(sorted.length>FF.historyLimit)box.append(ffButton('Show older sessions',()=>{FF.historyLimit+=30;FF.renderFocus()}));
 };
 FF.openReview=id=>{FF.drafts?.beforeOpen('review');const s=v5FocusLog.find(x=>x.id===id);if(!s){FF.toast('This session is no longer available.');return}FF.reviewId=id;FF.reviewBaseline=FF.clone(s.review||null);$('qReviewSummary').textContent=s.date+' · '+Math.round(s.minutes)+' minutes · '+(s.distractions?.length||0)+' distractions';$('qReviewCompleted').value=s.review?.completed||'';$('qReviewRating').value=s.review?.rating||3;$('qReviewImprove').value=s.review?.improve||'';$('qReviewError').textContent='';FF.drafts.begin('review',id,FF.reviewBaseline);FF.dialog('qReviewModal')};
 $('qReviewForm').addEventListener('submit',e=>{e.preventDefault();$('qReviewError').textContent='';const ok=FF.attempt(()=>{const next=FF.json('focusflowV5FocusLog',v5FocusLog).map(s=>({...s})),s=next.find(s=>s.id===FF.reviewId);if(!s)throw Error('This session no longer exists.');FF.assertUnchanged(s.review||null,FF.reviewBaseline);s.review={completed:$('qReviewCompleted').value.trim(),rating:Number($('qReviewRating').value),improve:$('qReviewImprove').value.trim(),at:new Date().toISOString()};s.reviewPending=false;FFStorage.commit({focusflowV5FocusLog:JSON.stringify(next)});v5FocusLog=next;FF.drafts.saved('review');FF.closeDialog('qReviewModal');FF.refresh(['focus']);FF.toast('Session review saved.');return true});if(!ok)$('qReviewError').textContent='Review was not saved. Your draft is kept. Copy it, then reopen to review newer changes or resolve the storage warning.';});
 FF.savePreferences=fields=>FF.attempt(()=>{const next={...FF.preferences,...FF.json('focusflowPreferences',{}),...fields};FF.validEntry('focusflowPreferences',JSON.stringify(next));FFStorage.commit({focusflowPreferences:JSON.stringify(next)});FF.preferences=next;document.documentElement.classList.toggle('q-reduced-motion',!!next.reducedMotion);FF.refresh(['prefs']);return true});
 $('qPreferencesForm').addEventListener('submit',e=>{e.preventDefault();const theme=$('qTheme').value;if(FF.savePreferences({name:$('qName').value.trim(),focusGoal:Number($('qFocusGoal').value),weekGoal:Number($('qWeekGoal').value),reducedMotion:$('qReducedMotion').checked,dailyIntent:$('xDailyIntent').value.trim(),shortcuts:$('xShortcuts').checked})){applyGlobalTheme(theme);FFStorage.setItem('focusflowGlobalTheme',theme);$('qPreferencesStatus').textContent='Preferences saved.'}});
 $('qTimerSettings').addEventListener('submit',e=>{e.preventDefault();const values={study:Number($('qStudyDuration').value),short:Number($('qShortDuration').value),long:Number($('qLongDuration').value)};for(const [mode,max]of [['study',180],['short',60],['long',90]])if(!Number.isInteger(values[mode])||values[mode]<1||values[mode]>max){$('qTimerSettingsStatus').textContent='Enter valid whole-minute durations.';return}FF.confirm('Apply timer durations?','This pauses and resets all three countdowns, including unfinished notes and goals. Completed session history is kept.',()=>{$('qTimerSettingsStatus').textContent=FF.timer.configure(values)?'Timer durations applied. All modes are paused.':'Could not save timer settings. Check the storage warning.'})});
 FF.notificationStatus=()=>{const supported='Notification'in window;const permission=supported?Notification.permission:'unsupported';$('qNotificationStatus').textContent=permission==='granted'?'Browser permission granted. Reminders work while FocusFlow is open.':permission==='denied'?'Notifications are blocked by this browser. Change site permissions manually, or use in-app reminders.':permission==='unsupported'?'This browser or file context does not support browser notifications. In-app reminders remain available.':'Browser notifications are off until you explicitly allow permission.';$('qNotificationPermission').disabled=permission==='denied'||permission==='unsupported'||permission==='granted';$('qDesktopNotifications').disabled=permission!=='granted';return permission};
 $('qNotificationPermission').onclick=async()=>{try{if(!('Notification'in window))return;const p=await Notification.requestPermission();if(p==='granted'){FF.savePreferences({notifications:true});$('qDesktopNotifications').checked=true}}catch{FF.toast('Could not request notifications in this browser context. In-app reminders still work.')}finally{FF.notificationStatus()}};
 $('qReminders').onchange=()=>{if(!FF.savePreferences({reminders:$('qReminders').checked}))$('qReminders').checked=FF.preferences.reminders;FF.checkReminders()};$('qDesktopNotifications').onchange=()=>{if(!FF.savePreferences({notifications:$('qDesktopNotifications').checked}))$('qDesktopNotifications').checked=FF.preferences.notifications};
 FF.renderSettings=()=>{for(const [id,value]of [['qName',FF.preferences.name],['qFocusGoal',FF.preferences.focusGoal],['qWeekGoal',FF.preferences.weekGoal],['qTheme',document.documentElement.classList.contains('global-dark')?'dark':'light'],['qStudyDuration',Math.round((Number(FFStorage.getItem('pomStudyDuration'))||1500)/60)],['qShortDuration',Math.round((Number(FFStorage.getItem('pomShortDuration'))||300)/60)],['qLongDuration',Math.round((Number(FFStorage.getItem('pomLongDuration'))||1800)/60)]])$(id).value=value;$('qReducedMotion').checked=FF.preferences.reducedMotion;$('qReminders').checked=FF.preferences.reminders;$('qDesktopNotifications').checked=FF.preferences.notifications;if(document.activeElement!==$('xDailyIntent'))$('xDailyIntent').value=FF.preferences.dailyIntent||'';FF.notificationStatus();FF.student.syncSetting()};
 for(const b of document.querySelectorAll('[data-task-view]'))b.onclick=()=>FF.selectTaskView(b.dataset.taskView);
 for(const [id,field]of [['qTaskQuery','query'],['qFilterPriority','priority'],['qFilterTag','tag'],['qFilterState','state']])$(id).addEventListener(id==='qTaskQuery'?'input':'change',()=>{FF.taskFilters[field]=$(id).value;FF.renderTasks()});
 $('qClearFilters').onclick=()=>FF.clearTaskFilters();
 $('qTemplate').replaceChildren(...FF.taskTemplates.map((t,i)=>new Option(t.name,String(i))));$('qTemplate').addEventListener('change',FF.applyTemplate);
 $('v5TaskForm').addEventListener('submit',FF.saveTask);
 FF.download=(payload,name)=>{const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 FF.exportBackup=(recovery=false)=>FF.dataProtection.export(recovery);
 FF.reload=()=>location.reload();
 FF.restoreBackup=(data,options)=>FF.dataProtection.restore(data,options);
 $('ffExport').onclick=()=>FF.attempt(()=>FF.exportBackup());$('qRecoveryExport').onclick=()=>FF.attempt(()=>FF.exportBackup(true));$('ffImport').onclick=()=>$('ffBackupFile').click();
 $('ffBackupFile').addEventListener('change',()=>{const file=$('ffBackupFile').files?.[0];if(file)FF.dataProtection.importFile(file)});
 $('qBackupHome').append($('ffBackupPanel'));const dataLink=el('section','product-card');dataLink.append(el('h2','','Your data'),el('p','product-muted','Export or restore habits, tasks, session history, notes and preferences from Settings.'),ffButton('Open data settings',()=>showPage('settings')));$('progressPage').append(dataLink);
 FF.renderExtras=()=>FF.flushRender();FF.renderPage=page=>{FF.page=page;FF.flushRender(true)};

 const staticControls={theme:()=>toggleGlobalTheme(),start:()=>startTimer(),reset:()=>resetTimer(),loadMusic:()=>loadBreakMusicEmbed(),stopMusic:()=>stopBreakMusic(),applyTimer:()=>applyCustomPomodoro(),toggleTimer:()=>togglePomodoro(),toggleSound:()=>toggleFocusSound(),resetPom:()=>resetPomodoro(),today:()=>goToday(),closeTask:()=>closeTaskEditor(),closeHabit:()=>closeModal()};
 Object.assign(staticControls,{
  openHabit:()=>openModal(),openTask:()=>openTaskEditor(),previousMonth:()=>changeMonth(-1),nextMonth:()=>changeMonth(1),
  customTimer:button=>togglePomodoroCustom(button),addHabit:()=>addHabit(),
  addVisibleTask:()=>{FF.newTaskInbox=FF.taskView==='inbox';if(FF.taskView==='today')v5Selected=v5Today();openTaskEditor()}
 });
 // A fixed action table also serves controls rendered after startup.
 document.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-ff-control],[data-ff-route],[data-ff-close],[data-ff-mode],[data-ff-sound],[data-ff-provider],[data-ff-preset],[data-ff-timer-card]');
  if(!button||event.defaultPrevented||button.disabled||button.closest('[inert]'))return;
  const d=button.dataset;
  if(d.ffControl){if(!button.onclick&&Object.hasOwn(staticControls,d.ffControl))staticControls[d.ffControl](button)}
  else if(d.ffRoute){if(!button.onclick)showPage(d.ffRoute)}
  else if(d.ffClose)FF.closeDialog(d.ffClose);
  else if(d.ffMode)setPomodoroMode(d.ffMode);
  else if(d.ffSound)setFocusSound(d.ffSound,button);
  else if(d.ffProvider)selectBreakProvider(d.ffProvider);
  else if(d.ffPreset)setPomodoroPreset(Number(d.ffPreset),button);
  else if(!event.target.closest('button'))showPage('pomodoro');
 });
 document.querySelector('[data-ff-volume]').addEventListener('input',event=>setFocusSoundVolume(event.target.value));
 const timerCard=document.querySelector('[data-ff-timer-card]');
 timerCard.addEventListener('keydown',event=>{
  if(event.target===timerCard&&(event.key==='Enter'||event.key===' ')){event.preventDefault();showPage('pomodoro')}
 });
 FF.setup505();FF.setup506();FF.setup51();FF.experience.setup();FF.dataProtection.setup();FF.drafts.setup();FF.ai.setup();FF.engagement.setup();FF.readiness.setup();FF.saas.setup();FF.beta.setup();FF.taskTools.setup();FF.relationships.setup();FF.events.setup();
 const settingsNav=document.querySelector('.p-settings-nav');
 for(const [id,name] of [['p14Workspace','Working hours'],['stSettings','Student tools']]){
  const link=el('a','',name);link.href='#'+id;
  link.onclick=event=>{event.preventDefault();FF.readiness.settings(id)};
  settingsNav.insertBefore(link,settingsNav.lastElementChild);
 }
 $('qTaskRepeat').onchange=FF.syncRepeatInterval;
 for(const id of ['v5TaskDate','qTaskEnd','repeatInterval'])$(id).addEventListener('input',FF.renderRepeatHint);
 document.documentElement.classList.toggle('q-reduced-motion',!!FF.preferences.reducedMotion);
 // Give legacy session records IDs in memory; preserve every existing entry and unknown field.
 let changed=false;v5FocusLog=v5FocusLog.map((s,i)=>{if(s.id)return s;changed=true;return {...s,id:'legacy-session-'+(s.at||s.date)+'-'+i}});if(changed&&!FFStorage.blocked)FF.attempt(()=>FFStorage.commit({focusflowV5FocusLog:JSON.stringify(v5FocusLog)}));
 FF.ensureOccurrences();FF.ready=true;FF.bootTimer();FF.refresh();FF.flushRender(true);if(FFStorage.problem)FFStorage.report(FFStorage.problem);else if(!FFStorage.getItem('focusflow505Schema'))FFStorage.setItem('focusflow505Schema','1');
})();



