import {createClient} from '@supabase/supabase-js';
import {PROJECT_URL,PUBLIC_KEY} from './config.js';
const KEY='memori-guest-v1', DB='memori-outbox-v1';
const sb=createClient(PROJECT_URL,PUBLIC_KEY,{auth:{storageKey:KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false},db:{retry:false}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const unwrap=({data,error})=>{if(error)throw error;return data};
let session,event,code,guest;
const quota=k=>event?.[k+'_limit'];
const idb=()=>new Promise((resolve,reject)=>{let req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore('memories',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
async function dbOp(mode,fn){let db=await idb();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('memories',mode);const request=fn(tx.objectStore('memories'));let result;request.onsuccess=()=>result=request.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Storage unavailable'));});}finally{db.close();}}
const pending=async()=>{if(!event||!session)return [];const all=await dbOp('readonly',s=>s.getAll());return all.filter(x=>x.event===event.id&&x.user===session.user.id);};
const remove=id=>dbOp('readwrite',s=>s.delete(id));
const save=x=>dbOp('readwrite',s=>s.put(x));
function safeGet(k){try{return localStorage.getItem(k)}catch{return null}}
function safeSet(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}}
async function getGuest(){
 guest=unwrap(await sb.from('guests').select('id,display_name,photo_count,note_count,tape_count').eq('event_id',event.id).eq('user_id',session.user.id).maybeSingle());return guest;
}
async function refresh(){event=unwrap(await sb.rpc('memori_lookup_event',{p_code:code}));await getGuest();return {event,guest};}
async function init(joinCode){
 if(!uuid.test(joinCode))throw Error('Invalid invitation');
 code=joinCode;
 const {data,error}=await sb.auth.getSession();if(error)throw error;
 session=data.session;
 if(!session){const r=unwrap(await sb.auth.signInAnonymously());session=r.session;}
 if(!session)throw Error('Guest session unavailable');
 const state=await refresh();safeSet('memori-last-event',code);return state;
}
async function join(name){
 unwrap(await sb.rpc('memori_join_event',{p_code:code,p_display_name:name.trim()}));
 return await getGuest();
}
function openForCollection(){const close=event?.collection_closes_at||event?.scheduled_reveal_at;return event?.status==='collecting'&&(!close||Date.parse(close)>Date.now());}
async function imageBlob(input){
 let source=input instanceof Blob?URL.createObjectURL(input):input;let im=new Image();
 try{await new Promise((ok,bad)=>{im.onload=ok;im.onerror=()=>bad(Error('Invalid photograph'));im.src=source;});
 if(!im.naturalWidth||!im.naturalHeight)throw Error('Invalid photograph');
 const canvas=document.createElement('canvas');let size=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight));
 let quality=.82;for(let i=0;i<10;i++){canvas.width=Math.max(1,Math.round(im.naturalWidth*size));canvas.height=Math.max(1,Math.round(im.naturalHeight*size));const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(im,0,0,canvas.width,canvas.height);const b=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',quality));if(b&&b.size<=400000)return b;quality=Math.max(.5,quality-.06);size*=.83;}
 throw Error('Photograph could not be compressed');
 }finally{if(input instanceof Blob)URL.revokeObjectURL(source);}
}
async function audioBlob(input){
 const Ctx=window.AudioContext||window.webkitAudioContext,Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(!Ctx||!Offline)throw Error('Audio conversion unavailable');
 const ctx=new Ctx();let decoded;
 try{decoded=await ctx.decodeAudioData(await input.arrayBuffer());}finally{await ctx.close().catch(()=>{});}
 const n=Math.min(Math.floor(decoded.duration*16000),Math.floor((event.tape_max_seconds||60)*16000));if(n<1)throw Error('Empty recording');
 const off=new Offline(1,n,16000),source=off.createBufferSource();source.buffer=decoded;source.connect(off.destination);source.start();
 const rendered=await off.startRendering(),pcm=rendered.getChannelData(0),v=new DataView(new ArrayBuffer(44+2*n));const tag=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))};
 tag(0,'RIFF');v.setUint32(4,36+2*n,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,2*n,true);
 for(let i=0;i<n;i++){let s=Math.max(-1,Math.min(1,pcm[i]));v.setInt16(44+2*i,s<0?s*32768:s*32767,true)}
 return new Blob([v.buffer],{type:'audio/wav'});
}
async function send(row){
 try{
  let current=unwrap(await sb.auth.getSession()).session;if(!current||current.user.id!==row.user)throw Error('Session unavailable');
  let response=await fetch(PROJECT_URL+'/functions/v1/memori-ingest',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+current.access_token,'Content-Type':row.blob.type,'x-memori-event':row.event,'x-memori-client':row.id,'x-memori-kind':row.kind},body:row.blob,signal:AbortSignal.timeout?AbortSignal.timeout(60000):undefined});
  if(response.status===401){const updated=unwrap(await sb.auth.refreshSession()).session;if(!updated||updated.user.id!==row.user)throw Error('Session unavailable');response=await fetch(PROJECT_URL+'/functions/v1/memori-ingest',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+updated.access_token,'Content-Type':row.blob.type,'x-memori-event':row.event,'x-memori-client':row.id,'x-memori-kind':row.kind},body:row.blob,signal:AbortSignal.timeout?AbortSignal.timeout(60000):undefined});}
  let result;try{result=await response.json();}catch{throw Error('Network interrupted');}
  if(response.ok&&result.status==='ready'){await remove(row.id);return {status:'saved',kind:row.kind,id:result.id};}
  if([400,403,409,413].includes(response.status)){await remove(row.id);return {status:'rejected',kind:row.kind,error:result.error||'Memory rejected'};}
  return {status:'queued',kind:row.kind};
 }catch{return {status:'queued',kind:row.kind};}
}
async function submit(kind,input){
 if(!guest||!openForCollection())throw Error('Collection closed');
 if((await pending()).length)throw Error('Retry your waiting memory first');
 let blob=kind==='photo'?await imageBlob(input):kind==='tape'?await audioBlob(input):new Blob([String(input).trim()],{type:'text/plain'});
 const row={id:crypto.randomUUID(),event:event.id,user:session.user.id,kind,blob,created:Date.now()};
 await save(row);return await send(row);
}
async function retry(){const rows=await pending();const results=[];for(const row of rows){const r=await send(row);results.push(r);if(r.status==='queued')break;}return results;}
const draftKey=()=>event&&session?'memori-note-'+event.id+'-'+session.user.id:null;
window.MemoriGuest={init,refresh,join,submit,retry,pending,openForCollection,quota,readDraft:()=>safeGet(draftKey()),writeDraft:v=>safeSet(draftKey(),v||null),lastEvent:()=>safeGet('memori-last-event')};
