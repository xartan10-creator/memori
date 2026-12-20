const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx=vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(root,'album/magic.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'album/cinema.js'),'utf8'),ctx);
vm.runInContext(`
CINE.live=true;CINE.finale='auto';
for(const n of [0,5,10,30,40,100,1000]){
 const rows=Array.from({length:n},(_,i)=>({type:'photo',id:'p'+i,guestId:'g'+i,data:'private/'+i}));
 rows.push({type:'note',guestId:'g1',data:'Congratulations'},{type:'tape',guestId:'g2',data:'private/voice',duration:60});
 const scenes=makeCinemaScenes(rows),fin=scenes.find(s=>s.kind==='mosaic');
 if(fin.items.length!==n||fin.style!==(n<30?'collage':'signature')||scenes.reduce((a,s)=>a+s.duration,0)>540)throw Error('Invalid live plan '+n);
 if(fin.coverStyle==='portrait')throw Error('Sample portrait leaked into live plan');
}
CINE.finale='guest';CINE.liveCover=null;
if(cineFinaleStyle(40).kind!=='signature')throw Error('Removed cover should fall back safely');
CINE.liveCover='private/selected';
if(cineFinaleStyle(40).kind!=='guest'||cineFinaleStyle(5).cover!=='guest')throw Error('Guest selection unavailable');
console.log('Live cinema: 0–1000 photos, private finale fallback, nine-minute maximum passed.');
`,ctx);
