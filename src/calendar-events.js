/* Local-date recurrence with sparse occurrence overrides. */
(()=>{
 const key='focusflowCalendarEvents',E=FF.events={records:FF.json(key,[])},$=id=>document.getElementById(id);
 const occurs=FF.eventDateMatches;
 E.occurrence=(record,day,date)=>{
  if(!occurs(record,day,date))return null;
  const slot=Object.hasOwn(record.exceptions,day)?record.exceptions[day]:record;
  if(!slot||slot.time&&FF.reminders14.wall(day,slot.time)===null)return null;
  return {record,day,title:slot.title,time:slot.time,duration:slot.duration};
 };
 const indexed=()=>FF.memo('calendar-event-index','all',[E.records],()=>{
  const singles=new Map(),weekly=Array.from({length:7},()=>[]),series=[];
  for(const record of E.records){if(record.repeat==='weekly'){weekly[new Date(record.start+'T00:00:00Z').getUTCDay()].push(record);continue}if(record.repeat!=='none'){series.push(record);continue}if(!singles.has(record.start))singles.set(record.start,[]);singles.get(record.start).push(record)}
  return {singles,weekly,series};
 },1);
 E.on=day=>{
  if(!E.records.length)return [];
  const {singles,weekly,series}=indexed();
  return FF.memo('calendar-events',day,[E.records,Intl.DateTimeFormat().resolvedOptions().timeZone],()=>{
    const date=new Date(day+'T00:00:00Z'),weekday=date.getUTCDay();
    return [...singles.get(day)||[],...weekly[weekday]||[],...series].map(record=>E.occurrence(record,day,date)).filter(Boolean)
     .sort((a,b)=>a.time.localeCompare(b.time)||a.title.localeCompare(b.title));
   },64);
 };
 const read=()=>{const raw=FFStorage.getItem(key)||'[]';FF.validEntry(key,raw);return FF.safeParse(raw)};
 E.readTimed=day=>read().map(record=>E.occurrence(record,day)).filter(event=>event?.time).map(event=>{
  const start=Number(event.time.slice(0,2))*60+Number(event.time.slice(3));
  return {start,end:start+event.duration};
 });
 E.reload=()=>FF.attempt(()=>{E.records=read();FF.refresh(['calendar']);return true});
 E.write=(expected,next)=>{
  const rows=read(),id=(next||expected).id,index=rows.findIndex(x=>x.id===id);
  FF.assertUnchanged(rows[index]||null,expected);
  if(next){
   for(const day of Object.keys(next.exceptions))if(!occurs(next,day))throw Error('The new schedule would detach an exception. Keep the original dates or create a separate event.');
   if(index<0)rows.push(next);else rows[index]=next;
  }else if(index>=0)rows.splice(index,1);
  FFStorage.commit({[key]:JSON.stringify(rows)});E.records=rows;FF.refresh(['calendar']);FF.checkReminders?.();return true;
 };
 E.conflict=(candidate,first,one=false)=>{
  const events=read().filter(r=>r.id!==candidate.id);
  const tasks=FF.json('focusflowV5Tasks',v5Tasks).filter(t=>t.time&&t.date);
  const end=one||candidate.repeat==='none'?first:FF.shift(first,89);
  for(let day=first;day<=end&&(!candidate.end||day<=candidate.end);day=FF.shift(day,1)){
   const slot=E.occurrence(candidate,day);if(!slot?.time)continue;
   const start=FF.reminders14.wall(day,slot.time),finish=start+slot.duration*60000;
   const overlaps=(d,t,m)=>{const at=FF.reminders14.wall(d,t);return at!==null&&at<finish&&at+m*60000>start};
   const previous=FF.shift(day,-1);
   for(const t of tasks)if((t.date===day||t.date===previous)&&overlaps(t.date,t.time,t.duration||30))return day+' · '+t.title;
   for(const e of events){const other=E.occurrence(e,day);if(other?.time&&overlaps(day,other.time,other.duration))return day+' · '+other.title}
  }return '';
 };
 E.button=slot=>{
  const b=ffButton('',()=>E.open(slot.record,slot.day));
  b.classList.add('ff3-month-event','b19-chip');
  b.title=(slot.time||'All day')+' · '+slot.title;
  b.setAttribute('aria-label','Event · '+b.title);
  const mark=v5Cell('i','ff3-kind');mark.dataset.kind='event';mark.setAttribute('aria-hidden','true');
  b.append(mark);
  if(slot.time)b.append(v5Cell('span','ff3-event-time',slot.time));
  b.append(v5Cell('span','ff3-event-title',slot.title));return b;
 };
 E.weekRow=(inner,days)=>{
  if(!days.some(d=>E.on(d).length))return;
  const row=v5Cell('div','ff3-untimed');row.append(v5Cell('span','ff3-untimed-label','Events'));
  for(const day of days){const cell=v5Cell('div','ff3-untimed-cell');for(const slot of E.on(day))cell.append(E.button(slot));row.append(cell)}inner.append(row);
 };
 E.agenda=day=>{
  const list=$('eventList');if(!list)return;
  $('eventAgendaTitle').textContent='Events · '+day;$('eventNew').onclick=()=>E.open(null,day);
  const query=$('eventFilter').value.trim().toLowerCase();list.replaceChildren();
  for(const s of E.on(day))if(s.title.toLowerCase().includes(query)){const item=v5Cell('li');item.append(E.button(s),v5Cell('small','product-muted',s.time?s.duration+' min':'All day'));list.append(item)}
  if(!list.children.length)list.append(v5Cell('li','product-muted',query?'No matching events on this day. Clear the event search to see the full list.':'No events scheduled for this day. Use Add event to reserve time here.'));
 };
 E.open=(original,day=v5Selected,whole=false)=>{
  const expected=original?FF.clone(original):null,scope=$('eventScope'),form=$('eventForm'),error=$('eventError');
  const updateRepeat=()=>{
   const one=single(), repeat=field('eventRepeat');
   $('eventEnd').disabled=one||repeat==='none';
   $('eventScopeHint').textContent=one?'Only this date changes. The rest of the series stays as scheduled.':
    repeat==='none'?'One event on the selected date.':
    'Repeats '+repeat+' from '+field('eventDate')+(field('eventEnd')?' through '+field('eventEnd'):' with no end date')+'.'+(expected?' Changes apply to the series.':'');
  };
  for(const id of ['eventRepeat','eventDate','eventEnd'])$(id).onchange=updateRepeat;
  const single=()=>!!expected&&expected.repeat!=='none'&&scope.value==='single';
  const field=id=>$(id).value,slot=()=>({title:field('eventName').trim(),time:$('eventAllDay').checked?'':field('eventTime'),duration:$('eventAllDay').checked?0:Number(field('eventDuration'))});
  const syncTime=()=>{const all=$('eventAllDay').checked;for(const id of ['eventTime','eventDuration']){$(id).disabled=all;$(id).required=!all}};
  const fill=()=>{
   const one=single(),s=(one&&E.occurrence(expected,day))||expected||{title:'',time:'',duration:30,start:day,repeat:'none',end:'',lead:null};
   $('eventName').value=s.title;$('eventAllDay').checked=!s.time;$('eventTime').value=s.time||'09:00';$('eventDuration').value=s.duration||30;syncTime();
   $('eventDate').value=one?day:(expected?.start||day);$('eventRepeat').value=expected?.repeat||'none';$('eventEnd').value=expected?.end||'';$('eventLead').value=expected?.lead??'';
   for(const id of ['eventDate','eventRepeat','eventEnd','eventLead'])$(id).disabled=one;
   updateRepeat();
   $('eventDelete').hidden=!expected;$('eventDelete').textContent=one?'Skip this occurrence':expected?.repeat!=='none'?'Delete series':'Delete event';error.textContent='';
  };
  scope.parentElement.hidden=!expected||expected.repeat==='none';scope.value=!whole&&expected?.repeat!=='none'?'single':'series';scope.onchange=fill;$('eventAllDay').onchange=syncTime;
  const commit=next=>{try{E.write(expected,next);FF.closeDialog('eventModal');FF.toast('Calendar updated.')}catch(err){error.textContent=err.message}};
  $('eventDelete').onclick=()=>{
   const one=single();
   FF.confirm(one?'Skip this occurrence?':expected.repeat==='none'?'Delete event?':'Delete event series?',one?'Other dates will stay on your calendar.':'This removes the event and all of its occurrences. Your tasks will stay in place.',()=>commit(one?{...expected,exceptions:{...expected.exceptions,[day]:null}}:null));
  };
  form.onsubmit=ev=>{
   ev.preventDefault();error.textContent='';
   try{
    const one=single(),s=slot();if(!s.title)throw Error('Enter an event title.');
    const next=one?{...expected,exceptions:{...expected.exceptions,[day]:s}}:{id:expected?.id||FF.id('event'),...s,start:field('eventDate'),repeat:field('eventRepeat'),end:field('eventRepeat')==='none'?'':field('eventEnd'),exceptions:expected?.exceptions||{},lead:field('eventLead')===''?null:Number(field('eventLead'))};
    if(!one&&next.end&&next.end<next.start){$('eventEnd').focus();throw Error('Repeat end must be on or after the first event.')}
    FF.validEntry(key,JSON.stringify([next]));if(s.time)FF.student.localStamp(one?day:next.start,s.time);
    const first=one?day:next.repeat!=='none'&&next.start<v5Today()?v5Today():next.start,conflict=E.conflict(next,first,one);
    if(conflict)FF.confirm('Keep overlapping event?',conflict+' overlaps this time. Confirm to keep both.',()=>commit(next));else commit(next);
   }catch(err){error.textContent=err.message.startsWith('Invalid records')?'Check the title, dates, reminder and duration. Timed events must end by local midnight.':err.message}
  };
  fill();FF.dialog('eventModal');
 };
 E.setup=()=>{
  const section=v5Cell('section','card b19-agenda');section.innerHTML='<h3 id="eventAgendaTitle">Events</h3><button class="v5-small-btn" id="eventNew" type="button">Add event</button><label class="q-field">Filter this day’s events<input type="search" id="eventFilter"></label><ul class="b19-list" id="eventList"></ul>';
  (document.querySelector('.ff3-inspector')||$('calendarPage')).append(section);$('eventFilter').oninput=()=>E.agenda(v5Selected);E.agenda(v5Selected);
  FF.student.modal('eventModal','Calendar event','<form id="eventForm"><p id="eventScopeHint" role="status" class="product-muted"></p><label class="q-field">Edit scope<select id="eventScope"><option value="single">This occurrence</option><option value="series">Entire event</option></select></label><label class="q-field">Event title<input required maxlength="300" id="eventName"></label><label class="q-field">Start date<input type="date" id="eventDate" required></label><label><input type="checkbox" id="eventAllDay"> All day</label><div class="q-filters"><label>Start time<input type="time" id="eventTime"></label><label>Minutes<input type="number" min="1" max="1440" id="eventDuration"></label></div><label class="q-field">Repeat<select id="eventRepeat"><option value="none">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><label class="q-field">Repeat until (optional)<input type="date" id="eventEnd"></label><label class="q-field">Reminder in minutes before start (optional)<input type="number" min="0" max="1440" id="eventLead"></label><p class="product-muted">Enable event reminders in Settings. FocusFlow must be open. Conflict checks cover the next 90 days of a series.</p><p id="eventError" role="alert"></p><div class="modal-actions"><button type="button" id="eventDelete">Delete event</button><button type="button" class="cancel" id="eventClose">Cancel</button><button type="submit" class="save">Save event</button></div></form>');
  $('eventClose').onclick=()=>FF.closeDialog('eventModal');
 };
})();
