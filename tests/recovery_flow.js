const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function keepUnverifiedRecording('),html.indexOf('async function exportAlbum('));
(async()=>{
 const nodes=new Map(),urls=new Map();let next=0,uploaded=0;
 function $(id){if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:false,classList:{hidden:true,add(){this.hidden=true},remove(){this.hidden=false}},setAttribute(){},removeAttribute(){}});return nodes.get(id);}
 const p={aspect:'portrait',expected:12,recoveryName:'Memori-recovery-test-portrait.mp4',id:'test',job:{key:'private',album:'test'}};
 const window={MemoriMP4:{videoErrorMessages:{fragment_time:'Overlapping fragments.'},normalizeMP4(){throw Error('fragment_time');}},MemoriCinema:{upload:async()=>{uploaded++},verify:async()=>({status:'ready'})}};
 const ctx={A:{production:p},window,Blob,Uint8Array,Error,Math,$,URL:{createObjectURL(blob){const u='blob:'+ ++next;urls.set(u,blob);return u;},revokeObjectURL(u){urls.delete(u);}},localVideoCheck:async()=>{},exitAlbum(){},console};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const raw=new Blob([new Uint8Array(2000)],{type:'video/mp4'});
 await vm.runInContext('finishProductionRecording',ctx)(raw,12);
 assert.equal(uploaded,0);assert.equal($('exportLink').download,p.recoveryName);assert.equal(urls.get($('exportLink').href),raw);assert.match($('exportStatus').textContent,/fragment_time/);
 assert.equal(p.checking,false);assert.equal(p.done,undefined);
 window.MemoriMP4.normalizeMP4=()=>({meta:{seconds:12},repairs:0});
 window.MemoriCinema.verify=async()=>{throw Object.assign(Error('No response'),{status:503})};
 await vm.runInContext('finishProductionRecording',ctx)(raw,12);
 assert.equal(uploaded,1);assert.ok(p.blob);assert.equal($('exportUploadRetry').classList.hidden,false);assert.ok(urls.get($('exportLink').href));
 window.MemoriCinema.verify=async()=>({status:'ready'});
 await vm.runInContext('uploadProduction',ctx)();
 assert.equal(uploaded,2);assert.equal(p.done,true);assert.equal(p.blob,null);assert.equal($('exportLink').classList.hidden,true);assert.equal(urls.size,0);
 console.log('Local verification failure keeps private recording, upload interruption retries same blob, success clears recovery.');
})().catch(e=>{console.error(e);process.exitCode=1});
