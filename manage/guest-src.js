import {createClient} from '@supabase/supabase-js';
import {PROJECT_URL,PUBLIC_KEY} from './config.js';
const KEY='memori-guest-v1', DB='memori-outbox-v1', STATE_DB='memori-guest-state-v1', LAST_EVENT='memori-last-event';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const unwrap=({data,error})=>{if(error)throw error;return data};
let session,event,code,guest;
const quota=k=>event?.[k+'_limit'];
// Keep local backup best-effort: browser storage failures must never block online saves.
// ArrayBuffer records avoid browser-specific IndexedDB Blob serialization issues.
const inPage=new Map(),finished=new Set();
const report=(stage,error)=>console.warn('Memori guest:',stage,error?.name||'Error');
function clientId(){
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
 const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
 return h.replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');
}
const idb=(name=DB,store='memories')=>new Promise((resolve,reject)=>{
 let req,settled=false;const finish=(error,db)=>{if(settled){db?.close();return;}settled=true;clearTimeout(timer);error?reject(error):resolve(db)};
 const timer=setTimeout(()=>finish(Error('Storage timeout')),2500);
 try{req=indexedDB.open(name,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(store))req.result.createObjectStore(store,{keyPath:'id'});};req.onsuccess=()=>finish(null,req.result);req.onerror=()=>finish(req.error||Error('Storage unavailable'));req.onblocked=()=>finish(Error('Storage blocked'));}catch(error){finish(error);}
});
async function dbOp(mode,fn,name=DB,store='memories'){let db=await idb(name,store);try{return await new Promise((resolve,reject)=>{
 let tx,request,result;const timer=setTimeout(()=>{try{tx?.abort();}catch{}reject(Error('Storage timeout'));},3000);
 const fail=e=>{clearTimeout(timer);reject(e||Error('Storage unavailable'))};
 try{tx=db.transaction(store,mode);tx.oncomplete=()=>{clearTimeout(timer);resolve(result)};tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error);request=fn(tx.objectStore(store));request.onsuccess=()=>result=request.result;}catch(e){try{tx?.abort()}catch{}fail(e)}
 });}finally{db.close();}}
