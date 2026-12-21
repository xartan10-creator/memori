const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('async function initManagerCinema(){'),html.indexOf('\ntranslateTyping();',html.indexOf('async function initManagerCinema(){')));
async function run(aspect,blocked=false){
 const nodes=new Map(),actions=[],listeners=[],created=[];let onDisable,finishLoading;
 function $(id){if(!nodes.has(id)){let disabled=false;nodes.set(id,{id,textContent:'',onclick:()=>actions.push('preview'),classList:{add(){},remove(){}},before(){},get disabled(){return disabled},set disabled(v){disabled=v;onDisable?.();}})}return nodes.get(id);}
 const context=vm.createContext({console,URLSearchParams,URL,Math,String,Error,$,params:new URLSearchParams('cinemaEvent=qa&manager=admin&render='+aspect),location:{href:'https://example.test/',replace(){}},A:{},CINE:{},exitAlbum(){},stopAlbum(){},show(){},albumText(){},exportMime:()=> 'video/mp4',activateCinemaAlbum(){},albumLex:{}});

 context.crypto=require('node:crypto').webcrypto;context.TextEncoder=TextEncoder;
 context.document={createElement(){const el={style:{},classList:{add(){},remove(){}}};created.push(el);return el;},head:{append(el){el.onload()}}};
 context.MutationObserver=class{constructor(fn){this.fn=fn}observe(){onDisable=this.fn}disconnect(){}};
 context.window={addEventListener:(name,cb)=>listeners.push([name,cb]),MemoriCinema:{
  begin:async()=>({status:'rendering',album:'mock'}),verify:async()=>{throw Object.assign(Error('Not uploaded'),{status:422})},
  load:async()=>({event:{title:'QA',event_date:'2026-12-31'},settings:{appearance:{}},cinema:{finale_style:'collage'},memories:[{type:'photo'}]})
 }};
 $('albumCanvas').captureStream=()=>{};
 context.prepareAlbum=async()=>{
  context.A.scenes=[{duration:60}];
  $('albumBegin').disabled=true;
  $('albumInfo').textContent=blocked?'Some verified memories could not be loaded.':'Preparing memories';
  if(!blocked)finishLoading=()=>{$('albumInfo').textContent='Tap once to begin with music.';$('albumBegin').disabled=false;};
 };
 context.exportAlbum=(w,h,production)=>actions.push({w,h,production,aspect:context.A.production.aspect});
 context.uploadProduction=()=>{};context.recoverProductionRecording=file=>actions.push({recovery:file.name,aspect:context.A.production.aspect});
 vm.runInContext(source,context);
 await context.initManagerCinema();
 assert.equal($('albumBegin').disabled,true);
 $('albumBegin').onclick();assert.deepEqual(actions,[],'A disabled entry must never start production');
 if(blocked){assert.match($('albumInfo').textContent,/could not be loaded/);return;}
 finishLoading();
 assert.match($('albumBegin').textContent,/Generate & save/);
 assert.match($('albumInfo').textContent,/approximately 1 minutes/);
 $('albumBegin').onclick();
 assert.deepEqual(actions,[{w:0,h:0,production:true,aspect}]);
 const fileInput=created.find(el=>el.type==='file');assert.ok(fileInput);
 fileInput.files=[{name:'different-event.mp4',size:10000}];fileInput.onchange();
 assert.match($('albumInfo').textContent,/exact event and format/);
 assert.equal(actions.length,1);
 assert.match(context.A.production.recoveryName,/^Memori-recovery-[0-9a-f]{24}-(portrait|landscape)\.mp4$/);
 fileInput.files=[{name:context.A.production.recoveryName,size:10000}];fileInput.onchange();
 assert.deepEqual(actions[1],{recovery:context.A.production.recoveryName,aspect});

}
(async()=>{await run('portrait');await run('landscape');await run('portrait',true);console.log('Render entry regression: asynchronous readiness, both production formats, and failed-media gate passed.');})().catch(e=>{console.error(e);process.exitCode=1;});
