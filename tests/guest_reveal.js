const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('const guestFilmWords='),html.indexOf('function liveBanner()'));
function harness(ios=true){
 const nodes=new Map(),actions=[],rows=[{id:'wide',aspect:'landscape',media_bytes:12000000},{id:'phone',aspect:'portrait',media_bytes:9000000}];
 let access=true,failURL=false,pendingURL=null,failPlay=false;
 function element(id){
  const attrs={};return {id,attrs,dataset:{},hidden:false,disabled:false,open:false,value:'',children:[],textContent:'',
   setAttribute(k,v){attrs[k]=String(v)},getAttribute(k){return attrs[k]??null},removeAttribute(k){delete attrs[k]},
   replaceChildren(){this.children=[]},append(el){this.children.push(el)},addEventListener(){},
   showModal(){this.open=true},close(){this.open=false},remove(){},
   click(){actions.push(['download',this.href,this.download])}};
 }
 const $=id=>{if(!nodes.has(id))nodes.set(id,element(id));return nodes.get(id)};
 const v=$('guestFilmVideo');Object.defineProperty(v,'src',{get(){return v.getAttribute('src')},set(x){v.setAttribute('src',x)}});
 const document={createElement:element,body:{append(){}},fullscreenElement:null,exitFullscreen(){actions.push('exit');this.fullscreenElement=null;return Promise.resolve()}};
 Object.assign(v,{currentTime:0,readyState:1,webkitSupportsFullscreen:true,webkitDisplayingFullscreen:false,
  pause(){actions.push('pause')},load(){actions.push('load')},play(){actions.push('play');return failPlay?Promise.reject(Error('Tap denied')):Promise.resolve()}});
 if(ios){v.webkitEnterFullscreen=()=>{actions.push('iosFullscreen');v.webkitDisplayingFullscreen=true};v.webkitExitFullscreen=()=>{actions.push('exitIOS');v.webkitDisplayingFullscreen=false};}
 else v.requestFullscreen=()=>{actions.push('fullscreen');document.fullscreenElement=v;return Promise.resolve();};
 $('lang').value='en';
 const gw={albumOpen:()=>access,albums:async()=>{actions.push('albums');return rows},albumUrl:async(id,download=false)=>{actions.push(['url',id,download]);if(failURL)throw Error('Network');if(pendingURL)await pendingURL;return 'https://example.test/private/'+id+(download?'?download=1':'')}};
 const context=vm.createContext({$,document,gw,liveMode:true,liveState:{guest:{display_name:'Test'},event:{event_date:'2026-12-31',guest_access_until:'2027-01-07T00:00:00Z'}},eventName:'Test & Test',console});
 vm.runInContext(source,context);
 return {$,v,actions,context,document,setAccess:x=>access=x,setFailURL:x=>failURL=x,setPendingURL:x=>pendingURL=x,setFailPlay:x=>failPlay=x,state:()=>$('guestFilm').dataset.state};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function exercise(ios){
 const h=harness(ios),{$,v,actions,context,state}=h;
 await context.openGuestFilm();
 assert.equal(state(),'ready');assert.equal(v.src,'https://example.test/private/phone');assert.equal($('guestFilmTitle').textContent,'Test & Test');
 assert.equal($('guestFilmEnd').hidden,true);assert.equal($('guestFilmOverlay').hidden,false);assert.equal($('guestFilmWatch').textContent,'Play');assert.equal($('guestFilmDownload').disabled,true);
 assert.ok(!actions.includes('play'),'Never autoplay');
 await context.downloadGuestFilm();assert.ok(!actions.some(a=>Array.isArray(a)&&a[2]===true));
 actions.length=0;$('guestFilmWatch').onclick();
 assert.deepEqual(actions,ios?['play','iosFullscreen']:['play','fullscreen'],'Play and fullscreen must run in the synchronous tap');
 assert.equal(v.getAttribute('playsinline'),ios?null:'');assert.equal(state(),'playing');assert.equal($('guestFilmOverlay').hidden,true);assert.equal(v.hidden,false);assert.equal(v.controls,true);
 v.currentTime=120;v.onended();
 assert.equal(state(),'ended');assert.equal($('guestFilmEnd').hidden,false);assert.equal($('guestFilmIntro').hidden,true);assert.equal(v.controls,false);assert.equal($('guestFilmReplay').disabled,false);
 assert.ok(actions.includes(ios?'exitIOS':'exit'));
 $('guestFilmFormat').value='wide';await $('guestFilmDownload').onclick();
 assert.ok(actions.some(a=>Array.isArray(a)&&a[0]==='url'&&a[1]==='wide'&&a[2]===true));assert.ok(actions.some(a=>Array.isArray(a)&&a[0]==='download'));
 $('guestFilmReplay').onclick();assert.equal(v.currentTime,0);assert.equal(state(),'playing');v.onended();assert.equal(state(),'ended');
 context.closeGuestFilm();assert.equal($('guestFilm').open,false);assert.equal(v.src,null);assert.equal(v.hidden,true);
}
(async()=>{
 await exercise(true);await exercise(false);
 const h=harness();h.setFailURL(true);await h.context.openGuestFilm();assert.equal(h.state(),'error');assert.equal(h.$('guestFilmWatch').textContent,'Try again');
 h.setFailURL(false);h.$('guestFilmWatch').onclick();await flush();assert.equal(h.state(),'ready');
 h.setFailPlay(true);h.$('guestFilmWatch').onclick();await flush();assert.equal(h.state(),'ready');
 h.setFailPlay(false);h.$('guestFilmWatch').onclick();h.v.onerror();assert.equal(h.state(),'error');
 h.$('guestFilmWatch').onclick();await flush();h.setAccess(false);h.$('guestFilmWatch').onclick();assert.equal(h.$('guestFilm').open,false);
 const late=harness();let release;late.setPendingURL(new Promise(r=>release=r));const p=late.context.openGuestFilm();await flush();late.context.closeGuestFilm();release();await p;assert.equal(late.v.src,null);assert.equal(late.$('guestFilm').open,false);
 assert.match(html,/#guestFilm\{[^}]*height:100dvh/);assert.match(html,/#guestFilmVideo\{[^}]*object-fit:contain/);
 assert.match(html,/else if\(g&&!guestFilmOffered&&!joining\)/);
 console.log('Guest reveal: private prefetch, single-tap native/fullscreen paths, end-only actions, replay, download, retry, expiry and stale-request protection passed.');
})().catch(err=>{console.error(err);process.exitCode=1});
