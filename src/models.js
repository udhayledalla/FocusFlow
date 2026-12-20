/* V5.0.6 extensions. Existing records and IDs remain canonical. */
FF.clone=value=>JSON.parse(JSON.stringify(value));
// Compare calendar dates using day ordinals so DST never changes an interval.
FF.repeatOn = (series, day) => {
 if (day < series.start || (series.end && day > series.end)) return false;
 const date = v5Parse(day);
 switch (series.repeat) {
  case 'daily': return true;
  case 'weekdays': return date.getDay() % 6 !== 0;
  case 'weekly': return date.getDay() === v5Parse(series.start).getDay();
  case 'interval': return (Date.parse(day) - Date.parse(series.start)) / 86400000 % series.intervalDays === 0;
  case 'monthly': {
   const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
   return date.getDate() === Math.min(Number(series.start.slice(-2)), last);
  }
  default: return false;
 }
};
FF.shift=(day,n)=>{const d=v5Parse(day);d.setDate(d.getDate()+n);return v5Date(d)};
FF.weekStart=day=>{const d=v5Parse(day);return FF.shift(day,-((d.getDay()+6)%7))};
FF.days=(from,to)=>{const out=[];for(let d=from;d<=to;d=FF.shift(d,1)){if(out.length>110000)throw Error('Date range too large');out.push(d)}return out};
// Histories can arrive out of order in older backups. Select the last effective rule in one pass.
FF.rule=(h,day)=>{
 let best=null;
 for(const rule of h.scheduleHistory||[])if((!rule.from||rule.from<=day)&&(!best||(rule.from||'')>=(best.from||'')))best=rule;
 return best||h;
};
FF.archivedOn=(h,day)=>h.archivePeriods?.some(p=>p.from<=day&&(!p.to||day<p.to))||false;
FF.habitWeek=(h,day)=>FF.recordMemo('habit-week',h,FF.weekStart(day),[habits,FF.revisions?.habits,v5Today()],()=>{
 const start=FF.weekStart(day),end=FF.shift(start,6),rule=FF.rule(h,end);
 const eligible=FF.days(start,end).filter(d=>FF.habitSchedule(h,d)&&!h.skipped?.[d]);
 const target=Math.min(rule.weeklyGoal||3,eligible.length),done=eligible.filter(d=>h.history?.[d]).length;
 return {start,end,target,done,met:target>0&&done>=target};
});
FF.isHabitDue=(h,day)=>!FF.archivedOn(h,day)&&v5Scheduled(h,day)&&(FF.rule(h,day).schedule!=='weekly'||h.history?.[day]||!FF.habitWeek(h,day).met);
FF.habitProgress=(h,from,to)=>FF.recordMemo('habit-progress',h,from+'@'+to,[habits,FF.revisions?.habits,v5Today()],()=>{
 let done=0,due=0;const weeks=new Set();
 for(const day of FF.days(from,to)){if(day>v5Today())break;const rule=FF.rule(h,day);if(rule.schedule==='weekly'){const w=FF.habitWeek(h,day);if(w.end<=to&&w.end<v5Today()&&!weeks.has(w.start)){weeks.add(w.start);done+=Math.min(w.done,w.target);due+=w.target}}else if(v5Scheduled(h,day)){due++;if(h.history?.[day])done++}}
 return {done,due,rate:due?Math.round(done/due*100):null};
});
FF.priorityMap=FF.json('focusflowTopPriorities',{});
FF.undoHistory=FF.json('focusflowHabitUndo',[]);
FF.pendingReminders=FF.json('focusflowPendingReminders',{});
FF.habitFilters={query:'',category:'',status:'all',schedule:'all'};
FF.taskFilters={query:'',priority:'all',tag:'',state:'all',readiness:'all',from:'',to:'',actual:'all'};
FF.priorityIds=day=>FF.priorityMap[day||v5Today()]||[];
FF.setPriorities=(day,ids)=>FF.attempt(()=>{
 const map=FF.json('focusflowTopPriorities',FF.priorityMap),next={...map,[day]:ids.filter(Boolean)};
 FF.validEntry('focusflowTopPriorities',JSON.stringify(next));
 if(next[day].some(id=>!v5Tasks.some(t=>t.id===id)))throw Error('A selected priority no longer exists. Choose another task.');
 FFStorage.commit({focusflowTopPriorities:JSON.stringify(next)});FF.priorityMap=next;FF.refresh(['tasks']);FF.toast('Top 3 saved for '+day+'.');return true;
});
FF.taskFingerprint=t=>JSON.stringify([t.id,t.date,t.time,t.duration,t.done,FF.parents(t),t.subjectId||'',t.academicKind||'',t.examId||'',t.dueDate||'',t.dueTime||'']);
FF.same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
FF.taskMatches=t=>{
 const f=FF.taskFilters;
 if(!FF.student.taskVisible(t))return false;return (f.state==='done'?t.done:f.state==='pending'?!t.done:true)&&(f.priority==='all'||t.priority===f.priority)&&(!f.tag||t.tags?.includes(f.tag))&&(!f.query.trim()||(t.title+' '+(t.description||'')+' '+(t.tags||[]).join(' ')+' '+(t.subtasks||[]).map(x=>x.title).join(' ')).toLowerCase().includes(f.query.trim().toLowerCase()))&&(f.readiness==='all'||f.readiness==='ready'&&!FF.isBlocked(t)||f.readiness==='waiting'&&FF.isBlocked(t))&&(!f.from||t.date&&t.date>=f.from)&&(!f.to||t.date&&t.date<=f.to)&&(f.actual==='all'||f.actual==='logged'&&t.actualMinutes!=null||f.actual==='missing'&&t.actualMinutes==null);
};
FF.habitMatches=h=>{const f=FF.habitFilters,day=v5Today();if(FF.archivedOn(h,day)!==(f.status==='archived'))return false;return (!f.query||(h.name+' '+h.category).toLowerCase().includes(f.query.toLowerCase()))&&(!f.category||h.category===f.category)&&(f.schedule==='all'||FF.rule(h,day).schedule===f.schedule)&&(f.status==='all'||f.status==='archived'||f.status==='paused'&&FF.habitPaused(h,day)||f.status==='due'&&FF.isHabitDue(h,day)&&!h.history?.[day]||f.status==='done'&&!!h.history?.[day]||f.status==='skipped'&&!!h.skipped?.[day]||f.status==='goal'&&FF.rule(h,day).schedule==='weekly'&&FF.habitWeek(h,day).met)};
FF.scheduleSuggestions=({day,start,end,buffer=5,includeOverdue=false})=>{
 if(FF.valid.date(day)&&FF.valid.time(start)&&start&&FF.valid.time(end)&&end&&FF.student.clockWindowChanged(day,start,end))throw Error('Automatic suggestions across a clock change are unavailable. Choose a shorter window or plan blocks manually.');
 if(!FF.valid.date(day)||day<v5Today()||!FF.valid.time(start)||!start||!FF.valid.time(end)||!end||!Number.isInteger(buffer)||buffer<0||buffer>60)throw Error('Choose today or a future date, valid hours and a buffer from 0 to 60 minutes.');
 const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3)),now=new Date();let lo=minutes(start),hi=minutes(end);if(hi<=lo)throw Error('End time must be later than start time on the same day.');
 if(day===v5Today())lo=Math.max(lo,Math.ceil((now.getHours()*60+now.getMinutes())/5)*5);
 const occupied=[];for(const t of v5Tasks){if(!t.time)continue;const at=minutes(t.time),len=t.duration||30;if(t.date===day)occupied.push([Math.max(0,at-buffer),Math.min(1440,at+len+buffer)]);if(t.date===FF.shift(day,-1)&&at+len>1440)occupied.push([0,Math.min(1440,at+len-1440+buffer)])}
 for(const event of FF.events.on(day)){if(event.time){const at=minutes(event.time);occupied.push([at-buffer,at+event.duration+buffer])}}
 const candidates=v5Tasks.filter(t=>!t.done&&!t.time&&(!t.date||t.date===day||includeOverdue&&t.date<day));
 const topIds=FF.priorityIds(day);const rank=t=>{const p=topIds.indexOf(t.id);return p>=0?p:10+({high:0,normal:1,low:2}[t.priority]||0)};
 const waiting=candidates.slice().sort((a,b)=>rank(a)-rank(b)||(a.date||'9999').localeCompare(b.date||'9999')||a.title.localeCompare(b.title)),planned=[],unplaced=[];
 let changed=true;while(waiting.length&&changed){changed=false;for(let i=0;i<waiting.length;i++){
  const t=waiting[i];let after=lo,blocked=false;
  for(const id of FF.parents(t)){
   const parent=FF.index().tasksById.get(id);if(parent?.done)continue;
   const assigned=planned.find(x=>x.id===id);
   if(assigned)after=Math.max(after,assigned.end+buffer);
   else if(parent?.date===day&&parent.time)after=Math.max(after,minutes(parent.time)+(parent.duration||30)+buffer);
   else {blocked=true;break}
  }
  if(blocked)continue;
  let slot=null;const len=t.duration||30;for(let at=after;at+len<=hi;){const collision=occupied.find(([s,e])=>at<e&&at+len>s);if(collision){at=collision[1];continue}slot=at;break}
  if(slot===null)unplaced.push({id:t.id,title:t.title,reason:'Needs '+len+' continuous minutes; the remaining free blocks are too short.'});else{planned.push({id:t.id,title:t.title,start:slot,end:slot+len,day,fingerprint:FF.taskFingerprint(t)});occupied.push([Math.max(0,slot-buffer),slot+len+buffer])}
  waiting.splice(i--,1);changed=true;
 }}for(const t of waiting)unplaced.push({id:t.id,title:t.title,reason:'The prerequisite could not fit first.'});
 return {day,start,end,buffer,planned,unplaced,minutes:planned.reduce((n,t)=>n+t.end-t.start,0),window:Math.max(0,hi-lo)};
};
FF.applySuggestions=(plan,ids)=>FF.taskMutation(next=>{
 const priorStudy=new Map(next.filter(t=>t.academicKind==='study').map(t=>[t.id,{...t}]));
 if(plan.day<v5Today())throw Error('This preview is from a previous day. Generate suggestions again.');const current=new Date(),minute=current.getHours()*60+current.getMinutes();const selected=plan.planned.filter(t=>ids.includes(t.id));if(plan.day===v5Today()&&selected.some(t=>t.start<minute))throw Error('The suggested start time has passed. Generate a fresh preview.');if(!selected.length)throw Error('Choose at least one suggested block.');
 const latestEvents=FF.events.readTimed(plan.day);
 for(const block of selected){if(latestEvents.some(event=>block.start<event.end+plan.buffer&&block.end>event.start-plan.buffer))throw Error('A calendar event occupies this time. Generate a fresh preview.');const t=next.find(t=>t.id===block.id);if(!t||FF.taskFingerprint(t)!==block.fingerprint)throw Error('A task changed after this preview. Generate suggestions again.');for(const id of FF.parents(t)){const parent=next.find(x=>x.id===id);if(parent.done)continue;const b=selected.find(x=>x.id===parent.id);const finish=b?.end??(parent.date===plan.day&&parent.time?Number(parent.time.slice(0,2))*60+Number(parent.time.slice(3))+(parent.duration||30):null);if(finish===null||finish>block.start)throw Error('Include the prerequisite first or complete it before scheduling this task.')}
  for(const other of next){if(other.id===t.id||selected.some(x=>x.id===other.id)||!other.time)continue;let from=Number(other.time.slice(0,2))*60+Number(other.time.slice(3)),to=from+(other.duration||30);if(other.date===FF.shift(plan.day,-1)&&to>1440){from=0;to-=1440}else if(other.date!==plan.day)continue;if(block.start<to+plan.buffer&&block.end>from-plan.buffer)throw Error('The calendar changed. Generate a fresh preview to avoid an overlap.')}
  t.date=plan.day;t.time=String(Math.floor(block.start/60)).padStart(2,'0')+':'+String(block.start%60).padStart(2,'0');
 }for(const t of next)if(priorStudy.has(t.id))FF.student.validateScheduled(t,priorStudy.get(t.id),next);FF.planPreview=null;
});



/* Refuse stale editor saves while leaving the visible draft untouched. Not a database transaction. */
FF.assertUnchanged=(current,expected)=>{if(expected!==undefined&&!FF.same(current,expected))throw Error('This item changed after you opened it. Your draft is still here. Copy it if needed, then close and reopen the editor to review the latest version.');};
