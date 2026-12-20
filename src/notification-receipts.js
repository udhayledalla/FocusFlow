/* Atomic metadata-only at-most-once desktop attempts across renderer storage caches.
 * No task contents. Not a background scheduler or a normal user-data collection.
 */
(()=>{
 'use strict';let opening=null,connection=null;
 const open=()=>{
  if(opening)return opening;
  const attempt=new Promise((resolve,reject)=>{
   const request=globalThis.indexedDB?.open('FocusFlowNotificationReceipts',1);
   if(!request){reject(Error('Receipt database unavailable'));return}
   let settled=false;
   const fail=()=>{
    if(settled)return;
    settled=true;clearTimeout(timeout);reject(Error('Receipt database unavailable'));
   };
   const timeout=setTimeout(fail,5000);
   request.onupgradeneeded=()=>{
    if(settled){request.transaction.abort();return}
    const store=request.result.createObjectStore('attempts',{keyPath:'key'});
    store.createIndex('expires','expires');
   };
   request.onerror=fail;request.onblocked=fail;
   request.onsuccess=()=>{
    const db=request.result;
    if(settled){db.close();return}
    settled=true;clearTimeout(timeout);connection=db;
    db.onversionchange=()=>{
     db.close();
     if(connection===db){connection=null;opening=null}
    };
    resolve(db);
   };
  });
  opening=attempt;
  attempt.catch(()=>{if(opening===attempt)opening=null});
  return attempt;
 };
 FF.notificationReceipts={
  async claim(entries){const db=await open();return new Promise((resolve,reject)=>{
   let tx;try{tx=db.transaction('attempts','readwrite')}catch{connection?.close();connection=null;opening=null;reject(Error('Receipt transaction unavailable'));return}
   const store=tx.objectStore('attempts'),claimed=[],now=Date.now();
   // Only generated, expired attempt metadata is removed. Canonical records are separate.
   const cursor=store.index('expires').openCursor(IDBKeyRange.upperBound(now));
   cursor.onsuccess=()=>{const c=cursor.result;if(c){c.delete();c.continue()}else{const count=store.count();count.onsuccess=()=>{if(count.result+entries.length>20000){tx.abort();return}for(const entry of entries){const add=store.add({key:entry.key,expires:now+35*86400000});add.onsuccess=()=>claimed.push(entry.id);add.onerror=e=>{if(add.error?.name==='ConstraintError'){e.preventDefault();e.stopPropagation()}}}}}};
   tx.oncomplete=()=>resolve(claimed);tx.onabort=tx.onerror=()=>reject(Error('Receipt transaction unavailable'));
  })},
  async clear(){if(!globalThis.indexedDB)return;try{const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction('attempts','readwrite');tx.objectStore('attempts').clear();tx.oncomplete=resolve;tx.onabort=tx.onerror=reject})}catch{/* Local record deletion is independent; browser site-data removal also clears this metadata. */}}
 };
})();
