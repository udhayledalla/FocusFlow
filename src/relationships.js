/* Directed prerequisites block completion. Reference links are informational. */
(()=>{
 const L=FF.relationships={}, $=id=>document.getElementById(id);
 const state=t=>t.done?'Completed':FF.isBlocked(t)?'Blocked':'Ready';
 L.save=(id,expected,parents,related)=>FF.taskMutation(next=>{
  const task=next.find(t=>t.id===id);
  FF.assertUnchanged(task,expected);
  if(!task)throw Error('The task has been removed.');
  task.dependsOn=parents[0]||'';
  task.extraPrerequisites=parents.slice(1);
  task.relatedTasks=related.slice();
  FF.checkTaskGraph(next);
 });
 L.render=()=>{
  const panel=$('linksPanel');if(!panel?.open)return;
  const list=$('linksList'),filter=$('linksState').value,query=$('linksQuery').value.trim().toLowerCase(),index=FF.index().tasksById;
  list.replaceChildren();
  const linked=v5Tasks.filter(t=>FF.references(t).length);
  const matches=linked.filter(t=>(filter==='All'||state(t)===filter)&&[t.title,...FF.references(t).map(id=>index.get(id)?.title||'')].some(v=>v.toLowerCase().includes(query)));
  for(const task of matches.slice(0,L.limit)){
   const item=v5Cell('li');item.classList.add('ff-linked-task');item.append(ffButton(task.title,()=>L.open(task.id)),v5Cell('span','ff-link-status',state(task)));
   const parents=FF.parents(task);
   if(parents.length)item.append(v5Cell('p','product-muted',parents.filter(id=>index.get(id)?.done).length+' of '+parents.length+' prerequisites complete'));
   for(const [label,ids] of [['Requires',parents],['Related',task.relatedTasks||[]]])if(ids.length)item.append(v5Cell('p','',label+' · '+ids.map(id=>index.get(id)?.title).join(', ')));
   list.append(item);
  }
  if(!matches.length)list.append(v5Cell('li','product-muted',linked.length?'No matching links.':'Choose Links beside a task to connect it to another task.'));
  if(matches.length>L.limit)list.append(ffButton('Show more linked tasks',()=>{L.limit+=50;L.render()}));
 };
 L.open=id=>{
  const baseline=FF.index().tasksById.get(id);if(!baseline)return;
  const expected=FF.clone(baseline),groups=[FF.parents(baseline),[...(baseline.relatedTasks||[])]];
  $('linksName').textContent=baseline.title+' · '+state(baseline);$('linksError').textContent='';$('linksFind').value='';
  function choices(){
   const select=$('linksCandidate'),q=$('linksFind').value.toLowerCase();
   select.replaceChildren();
   for(const t of v5Tasks){if(t.id!==id&&t.title.toLowerCase().includes(q)&&!groups.some(g=>g.includes(t.id)))select.add(new Option(t.title,t.id));if(select.length===150)break}
   for(const k of [0,1])$('linksAdd'+k).disabled=!select.length;
  }
  function draw(){
   groups.forEach((ids,k)=>{
    const list=$('linksSelected'+k);list.replaceChildren();
    ids.forEach((ref,i)=>{const title=FF.index().tasksById.get(ref)?.title||'Removed task',row=v5Cell('li');row.append(v5Cell('span','',title),ffButton('Remove '+title,()=>{ids.splice(i,1);draw();$('linksFind').focus()}));list.append(row)});
   });choices();
  }
  $('linksFind').oninput=choices;
  groups.forEach((ids,k)=>{$('linksAdd'+k).onclick=()=>{const ref=$('linksCandidate').value;if(ref&&!ids.includes(ref)){ids.push(ref);draw()}}});
  $('linksSave').onclick=()=>{if(L.save(id,expected,...groups)){FF.closeDialog('linksModal');FF.toast('Task links saved.')}else $('linksError').textContent='Links were not saved. Check for a dependency cycle or reopen the editor if this task changed.'};
  draw();FF.dialog('linksModal');
 };
 L.setup=()=>{
  L.limit=50;const panel=v5Cell('details','task-utilities');panel.id='linksPanel';
  panel.innerHTML='<summary>Linked tasks</summary><label>Find a task or link<input type="search" id="linksQuery"></label><label>Dependency status<select id="linksState"><option>All</option><option>Blocked</option><option>Ready</option><option>Completed</option></select></label><ul class="b19-list" id="linksList"></ul>';
  $('tasksPage').append(panel);panel.ontoggle=L.render;$('linksState').onchange=L.render;$('linksQuery').oninput=L.render;
  FF.student.modal('linksModal','Task relationships','<p id="linksName"></p><label class="q-field">Find another task<input type="search" id="linksFind"></label><label class="q-field">Matching tasks<select id="linksCandidate"></select></label><h3>Prerequisites</h3><p class="product-muted">Complete these tasks first.</p><ul class="b19-list" id="linksSelected0"></ul><button id="linksAdd0" type="button">Add prerequisite</button><h3>Related tasks</h3><p class="product-muted">Reference links do not block completion.</p><ul class="b19-list" id="linksSelected1"></ul><button id="linksAdd1" type="button">Add related task</button><p id="linksError" role="alert"></p><div class="modal-actions"><button type="button" class="cancel" id="linksClose">Cancel</button><button type="button" class="save" id="linksSave">Save links</button></div>');
  $('linksClose').onclick=()=>FF.closeDialog('linksModal');
 };
})();