const blobOf=row=>row.blob instanceof Blob?row.blob:new Blob([row.bytes],{type:row.mime});
const readBytes=blob=>typeof blob.arrayBuffer==='function'?blob.arrayBuffer():new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsArrayBuffer(blob);});
const pending=async()=>{
 if(!event||!session)return [];
 const rows=new Map(inPage);
 try{for(const row of await dbOp('readonly',s=>s.getAll()))if(!rows.has(row.id))rows.set(row.id,{...row,durable:true});}catch(e){report('outbox-read',e);}
 return [...rows.values()].filter(x=>!finished.has(x.id)&&x.event===event.id&&x.user===session.user.id).sort((a,b)=>a.created-b.created);
};
async function remove(id){
 finished.add(id);inPage.delete(id);
 try{await dbOp('readwrite',s=>s.delete(id))}catch(e){report('outbox-cleanup',e);}
}
async function save(row){
 inPage.set(row.id,row);
 try{const {blob,durable,...rest}=row;const bytes=await readBytes(blob);
  await dbOp('readwrite',s=>s.put({...rest,bytes,mime:blob.type}));row.durable=true;
 }catch(e){report('outbox-write',e);}
}
// The private Supabase guest credential is stored only in this browser origin.
// Keep the previous localStorage key for existing guests, and mirror to IndexedDB.
// No names, invitation links or public guest IDs can grant access to a guest account.
function safeGet(k){try{return localStorage.getItem(k)}catch{return null}}
function safeSet(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);return safeGet(k)===v}catch{return false}}
function tabGet(k){try{return sessionStorage.getItem(k)}catch{return null}}
function tabSet(k,v){try{if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v);}catch{}}
const stateMemory=new Map(),mirrored=new Map();
const stateOp=(mode,fn)=>dbOp(mode,fn,STATE_DB,'state');
let authDurable=true;
async function mirrorState(k,v,force=false){
 if(!force&&mirrored.has(k)&&mirrored.get(k)===v)return true;
 try{await stateOp('readwrite',s=>s.put({id:k,value:v}));mirrored.set(k,v);return true;}catch(e){report('guest-state-write',e);return false;}
}
async function writeState(k,v){
 stateMemory.set(k,v);
 const local=safeSet(k,v);
 if(!local&&v!==null)safeSet(k,null); // Avoid leaving an older auth token as the primary copy.
 // A tombstone prevents a removed session from being resurrected from a stale backup.
 if(v===null){safeSet(k+':removed','1');tabSet(k+':removed','1');}else{safeSet(k+':removed',null);tabSet(k+':removed',null);}
 tabSet(k,v);
 const durable=await mirrorState(k,v,true);
 if(k===KEY)authDurable=local||durable;
 return local||durable;
}
async function readState(k){
 if(safeGet(k+':removed')==='1')return null;
 const local=safeGet(k);
 if(local!==null){stateMemory.set(k,local);tabSet(k+':removed',null);tabSet(k,local);await mirrorState(k,local);if(k===KEY)authDurable=true;return local;}
 // When Safari clears or denies localStorage, recover from the independent
 // IndexedDB copy before falling back to the current tab's memory.
 try{
  const row=await stateOp('readonly',s=>s.get(k));
  if(row){stateMemory.set(k,row.value);mirrored.set(k,row.value);if(row.value!==null){safeSet(k,row.value);tabSet(k+':removed',null);tabSet(k,row.value);}else tabSet(k,null);if(k===KEY)authDurable=true;return row.value;}
 }catch(e){report('guest-state-read',e);}
 if(tabGet(k+':removed')==='1')return null;
 const fallback=tabGet(k)??stateMemory.get(k)??null;
 if(fallback!==null){await writeState(k,fallback);return fallback;}
 return null;
}
const authStorage={
 getItem:k=>readState(k),
 setItem:(k,v)=>writeState(k,v).then(()=>{}),
 removeItem:k=>writeState(k,null).then(()=>{})
};
const sb=createClient(PROJECT_URL,PUBLIC_KEY,{auth:{storage:authStorage,storageKey:KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false},db:{retry:false}});
const guestMarker=()=> 'memori-joined:'+code;
const missingSession=()=>Object.assign(Error('Previous guest session could not be restored'),{code:'guest_session_lost'});
async function rememberGuest(){if(guest&&session)await writeState(guestMarker(),session.user.id);}
async function getGuest(){
 guest=unwrap(await sb.from('guests').select('id,display_name,photo_count,note_count,tape_count').eq('event_id',event.id).eq('user_id',session.user.id).maybeSingle());return guest;
}
async function refresh(){event=unwrap(await sb.rpc('memori_lookup_event',{p_code:code}));await getGuest();return {event,guest};}
async function init(joinCode){
 if(!uuid.test(joinCode))throw Error('Invalid invitation');
 code=joinCode;
 const remembered=await readState(guestMarker());
 const {data,error}=await sb.auth.getSession();if(error){if(remembered&&['session_not_found','refresh_token_not_found','refresh_token_already_used'].includes(error.code))throw missingSession();throw error;}
 session=data.session;
 if(remembered&&(!session||session.user.id!==remembered))throw missingSession();
 if(!session){const r=unwrap(await sb.auth.signInAnonymously());session=r.session;}
 if(!session)throw Error('Guest session unavailable');
 const state=await refresh();await writeState(LAST_EVENT,code);await rememberGuest();return state;
}
async function join(name){
 if(guest){await rememberGuest();return guest;}
 unwrap(await sb.rpc('memori_join_event',{p_code:code,p_display_name:name.trim()}));
 await getGuest();await rememberGuest();return guest;
}
function openForCollection(){const close=event?.collection_closes_at||event?.scheduled_reveal_at;return event?.status==='collecting'&&(!close||Date.parse(close)>Date.now());}
function albumOpen(){return event?.status==='revealed'&&Date.parse(event.guest_access_until)>Date.now();}
async function albums(){
 if(!guest||!albumOpen())return [];
 return unwrap(await sb.from('albums').select('id,aspect,media_bytes,duration_seconds').eq('event_id',event.id).eq('status','ready').order('aspect'));
}
async function albumUrl(id,download=false){
 if(!guest||!albumOpen()||!uuid.test(id))throw Error('Album unavailable.');
 const sessionNow=unwrap(await sb.auth.getSession()).session;if(!sessionNow||sessionNow.user.id!==session.user.id)throw Error('Session unavailable.');
 const response=await fetch(PROJECT_URL+'/functions/v1/memori-cinema',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+sessionNow.access_token,'x-memori-action':'url','x-memori-event':event.id,'x-memori-album':id,'x-memori-download':download?'1':'0'}});
 const data=await response.json();if(!response.ok||!data.url)throw Error('Video unavailable.');return data.url;
}
async function imageBlob(input){
 const isCanvas=input instanceof HTMLCanvasElement;
 let source=input instanceof Blob?URL.createObjectURL(input):input;let im=isCanvas?input:new Image();
 try{if(!isCanvas)await new Promise((ok,bad)=>{im.onload=ok;im.onerror=()=>bad(Error('Invalid photograph'));im.src=source;});
 const width=im.naturalWidth||im.width,height=im.naturalHeight||im.height;
 if(!width||!height)throw Error('Invalid photograph');
 // Preserve the camera frame and EXIF orientation as decoded by the browser. Encode only once.
 const canvas=document.createElement('canvas');let size=Math.min(1,1440/Math.max(width,height));
 let quality=.84;for(let i=0;i<10;i++){canvas.width=Math.max(1,Math.round(width*size));canvas.height=Math.max(1,Math.round(height*size));const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);const b=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',quality));if(b&&b.size<=400000)return b;if(i%2===0&&quality>.57)quality=Math.max(.56,quality-.09);else{size*=.85;quality=Math.min(.82,quality+.04);}}
 throw Error('Photograph could not be compressed');
 }finally{if(input instanceof Blob)URL.revokeObjectURL(source);}
}
async function audioBlob(input){
 const Ctx=window.AudioContext||window.webkitAudioContext,Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(!Ctx||!Offline)throw Error('Audio conversion unavailable');
 const ctx=new Ctx();let decoded;
 try{decoded=await ctx.decodeAudioData(await readBytes(input));}finally{await ctx.close().catch(()=>{});}
 const n=Math.min(Math.floor(decoded.duration*16000),Math.floor((event.tape_max_seconds||60)*16000));if(n<1)throw Error('Empty recording');
 const off=new Offline(1,n,16000),source=off.createBufferSource();source.buffer=decoded;source.connect(off.destination);source.start();
 const rendered=await off.startRendering(),pcm=rendered.getChannelData(0),v=new DataView(new ArrayBuffer(44+2*n));const tag=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))};
 tag(0,'RIFF');v.setUint32(4,36+2*n,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,2*n,true);
 for(let i=0;i<n;i++){let s=Math.max(-1,Math.min(1,pcm[i]));v.setInt16(44+2*i,s<0?s*32768:s*32767,true)}
 return new Blob([v.buffer],{type:'audio/wav'});
}
async function send(row){
 const queued=()=>({status:'queued',kind:row.kind,durable:!!row.durable});
 try{
  const blob=blobOf(row);
  let current=unwrap(await sb.auth.getSession()).session;if(!current||current.user.id!==row.user)throw Error('Session unavailable');
  let response=await fetch(PROJECT_URL+'/functions/v1/memori-ingest',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+current.access_token,'Content-Type':blob.type,'x-memori-event':row.event,'x-memori-client':row.id,'x-memori-kind':row.kind},body:blob,signal:typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(60000):undefined});
  if(response.status===401){const updated=unwrap(await sb.auth.refreshSession()).session;if(!updated||updated.user.id!==row.user)throw Error('Session unavailable');response=await fetch(PROJECT_URL+'/functions/v1/memori-ingest',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+updated.access_token,'Content-Type':blob.type,'x-memori-event':row.event,'x-memori-client':row.id,'x-memori-kind':row.kind},body:blob,signal:typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(60000):undefined});}
  let result;try{result=await response.json();}catch{throw Error('Network interrupted');}
  if(response.ok&&result.status==='ready'){await remove(row.id);return {status:'saved',kind:row.kind,id:result.id};}
  if([400,403,409,413].includes(response.status)){await remove(row.id);return {status:'rejected',kind:row.kind,error:result.error||'Memory rejected'};}
  return queued();
 }catch(e){report('upload',e);return queued();}
}
async function submit(kind,input){
 if(!guest||!openForCollection())throw Error('Collection closed');
 if((await pending()).length)throw Error('Retry your waiting memory first');
 let blob;try{blob=kind==='photo'?await imageBlob(input):kind==='tape'?await audioBlob(input):new Blob([String(input).trim()],{type:'text/plain'});}catch(e){report('prepare-'+kind,e);const error=Error('Memory preparation failed');error.code='prepare';throw error;}
 const row={id:clientId(),event:event.id,user:session.user.id,kind,blob,created:Date.now(),durable:false};
 await save(row);return await send(row);
}
async function retry(){const rows=await pending();const results=[];for(const row of rows){inPage.set(row.id,row);const r=await send(row);results.push(r);if(r.status==='queued')break;}return results;}
// Read only this authenticated guest's verified photos through existing RLS.
async function photos(offset=0,limit=24){
 if(!event||!guest||!session)return [];
 return unwrap(await sb.from('contributions').select('id,media_key,created_at').eq('event_id',event.id).eq('guest_id',guest.id).eq('kind','photo').eq('status','ready').order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+limit-1));
}
async function photoBlob(photo){
 if(!event||!guest||!uuid.test(photo?.id)||photo.media_key!==event.id+'/contributions/'+photo.id)throw Error('Photo unavailable');
 return unwrap(await sb.storage.from('memori-media').download(photo.media_key));
}
const cleanupKey=()=>event&&session?'memori-photo-cleanup:'+event.id+':'+session.user.id:null;
function cleanupIds(){try{return (JSON.parse(safeGet(cleanupKey())||'[]')).filter(id=>uuid.test(id)).slice(0,100)}catch{return []}}
function setCleanup(id,waiting){const ids=new Set(cleanupIds());waiting?ids.add(id):ids.delete(id);safeSet(cleanupKey(),JSON.stringify([...ids].slice(0,100)))}
async function removePhoto(id){
 if(!event||!guest||!uuid.test(id))throw Error('Photo unavailable');
 let current=unwrap(await sb.auth.getSession()).session;if(!current||current.user.id!==session.user.id)throw Error('Session unavailable');
 let last=null;
 for(let i=0;i<3;i++){
  try{
   const response=await fetch(PROJECT_URL+'/functions/v1/memori-photo',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+current.access_token,'x-memori-event':event.id,'x-memori-photo':id},signal:typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(20000):undefined});
   if(response.status===401&&i===0){current=unwrap(await sb.auth.refreshSession()).session;if(!current||current.user.id!==session.user.id)throw Error('Session unavailable');continue;}
   const result=await response.json();
   if(result.status==='removed'){last=result;if(result.cleanup==='complete'){setCleanup(id,false);return result;}setCleanup(id,true);}
   if(response.status<500&&result.status!=='removed'){setCleanup(id,false);throw Object.assign(Error('Photo cannot be removed'),{permanent:true});}
  }catch(e){if(e.permanent)throw e;report('photo-removal',e);}
 }
 if(last)return last;
 // If no response confirmed the removal, let the guest retry explicitly.
 throw Error('Removal interrupted');
}
let cleaning=false;
async function retryPhotoCleanup(){
 if(cleaning||!navigator.onLine)return;
 cleaning=true;try{for(const id of cleanupIds().slice(0,2)){try{await removePhoto(id)}catch{}}}finally{cleaning=false;}
}
const draftKey=()=>event&&session?'memori-note-'+event.id+'-'+session.user.id:null;
window.MemoriGuest={init,refresh,join,albumOpen,albums,albumUrl,submit,retry,pending,openForCollection,quota,photos,photoBlob,removePhoto,retryPhotoCleanup,readDraft:()=>safeGet(draftKey()),writeDraft:v=>safeSet(draftKey(),v||null),lastEvent:()=>safeGet(LAST_EVENT)||tabGet(LAST_EVENT),restoreLastEvent:()=>readState(LAST_EVENT),sessionDurable:()=>authDurable};
