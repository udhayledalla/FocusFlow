/* Optional tools on the existing filtered task list. Every batch is a single guarded commit. */
(() => {
 const $ = id => document.getElementById(id);
 const tools = FF.taskTools = {};
 const selected = new Map();
 const fields = {query:'qTaskQuery',priority:'qFilterPriority',tag:'qFilterTag',state:'qFilterState',readiness:'sFilterReadiness',from:'sFilterFrom',to:'sFilterTo',actual:'sFilterActual'};
 const saved = () => FF.json('focusflowPreferences',{}).savedTaskViews || [];
 let selecting = false;
 let displayed = [];
 function count() {
  $('bulkCount').textContent = selected.size + ' selected of ' + displayed.length + ' shown';
  $('bulkClear').disabled = !selected.size;
  $('bulkApply').disabled = !selected.size;
  $('bulkAll').disabled = !displayed.length;
 }
 function clearSelection() {
  selected.clear();
  selecting = false;
  $('bulkFields').hidden = true;
  $('bulkToggle').textContent = 'Select tasks';
  $('bulkToggle').setAttribute('aria-expanded','false');
 }
 tools.render = visible => {
  displayed = visible;
  const ids = new Set(visible.map(t=>t.id));
  for (const id of selected.keys()) if (!ids.has(id)) selected.delete(id);
  count();
  renderProjects();
  const menu = $('savedViewMenu'), views = saved();
  const signature = JSON.stringify(views.map(v=>[v.id,v.name]));
  if (menu.dataset.signature !== signature) {
   const previous = menu.value;
   menu.replaceChildren(new Option('Choose a saved view',''), ...views.map(v=>new Option(v.name,v.id)));
   menu.value = views.some(v=>v.id===previous) ? previous : '';
   menu.dataset.signature = signature;
  }
 };
 tools.decorate = (row, task) => {
  if (!selecting) return;
  const cb = document.createElement('input');
  cb.type='checkbox';
  cb.checked=selected.has(task.id);
  cb.setAttribute('aria-label','Select '+task.title);
  cb.dataset.ffFocusKey='bulk:'+task.id;
  cb.onchange=()=>{if(cb.checked) selected.set(task.id,FF.clone(task)); else selected.delete(task.id); count()};
  row.querySelector('.v5-task-main').prepend(cb);
 };
 function run(action, snapshots, tag='') {
  const ids=new Set(snapshots.map(t=>t.id));
  const ok=FF.taskMutation((tasks,series)=>{
   const records=new Map(tasks.map(t=>[t.id,t]));
   for(const snapshot of snapshots){
    if(!FF.same(records.get(snapshot.id),snapshot)) throw Error('A selected task changed. Review the list and select it again.');
   }
   if(action==='delete'){
    if(tasks.some(t=>!ids.has(t.id)&&(FF.references(t).some(id=>ids.has(id))||ids.has(t.examId)))||
       FF.student.topics.some(t=>ids.has(t.examId))||FF.student.logs.some(l=>ids.has(l.taskId))||
       v5FocusLog.some(l=>ids.has(l.taskId))||ids.has(FF.timer?.state.modes.study.taskId))
     throw Error('A selected task is linked to other work. Review its links before deleting.');
    for(const t of snapshots){
     if(!t.seriesId)continue;
     const schedule=series.find(s=>s.id===t.seriesId);
     if(!schedule)throw Error('The repeating schedule is unavailable. Review this occurrence individually.');
     schedule.skipped[t.occurrenceDate]=true;
    }
    for(let i=tasks.length-1;i>=0;i--)if(ids.has(tasks[i].id))tasks.splice(i,1);
   }else if(action==='complete'){
    for(const t of snapshots){
     if(t.done)continue;
     if(t.subtasks?.some(s=>!s.done)||FF.parents(t).some(id=>!records.get(id)?.done&&!ids.has(id)))
      throw Error('Finish open subtasks and prerequisites first. The batch was kept intact.');
    }
    const stamp=new Date().toISOString();
    for(const t of snapshots)if(!t.done)Object.assign(records.get(t.id),{done:true,completedAt:stamp});
   }else if(action==='tag'){
    if(!tag||tag.length>40)throw Error('Enter a tag of 1 to 40 characters.');
    for(const snapshot of snapshots){
     const task=records.get(snapshot.id),tags=task.tags||[];
     if(tags.includes(tag))continue;
     if(tags.length>=12)throw Error('A selected task already has 12 tags. No tags were changed.');
     task.tags=[...tags,tag];
    }
   }else{
    if(!['high','normal','low'].includes(action))throw Error('Choose a priority.');
    for(const t of snapshots)records.get(t.id).priority=action;
   }
  });
  if(ok){clearSelection();FF.renderTasks();FF.announce('Updated '+snapshots.length+' selected tasks.');$('bulkToggle').focus()}
 }
 // Project tags group real tasks across subjects and dates without introducing another task store.
 function renderProjects(){
  const host=$('projectGroups');
  if(!host.parentElement.open)return;
  const groups=new Map();
  for(const task of v5Tasks){
   for(const tag of new Set(task.tags||[])){
    if(!tag.startsWith('project:')||!tag.slice(8).trim()) continue;
    const group=groups.get(tag)||{count:0,done:0};
    group.count++;if(task.done)group.done++;
    groups.set(tag,group);
   }
  }
  host.replaceChildren();
  if(!groups.size)host.append(v5Cell('p','product-muted','Give related tasks a shared tag such as project:biology to see their progress together.'));
  for(const [tag,group] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
   const row=v5Cell('div','view-options');
   const open=ffButton(tag.slice(8),()=>{
    clearSelection();
    FF.clearTaskFilters();FF.taskFilters.tag=tag;FF.selectTaskView('all');
    $('qTaskCount').scrollIntoView({block:'center'});
    $('qFilterTag').focus({preventScroll:true});
   });
   row.append(open,v5Cell('span','product-muted',group.done+' / '+group.count+' tasks complete'));
   host.append(row);
  }
 }
 function viewsSubmit(event){
  event.preventDefault();
  const input=$('savedViewName'), name=input.value.trim(), views=saved();
  if(!name||views.some(v=>v.name.toLowerCase()===name.toLowerCase())||views.length>=30){
   $('viewMessage').textContent='Use a unique name. You can keep up to 30 saved views.';return;
  }
  const view={id:FF.id('view'),name,filters:FF.clone(FF.taskFilters),view:FF.taskView,sort:FF.taskSort,days:FF.deadlineDays,subject:FF.student.taskSubject||''};
  if(FF.savePreferences({savedTaskViews:[...views,view]})){
   FF.renderTasks();$('savedViewMenu').value=view.id;input.value='';$('viewMessage').textContent='View saved.';
  }
 }
 function openView(){
  const view=saved().find(v=>v.id===$('savedViewMenu').value);
  if(!view){$('viewMessage').textContent='Choose a saved view first.';return}
  if(view.subject&&!FF.student.enabled){$('viewMessage').textContent='Enable Student tools to open this subject view.';return}
  clearSelection();
  FF.taskFilters=FF.clone(view.filters);
  FF.taskSort=view.sort;FF.deadlineDays=view.days;FF.student.taskSubject=view.subject;
  for(const [key,id] of Object.entries(fields))$(id).value=view.filters[key];
  $('pDeadlineWindow').value=String(view.days);
  if(view.view==='upcoming')FF.ensureOccurrences(view.days);
  FF.selectTaskView(view.view);
  $('viewMessage').textContent='Opened '+view.name+'.';
 }
 tools.setup=()=>{
  const area=v5Cell('div','task-utilities');
  area.innerHTML='<details><summary>Saved views</summary><div class="view-options"><label>Saved view<select id="savedViewMenu"></select></label><button type="button" id="openSavedView" class="v5-small-btn">Open view</button><button type="button" id="removeSavedView" class="v5-small-btn">Remove view</button></div><form id="saveViewForm" class="view-options"><label>Name these filters<input id="savedViewName" maxlength="60" required></label><button class="v5-small-btn">Save current view</button></form><p id="viewMessage" role="status"></p></details><details><summary>Projects</summary><div id="projectGroups"></div></details><button type="button" id="bulkToggle" class="v5-small-btn" aria-controls="bulkFields" aria-expanded="false">Select tasks</button><div id="bulkFields" hidden><div class="view-options"><button type="button" class="v5-small-btn" id="bulkAll">Select displayed</button><label>Action<select id="bulkAction"><option value="complete">Mark complete</option><option value="high">Set high priority</option><option value="normal">Set normal priority</option><option value="low">Set low priority</option><option value="tag">Add a tag</option><option value="delete">Delete or skip occurrences</option></select></label><label id="ffBulkTagField" hidden>Tag to add<input id="ffBulkTag" maxlength="40"></label><button type="button" class="v5-small-btn" id="bulkClear">Clear selected</button><button type="button" class="v5-small-btn" id="bulkApply">Apply to selection</button><span id="bulkCount" role="status"></span></div></div>';
  $('qTaskCount').before(area);
  $('ffInboxCapture').onsubmit=event=>{
   event.preventDefault();
   const field=$('ffInboxTitle'),status=$('ffInboxStatus'),title=field.value.trim();
   field.oninput=()=>{status.textContent='';field.removeAttribute('aria-invalid')};
   if(!title){field.setAttribute('aria-invalid','true');status.textContent='Enter a task title first.';field.focus();return}
   field.removeAttribute('aria-invalid');
   const task={id:FF.id('task'),title,date:'',time:'',duration:30,priority:'normal',done:false,createdAt:new Date().toISOString()};
   if(FF.taskMutation(tasks=>tasks.push(task))){
    field.value='';status.textContent='Added to Inbox. Schedule it when you’re ready.';field.focus();
   }else status.textContent='The task was not saved. Your typed title is still here.';
  };
  $('bulkAction').onchange=()=>{
   $('ffBulkTagField').hidden=$('bulkAction').value!=='tag';
   if(!$('ffBulkTagField').hidden)$('ffBulkTag').focus();
  };
  $('bulkClear').onclick=()=>{selected.clear();FF.renderTasks();$('bulkAll').focus()};
  $('projectGroups').parentElement.ontoggle=renderProjects;
  $('saveViewForm').onsubmit=viewsSubmit;
  $('openSavedView').onclick=openView;
  $('removeSavedView').onclick=()=>{
   const target=saved().find(v=>v.id===$('savedViewMenu').value);
   if(!target){$('viewMessage').textContent='Choose a saved view first.';return}
   FF.confirm('Remove saved view?',target.name+' will be removed from your saved filters. Tasks are kept.',()=>{
    if(FF.savePreferences({savedTaskViews:saved().filter(v=>v.id!==target.id)})){FF.renderTasks();$('viewMessage').textContent='View removed.'}
   });
  };
  $('bulkToggle').onclick=()=>{
   if(selecting)clearSelection();else{
    selecting=true;$('bulkFields').hidden=false;$('bulkToggle').textContent='Cancel selection';$('bulkToggle').setAttribute('aria-expanded','true');
   }
   FF.renderTasks();
  };
  $('bulkAll').onclick=()=>{for(const t of displayed)selected.set(t.id,FF.clone(t));FF.renderTasks()};
  $('bulkApply').onclick=()=>{
   const action=$('bulkAction').value, snapshots=[...selected.values()];
   if(!snapshots.length)return;
   if(action==='delete')FF.confirm('Delete '+snapshots.length+' selected tasks?', 'Ordinary tasks are deleted. Repeating occurrences are skipped individually. Export a backup first if you need to restore this batch.',()=>run(action,snapshots));
   else run(action,snapshots,$('ffBulkTag').value.trim());
  };
 };
})();
