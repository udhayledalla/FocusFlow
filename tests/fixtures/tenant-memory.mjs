/** Synthetic transaction fixture ONLY. Not persistent or production infrastructure. */
export function memoryTenants(){const users=new Map(),locks=new Map();let failNext=false;
 return{failNextCommit(){failNext=true},async transaction(userId,operation){const previous=locks.get(userId)||Promise.resolve();let release;const lock=new Promise(r=>release=r);locks.set(userId,previous.then(()=>lock));await previous;try{const before=users.get(userId)||new Map(),next=structuredClone(before),tx={get:id=>structuredClone(next.get(id)),put:(id,row)=>next.set(id,structuredClone(row))};const result=await operation(tx);if(failNext){failNext=false;throw Error('Synthetic durable commit failure')}users.set(userId,next);return result}finally{release()}}};
}
