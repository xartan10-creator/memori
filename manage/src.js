import { createClient } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import { PROJECT_URL, PUBLIC_KEY } from './config.js';
import { requestJSON } from './network.js';
import { capacityEstimate, MEDIA_BUDGET, MONTHLY_UNCACHED, VIDEO_MAX } from './capacity.js';

const cinemaParams=new URLSearchParams(location.search), cinemaMode=!document.body.dataset.mode&&cinemaParams.has('cinemaEvent');
const requestedMode=cinemaParams.get('manager');
const mode=document.body.dataset.mode||(requestedMode==='organizer'?'organizer':'admin'), admin=mode==='admin';
const app=document.querySelector('#app'), logout=document.querySelector('#logout'), account=document.querySelector('#account');
// Keep management sessions in their tab; only short-lived PKCE verifier slots
// need cross-tab storage so a mail app can open the callback in the same browser.
const vault=key=>!admin&&key.endsWith('-code-verifier')?localStorage:sessionStorage;
const authStorage={getItem:key=>vault(key).getItem(key),setItem:(key,value)=>vault(key).setItem(key,value),removeItem:key=>vault(key).removeItem(key)};
const client=createClient(PROJECT_URL,PUBLIC_KEY,{auth:{storage:authStorage,storageKey:'memori-management-'+mode,flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:!cinemaMode},db:{retry:false}});
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate=v=>v?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(v)):'Not scheduled';
const dateOnly=v=>v?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z')):'';
const statusLabel=v=>({upcoming:'Upcoming',collecting:'Collecting',preparing:'Preparing',revealed:'Revealed',archived:'Archived'}[v]||v);
const bytes=v=>{let n=Number(v||0),i=0;while(n>=1000&&i<3){n/=1000;i++}return n.toLocaleString(undefined,{maximumFractionDigits:i?1:0})+' '+['B','KB','MB','GB'][i]};
const localTime=v=>{if(!v)return '';const d=new Date(v);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const humanError=e=>e?.message||'The request could not be completed. Please try again.';
const unwrap=({data,error})=>{if(error)throw error;return data;};
const rpc=async(name,args)=>unwrap(await client.rpc(name,args));
async function cinemaRequest(action,event,extra={},body){
 const session=unwrap(await client.auth.getSession()).session;if(!session)throw Error('Sign in again.');
 const {response:res,data:result}=await requestJSON(PROJECT_URL+'/functions/v1/memori-cinema',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+session.access_token,'x-memori-action':action,'x-memori-event':event,...extra},body},action==='verify'?150000:30000);
 if(!result)throw Error('Cinema service unavailable. Retry.');
 if(!res.ok)throw Object.assign(Error(result.error||'Cinema request failed.'),{status:res.status,result});return result;
}
async function portraitJPEG(file){
 const url=URL.createObjectURL(file),im=new Image();
 try{await new Promise((ok,bad)=>{im.onload=ok;im.onerror=()=>bad(Error('Choose a compatible image.'));im.src=url;});
 const canvas=document.createElement('canvas');let scale=Math.min(1,1440/Math.max(im.naturalWidth,im.naturalHeight)),quality=.88;
 for(let i=0;i<12;i++){canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));const g=canvas.getContext('2d');g.fillStyle='white';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(im,0,0,canvas.width,canvas.height);const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',quality));if(blob&&blob.size<=400000)return blob;if(quality>.57)quality-=.08;else{scale*=.84;quality=.76;}}
 throw Error('Unable to compress portrait.');
 }finally{URL.revokeObjectURL(url);}
}
async function videoLink(event,album,download=false){return (await cinemaRequest('url',event,{'x-memori-album':album,'x-memori-download':download?'1':'0'})).url;}
async function viewVideo(event,album){
 closeMemoryViewer();const dialog=document.createElement('dialog');viewer=dialog;dialog.innerHTML='<div class="stack"><div class="row between"><h2>Verified cinematic video</h2><button id="close-video">Close</button></div><p id="video-loading" class="muted">Opening private video…</p><video controls playsinline preload="metadata" class="verified-video" hidden></video><div class="row"><button id="video-full" disabled>Full screen</button><button id="video-download" disabled>Download MP4</button></div></div>';
 document.body.append(dialog);const v=dialog.querySelector('video'),status=dialog.querySelector('#video-loading');dialog.onclose=()=>{v.pause();v.removeAttribute('src');v.load();dialog.remove();if(viewer===dialog)viewer=null;};dialog.querySelector('#close-video').onclick=()=>dialog.close();dialog.showModal();
 try{v.src=await videoLink(event,album);if(!dialog.open)return;v.hidden=false;status.hidden=true;dialog.querySelector('#video-full').disabled=false;dialog.querySelector('#video-download').disabled=false;dialog.querySelector('#video-full').onclick=async()=>{try{if(v.requestFullscreen)await v.requestFullscreen();else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();}catch{status.hidden=false;status.textContent='Fullscreen unavailable on this browser.';}};dialog.querySelector('#video-download').onclick=async()=>{try{location.href=await videoLink(event,album,true);}catch(e){status.hidden=false;status.textContent=humanError(e);}};v.onerror=()=>{status.hidden=false;status.textContent='Playback interrupted. Close and reopen the video to retry.';};}
 catch(e){if(dialog.open){status.hidden=false;status.textContent=humanError(e);}}
}
const PAGE=100;
async function all(make){const rows=[];for(let off=0;;off+=PAGE){const part=unwrap(await make().range(off,off+PAGE-1));rows.push(...part);if(part.length<PAGE)return rows;}}
let eventView='active';
const visibleEvents=()=>admin?events.filter(e=>(e.status==='archived')===(eventView==='archived')):events;
let user=null,events=[],selected=cinemaMode?null:cinemaParams.get('event'),tab=cinemaParams.get('tab')==='reveal'?'reveal':'overview',refreshTimer=null,generation=0,busy=false,refreshBusy=false,detailData=null;
function stop(){clearInterval(refreshTimer);refreshTimer=null;generation++;user=null;events=[];eventView='active';selected=null;detailData=null;account.textContent='';logout.hidden=true;}
function login(message=''){
 stop();app.innerHTML='<section class="login"><div class="stack"><span class="role">'+(admin?'Private administrator':'Event organizer')+'</span><h1>'+ (admin?'Welcome back.':'Your event, beautifully managed.') +'</h1><p class="muted">'+(admin?'Sign in to manage Memori events.':'Enter your assigned email to receive a secure sign-in link.')+'</p></div><form id="login-form" class="stack"><label>Email address<input type="email" id="login-email" autocomplete="email" required></label>'+(admin?'<label>Password<input type="password" id="login-password" autocomplete="current-password" required></label>':'')+'<button class="primary" type="submit">'+(admin?'Sign in':'Send sign-in link')+'</button></form><p id="login-message" class="notice" role="status" hidden></p>'+(!admin?'<small>Open the link in the same browser you use to request it. Only assigned, verified accounts can manage an event.</small>':'<small>Access is restricted to authorized Memori administrators.</small>')+'</section>';
 if(message)loginMsg(message,true);
 $('login-form').onsubmit=async ev=>{ev.preventDefault();const form=ev.currentTarget,btn=form.querySelector('button'),email=$('login-email').value.trim().toLowerCase();btn.disabled=true;try{
 if(admin){const password=$('login-password').value;const {error}=await client.auth.signInWithPassword({email,password});$('login-password').value='';if(error)throw error;await authenticate();}
 else{const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:new URL('./',location.href).href,shouldCreateUser:true}});if(error)throw error;loginMsg('If your address is eligible, check your email for a sign-in link. Open it in this browser.');}
 }catch(e){loginMsg(humanError(e),true)}finally{btn.disabled=false;}};
}
function loginMsg(message,error=false){const el=$('login-message');if(!el)return;el.hidden=false;el.textContent=message;el.classList.toggle('error',error);}
async function authenticate(){
 try{
  const {data:{session},error}=await client.auth.getSession();if(error)throw error;
  if(!session){login();return;}
  const authenticated=unwrap(await client.auth.getUser()).user;
  if(!authenticated||authenticated.is_anonymous||!authenticated.email_confirmed_at)throw Error('A verified email account is required.');
  if(admin){const row=unwrap(await client.from('admins').select('user_id').eq('user_id',authenticated.id).maybeSingle());if(!row)throw Error('This account is not a Memori administrator.');}
  user=authenticated;account.textContent=user.email;logout.hidden=false;
  app.innerHTML='<div class="wrap stack"><div class="row between"><div><span class="role">'+(admin?'Memori administration':'Organizer dashboard')+'</span><h1>'+(admin?'Events':'Your events')+'</h1><p class="muted" id="event-summary">Loading events…</p></div>'+(admin?'<button id="create" class="primary">+ New event</button>':'')+'</div><p class="notice" id="message" role="status" hidden></p><div class="layout"><aside class="stack"><div class="row between"><h3>'+(admin?'Events':'Assigned events')+'</h3><button id="reload">Refresh</button></div>'+(admin?'<nav class="tabs event-filters" aria-label="Event list"><button id="active-events" aria-pressed="true">Active</button><button id="archived-events" aria-pressed="false">Archived</button></nav>':'')+'<div id="events" class="events"></div></aside><section id="detail" class="detail"></section></div><p class="foot">Memori V1.3.3 · Test release</p></div>';
  if(admin){$('create').onclick=createEvent;$('active-events').onclick=()=>switchEventView('active');$('archived-events').onclick=()=>switchEventView('archived');}
  $('reload').onclick=()=>refresh(true);
  await refresh(true);
  refreshTimer=setInterval(()=>{if(!document.hidden&&!busy)refresh(false)},15000);
 }catch(e){await client.auth.signOut({scope:'local'}).catch(()=>{});login(humanError(e));}
}
if(logout)logout.onclick=async()=>{closeMemoryViewer();stop();await client.auth.signOut({scope:'local'});login();};
client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'&&user)setTimeout(()=>login('Your session has ended. Please sign in again.'),0);});
function msg(text,error=false){const el=$('message');if(el){el.hidden=!text;el.textContent=text;el.classList.toggle('error',error);}}
function notice(text,error=false){return '<p class="notice'+(error?' error':'')+'">'+esc(text)+'</p>';}
async function getEvents(){
 if(admin)return all(()=>client.from('events').select('*').order('event_date',{ascending:false}).order('id'));
 const assignments=await all(()=>client.from('organizers').select('event_id').eq('email',user.email.toLowerCase()).order('event_id'));
 if(!assignments.length)return [];
 const result=[];
 for(let i=0;i<assignments.length;i+=50){const ids=assignments.slice(i,i+50).map(a=>a.event_id);result.push(...unwrap(await client.from('events').select('*').in('id',ids)));}
 return result.sort((a,b)=>b.event_date.localeCompare(a.event_date)||a.id.localeCompare(b.id));
}
async function refresh(full=false){
 if(!user||busy)return;if(refreshBusy){if(full)setTimeout(()=>refresh(true),500);return;}const token=generation;refreshBusy=true;
 try{
  if(admin){const role=unwrap(await client.from('admins').select('user_id').eq('user_id',user.id).maybeSingle());if(!role){stop();await client.auth.signOut({scope:'local'});login('Your administrator access was removed.');return;}}
  const next=await getEvents();if(token!==generation||!user)return;const old=selected;
  events=next;if(!visibleEvents().some(e=>e.id===selected)){closeMemoryViewer();selected=visibleEvents()[0]?.id||null;memoryPage=0;memoryFilter='all';tab='overview';}
  $('event-summary').textContent=events.length+' '+(events.length===1?'event':'events')+' · '+events.filter(e=>e.status==='collecting').length+' collecting';
  drawList();
  if(!selected){$('detail').innerHTML='<div class="panel empty stack"><h2>'+ (admin?(eventView==='archived'?'No archived events':events.length?'No active events':'Create your first event'):'No assigned events')+'</h2><p class="muted">'+(admin?(eventView==='archived'?'Archived events and their memories are preserved here until you choose to delete them.':'Create an event to configure its invitation, guest limits and reveal schedule.'):'Ask the Memori administrator to assign your verified email to an event. Your event will appear here automatically.')+'</p></div>';detailData=null;}
  else await fetchDetail(full||old!==selected||!detailData,token);
 }catch(e){if(token===generation)msg('Unable to refresh: '+humanError(e),true);}
 finally{refreshBusy=false;}
}
function switchEventView(view){
 if(busy||eventView===view)return;eventView=view;closeMemoryViewer();selected=null;detailData=null;tab='overview';generation++;drawList();refresh(true);
}
function drawList(){
 if(admin){for(const [id,view] of [['active-events','active'],['archived-events','archived']]){const b=$(id);b.classList.toggle('active',view===eventView);b.setAttribute('aria-pressed',String(view===eventView));b.textContent=(view==='active'?'Active':'Archived')+' ('+events.filter(e=>(e.status==='archived')===(view==='archived')).length+')';}}
 $('events').innerHTML=visibleEvents().map(e=>'<button class="event '+(selected===e.id?'selected':'')+'" data-event="'+esc(e.id)+'"><strong>'+esc(e.title)+'</strong><small>'+esc(dateOnly(e.event_date))+'</small><span class="badge">'+esc(e.purge_requested_at?'Deletion pending':statusLabel(e.status))+'</span></button>').join('');
 $('events').querySelectorAll('button').forEach(b=>b.onclick=async()=>{if(busy)return;closeMemoryViewer();selected=b.dataset.event;tab='overview';detailData=null;memoryPage=0;memoryFilter='all';generation++;drawList();$('detail').innerHTML=notice('Loading event…');try{await fetchDetail(true,generation)}catch(e){msg(humanError(e),true);}});
}
async function fetchDetail(full,token=generation){
 const e=events.find(x=>x.id===selected);if(!e)return;const id=e.id;
 const stats=await rpc('memori_manage_stats',{p_event:id});
 if(token!==generation||selected!==id||!user)return;
 if(!full&&detailData?.event.id===id){const changed=JSON.stringify(detailData.stats)!==JSON.stringify(stats),videoChanged=detailData.stats.album_bytes!==stats.album_bytes||detailData.stats.reveal_ready!==stats.reveal_ready||detailData.event.status!==e.status;detailData.event=e;detailData.stats=stats;if(tab==='reveal'&&videoChanged){await fetchDetail(true,token);return;}updateLive();if(changed&&tab==='memories')loadMemories(id);return;}
 const [settings,organizers,albums,cinema]=await Promise.all([
  client.from('event_settings').select('*').eq('event_id',id).single().then(unwrap),
  admin?all(()=>client.from('organizers').select('id,email,created_at').eq('event_id',id).order('email')):Promise.resolve([]),
  client.from('albums').select('id,kind,aspect,status,media_bytes,duration_seconds,verified_at').eq('event_id',id).order('kind').then(unwrap),
  client.from('event_cinema_settings').select('finale_style,finale_photo_id,portrait_key').eq('event_id',id).maybeSingle().then(unwrap)
 ]);
 if(token!==generation||selected!==id||!user)return;
 detailData={event:e,stats,settings,organizers,albums,cinema};drawDetail();
}
function statHTML(s){return [['Guests',s.guests],['Contributors',s.contributors],['Photos',s.photos],['Notes',s.notes],['Tapes',s.tapes]].map(([k,v])=>'<div class="stat"><strong>'+esc(Number(v||0).toLocaleString())+'</strong><span>'+k+'</span></div>').join('');}
function updateLive(){
 const {event:e,stats:s}=detailData;
 if($('detail-title'))$('detail-title').textContent=e.title;
 if($('detail-status'))$('detail-status').textContent=e.purge_requested_at?'Deletion pending':statusLabel(e.status);
 if($('stats'))$('stats').innerHTML=statHTML(s);
 if($('stored'))$('stored').textContent=bytes(Number(s.contribution_bytes)+Number(s.album_bytes));
 if($('capacity-guests'))updateCapacity();
 if($('pending'))$('pending').textContent=s.pending+' pending · '+s.failed+' failed · '+s.removed+' removed';
 if($('last-sync'))$('last-sync').textContent='Updated '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
 if($('cinema-preview'))$('cinema-preview').disabled=!(s.photos+s.notes+s.tapes);
 if($('cinema-projector'))$('cinema-projector').disabled=!(s.photos+s.notes+s.tapes);
 document.querySelectorAll('[data-generate]').forEach(b=>b.disabled=e.status!=='preparing'||!s.contributors||!!s.pending||!!s.failed);
 if($('reveal-state'))$('reveal-state').textContent=s.reveal_ready?'Both cinematic videos are verified and ready.':'Waiting for verified memories and both cinematic videos.';
 if($('reveal-now'))$('reveal-now').disabled=e.status!=='preparing'||!s.reveal_ready;
 if($('start-now'))$('start-now').disabled=e.status!=='upcoming';
 if($('prepare-now'))$('prepare-now').disabled=e.status!=='collecting';
}
function drawDetail(){
 if(!detailData)return;const {event:e,stats:s}=detailData;
 const tabs=[['overview','Overview'],['invite','Invitation'],['memories','Memories'],['reveal','Reveal'],...(admin?[['settings','Settings'],['organizers','Organizers']]:[])];
 $('detail').innerHTML='<div class="stack"><div class="row between"><div><h2 id="detail-title">'+esc(e.title)+'</h2><p class="muted">'+esc(dateOnly(e.event_date))+' · '+esc(e.event_type)+'</p></div><span class="badge" id="detail-status">'+esc(e.purge_requested_at?'Deletion pending':statusLabel(e.status))+'</span></div><div id="stats" class="stats">'+statHTML(s)+'</div><div class="row between"><small id="last-sync" aria-live="polite"></small><small>Ready contributions only</small></div><nav class="tabs" aria-label="Event management">'+tabs.map(([k,label])=>'<button data-tab="'+k+'" class="'+(tab===k?'active':'')+'" aria-pressed="'+(tab===k)+'">'+label+'</button>').join('')+'</nav><div id="pane" class="stack"></div></div>';
 $('detail').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(busy)return;tab=b.dataset.tab;drawDetail()});
 if(tab==='overview')overview();
 if(tab==='invite')invitation();
 if(tab==='memories')memories();
 if(tab==='reveal')reveal();
 if(tab==='settings')settings();
 if(tab==='organizers')organizers();
 updateLive();
}
function overview(){
 const {event:e,settings:s}=detailData;
 $('pane').innerHTML='<div class="panel stack"><h2>Collection</h2><p class="muted">The guest count includes registered attendees. Contributors have at least one verified memory.</p><div class="grid3"><div><small>Photos per guest</small><h2>'+esc(s.photo_limit??'Unlimited')+'</h2></div><div><small>Notes per guest</small><h2>'+esc(s.note_limit??'Unlimited')+'</h2></div><div><small>Tapes per guest</small><h2>'+esc(s.tape_limit??'Unlimited')+'</h2></div></div><div class="divider"><strong id="pending"></strong></div><div class="row"><button id="start-now" class="primary">Start collection</button><button id="prepare-now">Close collection</button></div></div><div class="panel stack"><h2>Recorded media</h2><div class="row between"><h1 id="stored">—</h1><small>Contribution and album bytes</small></div><p class="muted">This event’s recorded and reserved media, including retained removed media. The 800 MB collection and video budget is shared across all events. This is not a provider usage meter.</p><details class="divider"><summary>Plan event capacity</summary><div class="stack capacity"><label>Expected contributing guests<input id="capacity-guests" type="number" min="0" max="100000" step="1" value="'+esc(Math.max(100,Number(detailData.stats.guests||0)))+'"></label><p class="muted">Worst case: everyone uses their full photo and voice allowance and both videos need 45 MB each. Check your actual project usage before accepting guests.</p><div id="capacity-output" aria-live="polite"></div></div></details></div><div class="panel stack"><h2>Reveal schedule</h2><p>Collection closes: '+esc(fmtDate(e.collection_closes_at))+'</p><p>Album reveal: '+esc(fmtDate(e.scheduled_reveal_at))+'</p>'+(e.guest_access_until?'<p>Guest access ends: '+esc(fmtDate(e.guest_access_until))+'</p>':'')+'</div>';
 $('capacity-guests').oninput=updateCapacity;updateCapacity();
 $('start-now').onclick=()=>transition('start','Start accepting memories for this event?');
 $('prepare-now').onclick=()=>transition('prepare','Close guest contributions and enter preparation? This cannot be undone from the dashboard.');
}
function updateCapacity(){
 const field=$('capacity-guests'),box=$('capacity-output');if(!field||!box||!detailData)return;
 const s=detailData.settings,phone=detailData.albums.find(a=>a.aspect==='portrait'&&a.status==='ready');
 const n=field.value===''?NaN:Number(field.value),p=capacityEstimate(s,n,phone?.media_bytes||VIDEO_MAX);
 if(!p){box.textContent='Enter a whole number of guests.';return;}
 const fmt=value=>value===null?'No finite estimate':bytes(value);
 const rows=[['Maximum media + both films',fmt(p.total)],['One phone viewing per guest',bytes(p.filmTraffic)],['One viewing + one download per guest',bytes(p.playAndDownload)]];
 box.innerHTML='<div class="stack">'+rows.map(([label,value])=>'<div class="row between line"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join('')+
 '<p class="muted">Free-plan planning limits: '+bytes(MEDIA_BUDGET)+' shared media budget; '+bytes(MONTHLY_UNCACHED)+' monthly uncached traffic. Signed videos and other requests also use transfer. Estimates exclude other events, repeated plays and database use.</p>'+
 (p.exceedsStorage?notice(p.total===null?'Unlimited media limits make the storage requirement unpredictable. Set a finite allowance.':'This event alone could exceed the shared media budget. Reduce guest limits or arrange capacity before collection.',true):'')+
 (p.exceedsTransfer?notice('A viewing and download per guest could exceed the monthly uncached allowance. Plan delivery before revealing.',true):'')+'</div>';
}
function invitation(){
 const url=new URL('../invite/',location.href);url.searchParams.set('event',detailData.event.join_code);const target=url.href;
 $('pane').innerHTML='<div class="panel stack"><h2>Guest invitation</h2><p class="muted">Share this unique link only with intended guests.</p><img class="qr" id="qr" alt="Event invitation QR code"><label>Event link<input id="invite-url" readonly value="'+esc(target)+'"></label><div class="row"><button id="copy" class="primary">Copy link</button><a id="download-qr" class="button" download="memori-invitation.png" hidden>Download QR</a></div><p class="notice">Guest collection is connected for development testing. Do not distribute to real guests until the full album workflow and anti-abuse controls are verified.</p></div>';
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(target);msg('Invitation link copied.')}catch{$('invite-url').select();msg('Select and copy the invitation link.');}};
 const im=$('qr'),download=$('download-qr');
 QRCode.toDataURL(target,{width:720,margin:4,errorCorrectionLevel:'M'}).then(data=>{im.src=data;download.href=data;download.hidden=false}).catch(()=>msg('Could not generate QR. Copy the event link instead.',true));
}
let memoryFilter='all',memoryPage=0,viewer=null;
function closeMemoryViewer(){if(viewer){viewer.close();viewer=null}}
function memories(){
 const id=detailData.event.id;
 $('pane').innerHTML='<div class="panel stack"><div class="row between"><h2>Memories</h2><button id="memory-refresh">Refresh</button></div><div class="row" id="memory-filters">'+[['all','All'],['photo','Photos'],['note','Notes'],['tape','Tapes']].map(([k,l])=>'<button data-kind="'+k+'" aria-pressed="'+(k===memoryFilter)+'">'+l+'</button>').join('')+'</div><div id="memory-list" class="stack" aria-live="polite">'+notice('Loading memories…')+'</div><div class="row between"><button id="memory-prev">Previous</button><small id="memory-page"></small><button id="memory-next">Next</button></div></div>';
 $('memory-refresh').onclick=()=>loadMemories(id);
 $('memory-prev').onclick=()=>{if(memoryPage>0){memoryPage--;loadMemories(id)}};
 $('memory-next').onclick=()=>{memoryPage++;loadMemories(id)};
 $('memory-filters').querySelectorAll('button').forEach(b=>b.onclick=()=>{memoryFilter=b.dataset.kind;memoryPage=0;memories()});
 loadMemories(id);
}
let memoryLoad=0;
async function loadMemories(id){
 const token=++memoryLoad, list=$('memory-list');if(!list||selected!==id||tab!=='memories')return;
 try{
 const pageSize=30;let q=client.from('contributions').select('id,kind,status,note_payload,media_key,media_bytes,duration_seconds,created_at,guest_id,guests(display_name)',{count:'exact'}).eq('event_id',id).neq('status','removed').order('created_at',{ascending:false}).order('id');
 if(memoryFilter!=='all')q=q.eq('kind',memoryFilter);
 const {data,error,count}=await q.range(memoryPage*pageSize,memoryPage*pageSize+pageSize-1);if(error)throw error;
 if(token!==memoryLoad||!list.isConnected||selected!==id||tab!=='memories')return;
 if(!data.length&&memoryPage){memoryPage=0;loadMemories(id);return;}
 list.innerHTML=data.length?data.map(m=>'<div class="row between line"><div><strong>'+esc(m.guests?.display_name||'Guest')+'</strong><p class="muted">'+esc({photo:'Photo',note:'Note',tape:'Tape'}[m.kind])+' · '+esc(m.status)+' · '+esc(fmtDate(m.created_at))+'</p></div><div class="row">'+(m.status==='ready'?'<button data-view="'+esc(m.id)+'">View</button>':'')+'<button class="danger" data-remove="'+esc(m.id)+'" '+(!['collecting','preparing'].includes(detailData.event.status)?'disabled':'')+'>Remove</button></div></div>').join(''):'<p class="muted">No memories yet.</p>';
 $('memory-page').textContent='Page '+(memoryPage+1)+' · '+Number(count||0)+' memories';$('memory-prev').disabled=memoryPage===0;$('memory-next').disabled=(memoryPage+1)*pageSize>=Number(count||0);
 list.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewMemory(data.find(m=>m.id===b.dataset.view),id));
 list.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove this memory from the album?'))return;await mutate(()=>rpc('memori_moderate_contribution',{p_event:id,p_contribution:b.dataset.remove,p_remove:true,p_pinned:false}),'Memory removed.');});
 }catch(e){if(token===memoryLoad&&list.isConnected)list.innerHTML=notice(humanError(e),true);}
}
async function viewMemory(m,id){
 if(!m||m.status!=='ready'||selected!==id)return;closeMemoryViewer();
 const dialog=document.createElement('dialog');viewer=dialog;
 dialog.innerHTML='<div class="stack"><div class="row between"><h2>'+esc(m.guests?.display_name||'Guest')+'</h2><button id="close-memory">Close</button></div><div id="memory-content" class="stack"><p class="muted">Loading…</p></div></div>';
 document.body.append(dialog);let objectUrl;dialog.onclose=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);dialog.remove();if(viewer===dialog)viewer=null};dialog.querySelector('#close-memory').onclick=()=>dialog.close();dialog.showModal();
 const box=dialog.querySelector('#memory-content');
 if(m.kind==='note'){box.replaceChildren();const paper=document.createElement('p');paper.className='memory-note';paper.textContent=m.note_payload?.text||'';box.append(paper);return;}
 try{
  const blob=unwrap(await client.storage.from('memori-media').download(m.media_key));if(!dialog.open)return;
  objectUrl=URL.createObjectURL(blob);const media=document.createElement(m.kind==='photo'?'img':'audio');media.src=objectUrl;if(m.kind==='photo'){media.alt='Photograph contributed by '+(m.guests?.display_name||'Guest');media.className='memory-photo';}else{media.controls=true;media.preload='metadata';}box.replaceChildren(media);
 }catch(e){if(dialog.open)box.innerHTML=notice(humanError(e),true);}
}
function reveal(){
 const {event:e,stats:s,albums}=detailData;const locked=['revealed','archived'].includes(e.status);
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 $('pane').innerHTML='<div class="panel stack"><h2>Automatic reveal</h2><p class="muted">Set times in this device’s time zone ('+esc(zone)+'). Collection closes at the selected time, or at reveal time if no close time is set. The scheduler waits until the album is ready.</p><form id="schedule" class="stack"><div class="grid"><label>Close collection<input type="datetime-local" id="close" value="'+esc(localTime(e.collection_closes_at))+'" '+(locked?'disabled':'')+'></label><label>Reveal time<input type="datetime-local" id="when" value="'+esc(localTime(e.scheduled_reveal_at))+'" '+(locked?'disabled':'')+'></label></div><div class="row"><button class="primary" '+(locked?'disabled':'')+'>Save schedule</button><button type="button" id="clear-schedule" '+(locked?'disabled':'')+'>Clear schedule</button></div></form></div><div class="panel stack"><h2>Manual reveal</h2><p id="reveal-state" class="muted"></p><div class="stack">'+(['highlight · landscape','complete · portrait'].map((label,i)=>{const a=albums.find(x=>x.kind===(i?'complete':'highlight')&&x.aspect===(i?'portrait':'landscape'));return '<div class="row between line"><span>'+label+'</span><span class="badge">'+esc(a?.status||'Not generated')+'</span></div>'})).join('')+'</div><div class="row"><button id="prepare-now">Close collection</button><button id="reveal-now" class="primary">Reveal album</button></div><small>Guest access lasts seven days after actual reveal. Generate both verified videos before the manual or scheduled reveal.</small>'+(e.revealed_at?'<p>Revealed: '+esc(fmtDate(e.revealed_at))+'</p>':'')+'</div>';
 const cinema=detailData.cinema||{finale_style:'auto',finale_photo_id:null};
 const freeze=locked||albums.some(a=>['rendering','ready'].includes(a.status));
 const panel=document.createElement('div');panel.className='panel stack';
 panel.innerHTML='<h2>Cinematic experience</h2><p class="muted">Privately watch the actual memories already verified for this event. The film automatically adapts to the collection and screen; a large collection is curated to stay under nine minutes.</p><div class="row"><button class="primary" id="cinema-preview">Private preview</button><button id="cinema-projector">Projector preview</button></div><form id="cinema-settings" class="stack"><label>Finale<select id="finale-style" '+(freeze?'disabled':'')+'>'+options([['auto','Automatic'],['portrait','Professional portrait'],['guest','Chosen event photograph'],['signature','Names / initials'],['collage','Photo collage']],cinema.finale_style)+'</select></label><label id="finale-photo-label" hidden>Choose the finale photo<select id="finale-photo" disabled><option value="">Loading photographs…</option></select></label><div id="finale-thumbnail" hidden></div><button id="finale-save" '+(freeze?'disabled':'')+'>Save finale</button><small>Small collections use a collage or the chosen closing image instead of a low-resolution mosaic. Upload a professional portrait below, or choose a guest photograph, initials or a collage.</small></form><div class="stack"><label>Professional portrait<input id="portrait-file" type="file" accept="image/*" '+(freeze?'disabled':'')+'></label><div id="portrait-thumb" hidden></div><button id="portrait-upload" '+(freeze?'disabled':'')+'>Upload & use portrait</button></div>';
 $('pane').prepend(panel);
 const openCinema=projector=>{if(busy)return;location.href='../?cinemaEvent='+encodeURIComponent(e.id)+'&manager='+mode+(projector?'&presentation=1':'');};
 $('cinema-preview').onclick=()=>openCinema(false);
 $('cinema-projector').onclick=()=>openCinema(true);
 const style=$('finale-style'),photo=$('finale-photo'),label=$('finale-photo-label'),save=$('finale-save'),thumb=$('finale-thumbnail');
 let choices=null,loading=false,thumbToken=0;
 const previewPhoto=async()=>{
   const t=++thumbToken,m=choices?.find(m=>m.id===photo.value);thumb.replaceChildren();thumb.hidden=!m;
   if(!m)return;
   try{const blob=unwrap(await client.storage.from('memori-media').download(m.media_key));if(t!==thumbToken||!thumb.isConnected)return;
     const url=URL.createObjectURL(blob),img=document.createElement('img');img.className='memory-photo';img.style.maxHeight='180px';img.alt='Selected finale photograph';img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;thumb.append(img);
   }catch{if(t===thumbToken&&thumb.isConnected)thumb.textContent='Preview unavailable.';}
 };
 async function syncFinale(){
   const choose=style.value==='guest';label.hidden=!choose;thumb.hidden=!choose;if(!choose){save.disabled=freeze;return;}
   save.disabled=true;
   if(!choices&&!loading){loading=true;try{choices=await all(()=>client.from('contributions').select('id,media_key,created_at,guests(display_name)').eq('event_id',e.id).eq('kind','photo').eq('status','ready').order('created_at').order('id'));if(!photo.isConnected)return;
     photo.innerHTML='<option value="">Choose a photograph</option>'+choices.map((m,i)=>'<option value="'+esc(m.id)+'">'+esc((i+1)+'. '+(m.guests?.display_name||'Guest')+' · '+fmtDate(m.created_at))+'</option>').join('');
     photo.value=cinema.finale_photo_id||'';photo.disabled=freeze;previewPhoto();
   }catch{if(photo.isConnected)photo.innerHTML='<option value="">Unable to load photos; reopen Reveal to retry.</option>';}finally{loading=false;}}
   if(photo.isConnected)save.disabled=freeze||(style.value==='guest'&&!photo.value);
 }
 style.onchange=syncFinale;photo.onchange=()=>{save.disabled=freeze||!photo.value;previewPhoto();};syncFinale();
 const portrait=$('portrait-thumb'),portraitInput=$('portrait-file');
 if(cinema.portrait_key){client.storage.from('memori-media').download(cinema.portrait_key).then(unwrap).then(blob=>{if(!portrait.isConnected)return;const img=document.createElement('img'),url=URL.createObjectURL(blob);img.className='memory-photo';img.style.maxHeight='180px';img.alt='Uploaded professional portrait';img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;portrait.hidden=false;portrait.append(img);}).catch(()=>{});}
 $('portrait-upload').onclick=async()=>{const f=portraitInput.files?.[0];if(!f){msg('Choose a portrait first.',true);return;}if(!confirm('Use this photograph for the mosaic finale?'))return;await mutate(async()=>{const b=await portraitJPEG(f);await cinemaRequest('portrait',e.id,{'Content-Type':'image/jpeg'},b);},'Portrait verified and selected.');};
 const videos=document.createElement('div');videos.className='panel stack';
 const readyCount=albums.filter(a=>a.status==='ready').length;
 const allowRender=e.status==='preparing'&&s.contributors>0&&!s.pending&&!s.failed;
 videos.innerHTML='<h2>Prepare & deliver</h2><p class="muted">Create each MP4 once on a desktop computer. Keep the tab visible during generation and upload. The phone and projector videos must both be verified before guests can see the album.</p><small>'+readyCount+' / 2 videos verified'+(e.status==='collecting'?' · Close collection below when you are ready.':'')+'</small>'+[['portrait','Phone video'],['landscape','Projector video']].map(([aspect,label])=>{const a=albums.find(a=>a.aspect===aspect);return '<div class="row between line"><div><strong>'+label+'</strong><p class="muted">'+esc(a?.status||'Not generated')+(a?.status==='ready'?' · '+bytes(a.media_bytes):'')+'</p></div><div class="row">'+(a?.status==='ready'?'<button data-watch="'+esc(a.id)+'">Watch</button><button data-download="'+esc(a.id)+'">Download</button>':'<button data-generate="'+aspect+'" '+(!allowRender?'disabled':'')+'>'+ (a?.status==='rendering'?'Resume / verify':'Generate MP4')+'</button>')+'</div></div>';}).join('')+'<small>Free-tier target: under 45 MB per video. Longer films use a lower bitrate to stay within the storage limit.</small>'+(s.guests&&albums.some(a=>a.status==='ready'&&a.aspect==='portrait')?'<small>Estimated phone-video traffic if each registered guest downloads once: '+bytes(s.guests*Number(albums.find(a=>a.status==='ready'&&a.aspect==='portrait')?.media_bytes||0))+'. Check Supabase free-tier transfer usage for large events.</small>':'');
 panel.after(videos);
 videos.querySelectorAll('[data-generate]').forEach(b=>b.onclick=()=>{if(busy||!confirm('Generate and save this video? Keep this desktop tab open and visible. The memory collection and finale will be locked while preparing.'))return;location.href='../?cinemaEvent='+encodeURIComponent(e.id)+'&manager='+mode+'&render='+b.dataset.generate+'&v=cinema123';});
 videos.querySelectorAll('[data-watch]').forEach(b=>b.onclick=()=>viewVideo(e.id,b.dataset.watch));
 videos.querySelectorAll('[data-download]').forEach(b=>b.onclick=async()=>{try{location.href=await videoLink(e.id,b.dataset.download,true);}catch(err){msg(humanError(err),true);}});
 const verifiedProjector=albums.find(a=>a.aspect==='landscape'&&a.status==='ready');if(verifiedProjector)$('cinema-projector').onclick=()=>viewVideo(e.id,verifiedProjector.id);
 $('cinema-settings').onsubmit=ev=>{ev.preventDefault();mutate(()=>rpc('memori_set_cinema_finale',{p_event:e.id,p_style:style.value,p_photo:style.value==='guest'?photo.value:null}),'Finale saved.');};
 $('schedule').onsubmit=ev=>{ev.preventDefault();const c=$('close').value,r=$('when').value;if(c&&r&&new Date(c)>new Date(r)){msg('Collection must close before or at reveal.',true);return;}mutate(()=>rpc('memori_set_schedule',{p_event:e.id,p_close:c?new Date(c).toISOString():null,p_reveal:r?new Date(r).toISOString():null}),'Schedule saved.');};
 $('clear-schedule').onclick=()=>{if(confirm('Clear both scheduled times?'))mutate(()=>rpc('memori_set_schedule',{p_event:e.id,p_close:null,p_reveal:null}),'Schedule cleared.')};
 $('prepare-now').onclick=()=>transition('prepare','Close guest contributions and enter preparation?');
 $('reveal-now').onclick=()=>transition('reveal','Reveal the verified album for all guests now? Guest access lasts seven days.');
}
function quota(name,label,val){return '<label>'+label+'<input id="'+name+'" type="number" min="0" max="10000" step="1" value="'+esc(val??'')+'" placeholder="Unlimited"></label>';}
function options(values,current){return values.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(l)+'</option>').join('');}
function settings(){
 const {event:e,settings:s}=detailData,a=s.appearance||{},locked=!['upcoming','collecting'].includes(e.status);
 $('pane').innerHTML='<div class="panel stack"><h2>Event details</h2>'+(locked?notice('Event settings are locked once album preparation begins.'):'')+'<form id="settings-form" class="stack"><fieldset '+(locked?'disabled':'')+' class="stack settings-fields"><label>Event name<input id="title" maxlength="160" required value="'+esc(e.title)+'"></label><div class="grid"><label>Event date<input id="date" type="date" required value="'+esc(e.event_date)+'"></label><label>Event type<select id="type">'+options([['wedding','Wedding'],['birthday','Birthday'],['engagement','Engagement'],['other','Other event']],e.event_type)+'</select></label></div><h3 class="divider">Guest limits</h3><p class="muted">Leave a limit blank for unlimited per guest; use 0 to disable. Storage and abuse controls still apply.</p><div class="grid3">'+quota('photo','Photos',s.photo_limit)+quota('note','Notes',s.note_limit)+quota('tape','Tapes',s.tape_limit)+'</div><label>Tape duration (seconds)<input id="seconds" type="number" min="1" max="60" step="1" required value="'+esc(s.tape_max_seconds)+'"></label><h3 class="divider">Appearance</h3><div class="grid"><label>Guest language<select id="locale">'+options([['en','English'],['sq','Shqip'],['mk','Македонски'],['tr','Türkçe']],a.locale||'en')+'</select></label><label>Theme<select id="theme">'+options([['charcoal','Charcoal'],['burgundy','Burgundy'],['ivory','Ivory']],a.theme||'charcoal')+'</select></label></div><label>Invitation accent<input id="accent" type="color" value="'+esc(/^#[0-9a-f]{6}$/i.test(a.accent||'')?a.accent:'#dcc097')+'"></label><small>These preferences appear on the guest invitation.</small><button class="primary">Save changes</button></fieldset></form></div>';
 if(admin)eventLifecycle(e);
 $('settings-form').onsubmit=ev=>{ev.preventDefault();const q=id=>$(id).value===''?null:Number($(id).value);mutate(()=>rpc('memori_update_event',{p_event:e.id,p_title:$('title').value.trim(),p_date:$('date').value,p_type:$('type').value,p_photo:q('photo'),p_note:q('note'),p_tape:q('tape'),p_seconds:q('seconds'),p_appearance:{...a,locale:$('locale').value,theme:$('theme').value,accent:$('accent').value}}),'Event settings saved.');};
}
function eventLifecycle(e){
 const panel=document.createElement('section');panel.className='panel stack lifecycle';
 const archived=e.status==='archived',guestWindow=e.status==='revealed'&&Date.parse(e.guest_access_until)>Date.now();
 panel.innerHTML='<h2>Event lifecycle</h2><p class="muted">Archive hides this event from the active list and closes collection. Memories and finished videos are retained.</p>'+
 (archived?'<p class="notice">This event is archived.</p>':'<button id="archive-event" '+(guestWindow?'disabled':'')+'>Archive event</button>')+
 (guestWindow?'<small>Archive is available after the seven-day guest album window ends.</small>':'')+
 '<div class="divider stack"><h3>Permanent deletion</h3><p class="muted">Permanently remove this event, guest records, photos, notes, tapes and both videos. This also ends guest access. Download anything you want to keep first.</p>'+
 (e.purge_requested_at?'<p class="notice error">Deletion requested. Cleanup can be resumed after the five-minute upload safety window.</p>':'')+
 '<button class="danger" id="delete-event">'+(e.purge_requested_at?'Finish permanent deletion':'Delete event permanently')+'</button></div>';
 $('pane').append(panel);
 if($('archive-event'))$('archive-event').onclick=async()=>{
  if(busy||!confirm('Archive “'+e.title+'”? Collection will close. All memories and finished videos will be kept.'))return;
  await mutate(async()=>{await rpc('memori_admin_archive_event',{p_event:e.id});eventView='archived';},'Event archived. Your memories are preserved.');
 };
 $('delete-event').onclick=()=>confirmEventDeletion(e);
}
async function deleteEventRequest(event,title){
 const session=unwrap(await client.auth.getSession()).session;if(!session)throw Error('Sign in again.');
 const {response,data}=await requestJSON(PROJECT_URL+'/functions/v1/memori-event-delete',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+session.access_token,'x-memori-event':event,'Content-Type':'text/plain'},body:title},60000);
 if(!response.ok||!data)throw Error(data?.error||'Deletion interrupted. Refresh and retry from the archived event.');
 return data;
}
function confirmEventDeletion(e){
 if(!admin||busy)return;
 const dialog=document.createElement('dialog');dialog.innerHTML='<form id="delete-event-form" class="stack"><h2>Delete event permanently?</h2><p>This cannot be undone. All event memories and generated videos will be lost. Guest access stops immediately.</p><p class="muted">Type the event name exactly: <strong>'+esc(e.title)+'</strong></p><label>Event name<input id="delete-event-name" required maxlength="320" autocomplete="off" autocapitalize="off" spellcheck="false"></label><p class="muted">Deletion first closes the event and waits five minutes for uploads to stop. Finish cleanup from Archived if requested.</p><p id="delete-event-error" class="notice error" role="alert" hidden></p><div class="row"><button type="button" id="cancel-delete-event">Cancel</button><button type="submit" class="danger" id="confirm-delete-event" disabled>Delete permanently</button></div></form>';
 document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
 const input=dialog.querySelector('#delete-event-name'),submit=dialog.querySelector('#confirm-delete-event'),cancel=dialog.querySelector('#cancel-delete-event'),err=dialog.querySelector('#delete-event-error');
 input.oninput=()=>{submit.disabled=input.value!==e.title;};cancel.onclick=()=>dialog.close();
 dialog.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
 dialog.querySelector('form').onsubmit=async ev=>{
  ev.preventDefault();if(busy||input.value!==e.title)return;
  busy=true;input.disabled=true;submit.disabled=true;cancel.disabled=true;err.hidden=true;submit.textContent='Processing…';
  let result;
  try{
   // Large events are cleaned in bounded batches; never report success until
   // the service verifies storage is empty and deletes the event row.
   for(let i=0;i<10;i++){result=await deleteEventRequest(e.id,input.value);if(result.status!=='continue')break;}
   if(!['deleted','waiting','continue'].includes(result?.status))throw Error('Unexpected cleanup response. Refresh and retry.');
   eventView='archived';dialog.close();tab='overview';detailData=null;
   busy=false;await refresh(true);
   msg(result.status==='deleted'?'Event and its stored memories permanently deleted.':result.status==='waiting'?'Event closed. Finish permanent deletion from Archived in '+Math.max(1,Math.ceil(Number(result.retryAfter||300)/60))+' minute(s).':'Cleanup is progressing. Select Finish permanent deletion to continue.');
  }catch(error){err.textContent=humanError(error);err.hidden=false;}
  finally{busy=false;if(dialog.open){input.disabled=false;submit.disabled=input.value!==e.title;cancel.disabled=false;submit.textContent='Retry deletion';}}
 };
}
function organizers(){
 const {event:e,organizers:list}=detailData;
 $('pane').innerHTML='<div class="panel stack"><h2>Organizer access</h2><p class="muted">An assigned organizer can manage this event and control its reveal after verifying their email.</p><form id="assign" class="fieldline"><label>Organizer email<input id="organizer-email" type="email" maxlength="254" required></label><button class="primary">Assign access</button></form><div class="stack">'+(list.length?list.map(o=>'<div class="row between line"><span>'+esc(o.email)+'</span><button class="danger" data-revoke="'+esc(o.email)+'">Revoke</button></div>').join(''):'<p class="muted">No organizers assigned.</p>')+'</div><a href="../organizer/" target="_blank" rel="noopener">Open organizer sign-in</a><small>Assignments do not send an email automatically. The organizer requests a sign-in link from their dashboard.</small></div>';
 $('assign').onsubmit=ev=>{ev.preventDefault();const email=$('organizer-email').value.trim().toLowerCase();mutate(()=>rpc('memori_set_organizer',{p_event:e.id,p_email:email,p_enabled:true}),'Organizer access assigned.');};
 $('pane').querySelectorAll('[data-revoke]').forEach(b=>b.onclick=()=>{if(confirm('Revoke access for '+b.dataset.revoke+'?'))mutate(()=>rpc('memori_set_organizer',{p_event:e.id,p_email:b.dataset.revoke,p_enabled:false}),'Organizer access revoked.');});
}
function transition(action,question){
 if(!detailData||!confirm(question))return;const id=detailData.event.id;mutate(()=>rpc('memori_transition_event',{p_event:id,p_action:action}),'Event status updated.');
}
async function mutate(work,success){
 if(busy)return;busy=true;msg('Saving…');const pane=$('pane');const controls=pane?[...pane.querySelectorAll('button')]:[];const was=controls.map(b=>b.disabled);controls.forEach(b=>b.disabled=true);
 try{await work();msg(success);busy=false;await refresh(true);}
 catch(e){msg(humanError(e),true);}
 finally{busy=false;controls.forEach((b,i)=>b.disabled=was[i]);}
}
function createEvent(){
 if(busy)return;const dialog=document.createElement('dialog');dialog.innerHTML='<form id="new-event" class="stack"><h2>Create event</h2><label>Event name<input id="new-title" required maxlength="160" placeholder="e.g. Arta &amp; Besnik"></label><label>Event date<input id="new-date" type="date" required value="'+esc(localTime(new Date()).slice(0,10))+'"></label><label>Event type<select id="new-type"><option value="wedding">Wedding</option><option value="birthday">Birthday</option><option value="engagement">Engagement</option><option value="other">Other event</option></select></label><p class="muted">Default guest limits: 6 photos, 2 notes, 1 tape of up to 60 seconds.</p><p id="create-error" role="alert" class="notice error" hidden></p><div class="row"><button type="button" id="cancel-create">Cancel</button><button class="primary">Create event</button></div></form>';document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
 $('cancel-create').onclick=()=>dialog.close();$('new-event').onsubmit=async ev=>{ev.preventDefault();if(busy)return;busy=true;const b=ev.currentTarget.querySelector('button.primary');b.disabled=true;try{const id=await rpc('memori_create_event',{p_title:$('new-title').value.trim(),p_event_date:$('new-date').value,p_event_type:$('new-type').value});dialog.close();eventView='active';selected=id;tab='settings';detailData=null;busy=false;await refresh(true);msg('Event created.');}catch(e){$('create-error').textContent=humanError(e);$('create-error').hidden=false;}finally{b.disabled=false;busy=false;}};
}
// A private, same-tab cinema preview reuses the manager's authenticated client.
if(cinemaMode){
 window.MemoriCinema={
  async load(id){
   if(!['admin','organizer'].includes(requestedMode)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))throw Error('Invalid event invitation.');
   const session=unwrap(await client.auth.getSession()).session;if(!session)throw Error('Sign in to your management dashboard first.');
   const u=unwrap(await client.auth.getUser()).user;if(!u||u.is_anonymous||!u.email_confirmed_at)throw Error('A verified manager account is required.');
   if(admin){const row=unwrap(await client.from('admins').select('user_id').eq('user_id',u.id).maybeSingle());if(!row)throw Error('Administrator access required.');}
   await rpc('memori_manage_stats',{p_event:id}); // authoritative authorization, including assigned organizers
   const [event,settings,cinema,rows]=await Promise.all([
     client.from('events').select('id,title,event_date,status').eq('id',id).single().then(unwrap),
     client.from('event_settings').select('appearance').eq('event_id',id).single().then(unwrap),
     client.from('event_cinema_settings').select('finale_style,finale_photo_id,portrait_key').eq('event_id',id).maybeSingle().then(unwrap),
     all(()=>client.from('contributions').select('id,kind,media_key,note_payload,duration_seconds,guest_id,guests(display_name),created_at').eq('event_id',id).eq('status','ready').order('created_at').order('id'))
   ]);
   const memories=rows.map(m=>({id:m.id,type:m.kind,data:m.kind==='note'?m.note_payload?.text||'':m.media_key,guest:m.guests?.display_name||'Guest',guestId:m.guest_id,duration:m.duration_seconds}));
   return {event,settings,cinema,memories};
  },
  async media(key){return unwrap(await client.storage.from('memori-media').download(key));},
  begin:(id,aspect)=>cinemaRequest('begin',id,{'x-memori-aspect':aspect}),
  verify:(id,album,duration=0)=>cinemaRequest('verify',id,{'x-memori-album':album,'x-memori-duration':String(duration||0)}),
  async upload(key,blob){const r=await client.storage.from('memori-albums').upload(key,blob,{contentType:'video/mp4',cacheControl:'0',upsert:false});if(r.error)throw r.error;return r.data;}
 };
}else authenticate();
