const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(root,'album/magic.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'album/cinema.js'),'utf8')+'\nlet A={epoch:0,scenes:[]};function reducedAlbum(){return false;}',ctx);
vm.runInContext(`
for(const n of [10,30,40,1000]){
 const scenes=makeCinemaScenes(cineScenarioSamples(n)),shots=scenes.filter(x=>x.kind==='tape'||x.kind==='page');
 const kind=s=>s.kind==='tape'?'tape':s.items[0].type;
 if(shots.some((s,i)=>kind(s)!=='photo'&&i>0&&kind(shots[i-1])!=='photo'))throw Error('Messages are clustered');
 for(const s of shots){
   const k=kind(s),cap=k==='photo'?3.6:k==='note'?8.5:12;
   if(s.duration>cap||s.duration<=0)throw Error('Shot too long: '+k);
 }
 if(cineTapeSeconds({duration:60})>12||cineNoteSeconds({data:'Long note '.repeat(120)})>8.5)throw Error('Long memory stalled film');
 if(scenes.find(x=>x.kind==='mosaic').items.length!==n)throw Error('Lost photos');
 A.scenes=scenes;A.epoch++;
 for(const [w,h] of [[390,844],[1366,768]]){
  const l=cineLayout(w,h);let left=0,right=0,up=0,down=0;
  for(let j=0;j<l.groups.length;j++){
   const q=l.groups[j],prior=l.groups[j-1]?.end||q.start,d=scenes[q.i].duration,travel=cineTravel(q,prior,d);
   if(q.start.x-prior.x>80)right++;if(q.start.x-prior.x<-80)left++;if(q.start.y-prior.y>80)down++;if(q.start.y-prior.y<-80)up++;
   for(const t of [0,travel*.2,travel*.5,travel,d*.85,d]){
    const c=cineCamera(l,q.i,t);if(!Number.isFinite(c.x+c.y+c.z)||c.z<=0)throw Error('Invalid camera');
   }
   const start=cineCamera(l,q.i,0),end=cineCamera(l,q.i,d);
   if(Math.hypot(start.x-prior.x,start.y-prior.y)>0.01||Math.hypot(end.x-q.end.x,end.y-q.end.y)>0.01)throw Error('Discontinuous path');
   if(cinePhotoAt(l,q.i)){
    const o=q.members[0],c=cineCamera(l,q.i,d*.86),p=cineProject(o,c,l.vw,l.vh),b=cineBounds([o]);
    if(Math.abs(c.x-o.x)*c.z/l.vw>=.08||Math.abs(c.y-o.y)*c.z/l.vh>=.12||(b.r-b.l)*c.z>=l.vw*.90||(b.b-b.t)*c.z>=l.vh*.90||Math.max(p.w/l.vw,p.h/l.vh)<=.45)throw Error('Photo not framed');
   }
  }
  if(Math.min(left,right,up,down)<1)throw Error('Camera still follows one direction');
  console.log(n,w+'x'+h,{left,right,up,down,total:Math.round(scenes.reduce((a,s)=>a+s.duration,0))});
 }
}
`,ctx);
