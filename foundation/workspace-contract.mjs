/** Executable reference contract only. NOT mounted by backend/server.mjs.
 * Production requires a verified session adapter, durable tenant transaction
 * adapter and the canonical server-side record validator. Test adapters live
 * only under tests/fixtures. This module implements no authentication or cloud.
 */
import {createHash} from 'node:crypto';
export class FoundationError extends Error {
  constructor(code,message){super(message);this.name='FoundationError';this.code=code;}
}
const fail=(code,message)=>{throw new FoundationError(code,message)};
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
function envelope(value,keys){if(!object(value)||Object.keys(value).some(k=>!keys.includes(k)))fail('INVALID','Unsupported request envelope.');}
function revision(v){if(!Number.isSafeInteger(v)||v<0)fail('INVALID','A nonnegative revision is required.');}
function stable(value,depth=0,budget={nodes:0}){
 if(depth>40||++budget.nodes>100000)fail('INVALID','Snapshot structure exceeds the reference limit.');
 if(value===null||typeof value==='boolean'||typeof value==='string')return JSON.stringify(value);
 if(typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);
 if(Array.isArray(value))return'['+[...value].map(x=>stable(x,depth+1,budget)).join(',')+']';
 if(object(value)){const keys=Object.keys(value).sort();if(keys.some(k=>['__proto__','constructor','prototype'].includes(k)))fail('INVALID','Unsafe snapshot key.');return'{'+keys.map(k=>JSON.stringify(k)+':'+stable(value[k],depth+1,budget)).join(',')+'}'}
 fail('INVALID','Snapshots must contain plain JSON values.');
}
const digest=value=>createHash('sha256').update(stable(value)).digest('hex');
const copy=value=>structuredClone(value);
export function createWorkspaceContract({authenticate,repository,validateSnapshot,now=Date.now,receiptLimit=1000}={}){
 if(typeof authenticate!=='function'||typeof repository?.transaction!=='function'||typeof validateSnapshot!=='function')fail('NOT_CONFIGURED','Verified authentication, durable transactions and record validation adapters are required.');
 if(!Number.isSafeInteger(receiptLimit)||receiptLimit<1||receiptLimit>1000)fail('INVALID','Invalid reference receipt limit.');
 async function principal(request,fresh=false){let p;try{p=await authenticate(request)}catch{fail('UNAUTHENTICATED','A verified server session is required.')}
  if(!object(p)||!id(p.userId))fail('UNAUTHENTICATED','A verified server session is required.');
  if(fresh&&(!Number.isFinite(p.authenticatedAt)||p.authenticatedAt>now()||now()-p.authenticatedAt>300000))fail('REAUTH_REQUIRED','Reauthenticate before deleting a workspace.');return p;
 }
 async function transaction(userId,operation){try{return await repository.transaction(userId,operation)}catch(e){if(e instanceof FoundationError)throw e;fail('UNAVAILABLE','Workspace storage is unavailable. Keep local changes and retry the same mutation later.')}}
 function mutation(row,input,op){const hash=digest({op,...input}),receipt=row?.receipts.find(r=>r.id===input.mutationId);if(receipt){if(receipt.hash!==hash)fail('IDEMPOTENCY_REUSE','That mutation ID already represents a different request.');return{result:copy(receipt.result)}}return{hash};}
 function nextRevision(row){const r=row?row.revision:0;if(!Number.isSafeInteger(r)||r<0||row&&r===0)fail('UNAVAILABLE','Stored revision is invalid. Keep local data for recovery.');if(r===Number.MAX_SAFE_INTEGER)fail('LIMIT','Revision limit reached. Keep local changes for recovery.');return r+1;}
 function capacity(row){if(row?.receipts.length>=receiptLimit)fail('LIMIT','Receipt capacity reached. Keep local changes; do not discard retry history.');}
 const service={
  async read(request,input={}){const p=await principal(request);envelope(input,['workspaceId']);const{workspaceId}=input;if(!id(workspaceId))fail('INVALID','Invalid workspace identity.');return transaction(p.userId,tx=>{const row=tx.get(workspaceId);if(!row)return null;return copy({workspaceId,revision:row.revision,deleted:row.deleted,updatedAt:row.updatedAt,snapshot:row.deleted?null:row.snapshot})})},
  async push(request,input){const p=await principal(request);envelope(input,['workspaceId','baseRevision','mutationId','snapshot']);if(!id(input.workspaceId)||!id(input.mutationId))fail('INVALID','Invalid workspace or mutation identity.');revision(input.baseRevision);const raw=stable(input.snapshot);if(Buffer.byteLength(raw)>1048576)fail('INVALID','Snapshot exceeds the reference 1 MiB limit.');let valid=false;try{valid=validateSnapshot(copy(input.snapshot))===true}catch{}if(!valid)fail('INVALID','Canonical record validation is required.');
   return transaction(p.userId,tx=>{const row=tx.get(input.workspaceId);if(row?.deleted)fail('GONE','This workspace was deleted. Do not resurrect it from an offline copy.');const retry=mutation(row,input,'push');if(retry.result)return retry.result;if((row?.revision||0)!==input.baseRevision)fail('CONFLICT','A newer revision exists. Keep both copies and review the conflict.');capacity(row);const updatedAt=new Date(now()).toISOString(),result={workspaceId:input.workspaceId,revision:nextRevision(row),updatedAt,deleted:false};tx.put(input.workspaceId,{...result,snapshot:copy(input.snapshot),receipts:[...(row?.receipts||[]),{id:input.mutationId,hash:retry.hash,result:copy(result)}]});return copy(result)});
  },
  async exportWorkspace(request,input={}){const data=await service.read(request,input);const workspaceId=input.workspaceId;if(!data)fail('NOT_FOUND','Workspace not found.');if(data.deleted)fail('GONE','This workspace was deleted.');return{format:'focusflow-sync-reference-1',workspaceId,revision:data.revision,exportedAt:new Date(now()).toISOString(),snapshot:copy(data.snapshot)}},
  async deleteWorkspace(request,input){const p=await principal(request,true);envelope(input,['workspaceId','baseRevision','mutationId','confirmation']);if(!id(input.workspaceId)||!id(input.mutationId)||input.confirmation!=='DELETE_WORKSPACE')fail('INVALID','Explicit workspace deletion confirmation is required.');revision(input.baseRevision);
   return transaction(p.userId,tx=>{const row=tx.get(input.workspaceId);if(!row)fail('NOT_FOUND','Workspace not found.');const retry=mutation(row,input,'delete');if(retry.result)return retry.result;if(row.deleted)fail('GONE','This workspace was deleted.');if(row.revision!==input.baseRevision)fail('CONFLICT','Workspace changed after deletion review. Nothing was deleted.');capacity(row);const result={workspaceId:input.workspaceId,revision:nextRevision(row),updatedAt:new Date(now()).toISOString(),deleted:true};tx.put(input.workspaceId,{...result,snapshot:null,receipts:[...row.receipts,{id:input.mutationId,hash:retry.hash,result:copy(result)}]});return copy(result)});
  }
 };return Object.freeze(service);
}
/** Pure decision only; never reads storage, queues, transmits or applies data. */
export function reconcileDecision({binding,base,localHash,remote,online=true,approvedFirstUpload=false,hasUnappliedDraft=false}={}){
 if(typeof online!=='boolean'||typeof approvedFirstUpload!=='boolean'||typeof hasUnappliedDraft!=='boolean')fail('INVALID','Decision flags must be booleans.');
 if(!object(binding)||!id(binding.userId)||!id(binding.workspaceId))fail('ACCOUNT_REQUIRED','A reviewed account/workspace binding is required.');
 if(!object(base))fail('INVALID','Base revision and hash are required.');revision(base.revision);const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);if(!hash(base.hash)||!hash(localHash))fail('INVALID','Valid content hashes are required.');
 if(!online)return{kind:'offline',preserveLocal:true};
 if(remote===null){if(base.revision!==0)return{kind:'blocked',reason:'remote_missing',preserveLocal:true};return approvedFirstUpload?{kind:'push',expectedRevision:0}:{kind:'review',reason:'first_upload_requires_approval',preserveLocal:true}}
 if(!object(remote)||remote.userId!==binding.userId||remote.workspaceId!==binding.workspaceId)fail('WRONG_WORKSPACE','Never reconcile another account or workspace.');revision(remote.revision);if(typeof remote.deleted!=='boolean')fail('INVALID','Remote deletion state is required.');if(remote.deleted)return{kind:'blocked',reason:'remote_deleted',preserveLocal:true};if(!hash(remote.hash))fail('INVALID','Valid remote hash is required.');if(remote.revision<base.revision)return{kind:'blocked',reason:'remote_revision_regressed',preserveLocal:true};
 if(remote.revision===base.revision&&remote.hash!==base.hash)return{kind:'blocked',reason:'revision_content_mismatch',preserveLocal:true};
 if(localHash===remote.hash)return{kind:'noop',revision:remote.revision};
 if(localHash===base.hash&&!hasUnappliedDraft)return{kind:'pull',revision:remote.revision};
 if(remote.hash===base.hash)return{kind:'push',expectedRevision:remote.revision};
 return{kind:'conflict',baseRevision:base.revision,remoteRevision:remote.revision,preserveLocal:true,automaticMerge:false};
}
