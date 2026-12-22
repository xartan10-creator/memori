// Test the new production timing, source color transform, budget, and quality gate in isolation.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),cine=fs.readFileSync(path.join(__dirname,'../album/cinema.js'),'utf8');
const source=html.slice(html.indexOf('function cinemaGradePixels('),html.indexOf('\nfunction prepareAlbum(',html.indexOf('function cinemaGradePixels(')))+
 html.slice(html.indexOf('function cinemaExportPlan('),html.indexOf('async function exportAlbum('))+
 cine.slice(cine.indexOf('function cineCaptureSlot('),cine.indexOf('function cineRecordTick('))+
 cine.slice(cine.indexOf('function cineFocusLevel('),cine.indexOf('function cineWarmFocus('));
const ctx=vm.createContext({console,Uint8ClampedArray,Math,Number,Error});
vm.runInContext(source,ctx);
function runClock(hz,skip){
 const c={start:null,fps:30,slot:-1,drawn:0,missed:0,last:0,maxGap:0};
 const expected=Math.round(30*120),interval=1000/hz;
 const slots=[];
 for(let i=0;i<=120*hz;i++){
  if(skip&&i>200&&i<200+hz/2)continue;
  const now=i*interval+Math.sin(i*1.17)*.45;
  const slot=ctx.cineCaptureSlot(c,now);if(slot!==null)slots.push(slot);
 }
 assert.ok(Math.abs(c.slot-expected)<=1);
 assert.ok(slots.every((s,i)=>!i||s>slots[i-1]));
 if(!skip){assert.equal(c.missed,0,'No phase drift on '+hz+'Hz');assert.equal(c.drawn,expected+1);}
 else {assert.ok(c.missed>=10);assert.ok(c.maxGap>=400);}
 return c;
}
for(const hz of [60,90,120,144])runClock(hz,false);
const good=runClock(60,false),bad=runClock(60,true);
for(const aspect of ['portrait','landscape'])for(const seconds of [52,96,185,350,540]){
 const p=ctx.cinemaExportPlan(seconds,aspect);
 assert.equal(p.fps,30);assert.ok((p.videoBits+p.audioBits)/8*seconds<=39500000+1);
 assert.equal(Math.max(p.w,p.h),seconds<=185?1920:seconds<=350?1280:960);
 assert.equal(p.w<p.h,aspect==='portrait');
 const meta={width:p.w,height:p.h,seconds:120,frames:3600};
 assert.doesNotThrow(()=>ctx.cinemaCheckQuality(meta,{...good,w:p.w,h:p.h}));
 assert.throws(()=>ctx.cinemaCheckQuality({...meta,frames:2880},{...good,w:p.w,h:p.h}),/smoothness/);
 assert.throws(()=>ctx.cinemaCheckQuality(meta,{...bad,w:p.w,h:p.h}),/smoothness/);
 assert.throws(()=>ctx.cinemaCheckQuality({...meta,width:p.w/2},{...good,w:p.w,h:p.h}),/resolution/);
}
assert.equal(ctx.cineFocusLevel({},1080,1920),1382);
assert.equal(ctx.cineFocusLevel({},1920,1080),1382);
assert.ok(ctx.cineFocusLevel({},720,1280)>900);
const originals=new Uint8ClampedArray([10,10,10,255,110,110,110,255,182,128,104,255,30,120,210,255,250,250,250,255]);
const graded=ctx.cinemaGradePixels(new Uint8ClampedArray(originals));
assert.notDeepEqual(graded,originals);
assert.ok(graded[0]>0&&graded[2]>graded[0],'Teal lifted shadows');
assert.ok(graded[4]>graded[6],'Warm midtones');
assert.ok(graded[8]>graded[9]&&graded[9]>graded[10],'Skin hue kept');
assert.ok(graded[14]>graded[13]&&graded[13]>graded[12],'Blue hue kept');
assert.ok(graded[16]<255&&graded[18]<255,'Rounded highlights');
for(let i=3;i<graded.length;i+=4)assert.equal(graded[i],255);
let requested=[],stopped=0,captured=0;
const tr={requestFrame:()=>captured++,stop:()=>stopped++},stream={getVideoTracks:()=>[tr],getTracks:()=>[tr]};
let capture=ctx.cinemaCaptureStream({captureStream:fps=>{requested.push(fps);return stream;}},30);
capture.frame();assert.deepEqual(requested,[0]);assert.equal(captured,1);assert.equal(stopped,0);
const fallback={getVideoTracks:()=>[{stop:()=>stopped++}],getTracks:()=>[{stop:()=>stopped++}]};
requested=[];capture=ctx.cinemaCaptureStream({captureStream:fps=>{requested.push(fps);return fallback;}},30);
capture.frame();assert.deepEqual(requested,[0,30]);assert.equal(stopped,1);
requested=[];capture=ctx.cinemaCaptureStream({captureStream:fps=>{requested.push(fps);if(fps===0)throw Error('Unsupported');return fallback;}},30);assert.deepEqual(requested,[0,30]);
console.log('Cinema quality: stable 30 FPS slots at 60/90/120/144 Hz, missed-frame detection, high-resolution focus, consistent grade, capture fallback and 45 MB budget passed.');
// Drive the actual recording tick across scene boundaries, not just its clock.
let painted=[],voices=[],finished=0,capturedFrames=0;
const job={w:1080,h:1920,clock:{fps:30,start:null,slot:-1,previousSlot:0,last:0,drawn:0,missed:0,maxGap:0},captureFrame:()=>capturedFrames++};
const film={export:job,scenes:[{duration:2},{duration:3}],index:0,elapsed:0,playing:true};
Object.assign(ctx,{A:film,CINE:{lastControls:0},$:()=>({style:{width:'0%'}}),
 drawAlbum:()=>painted.push([film.index,film.elapsed]),finishAlbumExport:()=>{finished++;film.playing=false;},
 albumAccessible:()=>{},startAlbumVoice:(scene,offset)=>voices.push(offset),updateAlbumControls:()=>{},requestAnimationFrame:()=>1,cineTick:()=>{}});
vm.runInContext(cine.slice(cine.indexOf('function cineRecordTick('),cine.indexOf('function cinePrepareRecording(')),ctx);
for(let i=0;i<310&&film.playing;i++)ctx.cineRecordTick(i*1000/60);
assert.equal(finished,1);assert.equal(voices.length,1);assert.ok(Math.abs(voices[0])<.04);assert.equal(film.index,1);assert.equal(film.elapsed,3);
assert.ok(Math.abs(capturedFrames-151)<=1);assert.equal(job.clock.missed,0);
console.log('Production tick advances complete scenes at fixed cadence and captures the final frame.');
