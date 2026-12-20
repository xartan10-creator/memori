// Test the actual sample planner without a browser or backend.
const fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(root,'album/magic.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'album/cinema.js'),'utf8'),ctx);
vm.runInContext(`
for (const n of [5,10,30,40,100,1000]) {
 for(const f of ['auto','portrait','guest','signature','collage']){
  CINE.finale=f;
  const s=makeCinemaScenes(cineScenarioSamples(n)),total=s.reduce((a,x)=>a+x.duration,0),final=s.find(x=>x.kind==='mosaic');
  if(final.items.length!==n||CINE.plan.hero.length!==Math.min(n,64)||total>540)throw Error('Invalid scenario '+n+' '+f);
  if(n===1000&&total<300)throw Error('Large collection is too short');
  if(f==='auto')console.log(n,Math.round(total),CINE.plan.hero.length,final.style,new Set(final.items.map(x=>x.data)).size);
 }
}
const stress=cineScenarioSamples(1000).concat(Array.from({length:1000},(_,i)=>({type:'tape',guestId:'unique'+i,duration:60,data:'voice'})),Array.from({length:2000},(_,i)=>({type:'note',guestId:'unique'+i,data:'Good luck '.repeat(50)})));
const total=makeCinemaScenes(stress).reduce((a,m)=>a+m.duration,0);
if(total>540)throw Error('Exceeded budget');
console.log('Stress with 3000 extra notes and tapes:',total);
`,ctx);
