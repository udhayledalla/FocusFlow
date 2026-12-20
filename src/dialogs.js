/* One modal manager handles all product dialogs, including the expanded timer. */
FF.dialogs=(()=>{
 const stack=[],handlers=new Map();let returnOverflow='',oldInert=new Map();
 const visible=e=>!!e&&!e.hidden&&!e.closest('[hidden],[inert]')&&e.getClientRects().length>0;
 const focusable=node=>[...node.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(e=>!e.disabled&&visible(e));
 const focusFirst=(node,preferred)=>{const e=typeof preferred==='string'?node.querySelector(preferred):preferred;(visible(e)&&!e.disabled&&node.contains(e)?e:focusable(node)[0]||node).focus({preventScroll:true})};
 function update(){const top=stack.at(-1)?.node;for(const child of document.body.children){if(child.tagName==='SCRIPT')continue;if(!oldInert.has(child))oldInert.set(child,!!child.inert);child.inert=!!top&&child!==top}for(const [index,entry]of stack.entries()){entry.node.style.zIndex=String(210+index*2);entry.node.setAttribute('aria-modal',String(entry.node===top));entry.node.setAttribute('aria-hidden',String(entry.node!==top))}if(top)document.body.style.overflow='hidden';else{for(const [node,value]of oldInert)if(node.isConnected)node.inert=value;oldInert.clear();document.body.style.overflow=returnOverflow}}
 const api={
  get top(){return stack.at(-1)?.node||null},get open(){return stack.length>0},
  register(id,fn){handlers.set(id,fn)},
  openDialog(id,preferred,previous=document.activeElement){const node=document.getElementById(id);if(!node)return;if(stack.some(x=>x.node===node)){focusFirst(node,preferred);return}if(!stack.length)returnOverflow=document.body.style.overflow;stack.push({node,previous,zIndex:node.style.zIndex});node.hidden=false;node.style.display='flex';node.tabIndex=-1;node.setAttribute('role','dialog');update();focusFirst(node,preferred)},
  close(id){const at=stack.findIndex(x=>x.node.id===id);if(at<0)return;const entry=stack[at];FF.drafts?.close(id);stack.splice(at,1);entry.node.style.display='none';entry.node.hidden=true;entry.node.style.zIndex=entry.zIndex;entry.node.removeAttribute('aria-hidden');entry.node.removeAttribute('aria-modal');update();if(stack.length){if(at===stack.length)focusFirst(stack.at(-1).node,entry.previous)}else if(visible(entry.previous)&&!entry.previous.disabled)entry.previous.focus({preventScroll:true});else document.querySelector('.nav button.active')?.focus({preventScroll:true})},
  requestClose(id){const fn=handlers.get(id);if(fn)fn();else api.close(id)},
  closeAll(){while(stack.length)api.requestClose(stack.at(-1).node.id)}
 };
 document.addEventListener('keydown',e=>{const top=api.top;if(!top)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();api.requestClose(top.id);return}if(e.key==='Tab'){const nodes=focusable(top),first=nodes[0],last=nodes.at(-1);if(!first){e.preventDefault();top.focus();return}if(!nodes.includes(document.activeElement)||e.shiftKey&&document.activeElement===first||!e.shiftKey&&document.activeElement===last){e.preventDefault();(e.shiftKey?last:first).focus()}}},true);
 document.addEventListener('focusin',e=>{const top=api.top;if(top&&!top.contains(e.target))focusFirst(top)},true);
 return api;
})();


