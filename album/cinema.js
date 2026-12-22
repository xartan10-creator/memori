/* Memori — Every Moment, Together
 * Cinematic direction: persistent world, continuously moving camera,
 * color-matched photo mosaic, and synchronized original instrumental demo cues.
 * Supports the sample and private verified event collections. */
const CINE={layout:null,mosaic:null,epoch:-1,sprites:new Map(),pixels:0,music:null,musicToken:0,buffers:new Map(),audioBytes:new Map(),slow:0,clock:'',qualityDrops:0,table:null,tablePending:false,patterns:new WeakMap(),mosaicBuild:-1,tapeTexture:null,tapePending:false,tableDone:false,tapeDone:false,atlas:null,atlasBuild:-1,atlasBuilds:0,light:null,backdrop:null,lastDraw:0,lastControls:0,frameCost:0,frameGap:0,focusWarm:'',failedAtlas:null,collage:null,plan:null,finale:'auto'};
const cineClamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const cineEase=x=>{x=cineClamp(x);return x*x*x*(x*(x*6-15)+10)};
const cineMix=(a,b,t)=>a+(b-a)*t;
const cineP=(t,a,b)=>reducedAlbum()?(t>=a?1:0):cineEase((t-a)/(b-a));
const cineInter=(a,b,t)=>({x:cineMix(a.x,b.x,t),y:cineMix(a.y,b.y,t),z:cineMix(a.z,b.z,t)});
const CINE_LEX={
 en:{ending:['Every moment.','Every voice.','Every memory.','Made possible by you.'],moment:'One moment, many eyes',sample:'Sample memories — not from your event'},
 sq:{ending:['Çdo çast.','Çdo zë.','Çdo kujtim.','Krijuar me ndihmën tuaj.'],moment:'Një çast, shumë këndvështrime',sample:'Shembull me kujtime të sajuara'},
 mk:{ending:['Секој миг.','Секој глас.','Секој спомен.','Овозможено благодарение на вас.'],moment:'Еден миг, многу погледи',sample:'Пример спомени — не се од вашиот настан'},
 tr:{ending:['Her an.','Her ses.','Her anı.','Sizin sayenizde mümkün oldu.'],moment:'Bir an, birçok bakış',sample:'Örnek anılar — etkinliğinizden değil'}
};
const cineWords=()=>CINE_LEX[$('lang').value]||CINE_LEX.en;
// Bounded reveal planner. A film is a curated presentation, not a dump of
// every contribution. Keep the complete photo set for the closing composition.
const CINE_MAX_REVEAL=540,CINE_MAX_HEROES=64,CINE_PHOTO_SECONDS=3.6,CINE_VOICE_MAX=12;
function cineEvenPick(list,n){
  if(n>=list.length)return list.slice();
  if(n<=0)return [];
  return Array.from({length:n},(_,i)=>list[Math.min(list.length-1,Math.floor((i+.5)*list.length/n))]);
}
function cineNoteSeconds(m){return cineClamp(2.8+String(m.data).trim().split(/\s+/).length/2.8,5.4,8.5);}
function cineTapeSeconds(m){return cineClamp((Number(m.duration)||60)+2.2,4.8,CINE_VOICE_MAX);}
function cinePlan(memories){
  const photos=memories.filter(m=>m.type==='photo'),notes=memories.filter(m=>m.type==='note'),tapes=memories.filter(m=>m.type==='tape');
  const hero=cineEvenPick(photos,CINE_MAX_HEROES),fixed=5.5+18+10,available=CINE_MAX_REVEAL-fixed-hero.length*CINE_PHOTO_SECONDS;
  const sum=notes.reduce((a,m)=>a+cineNoteSeconds(m),0)+tapes.reduce((a,m)=>a+cineTapeSeconds(m),0);
  let keepNotes=notes,keepTapes=tapes;
  if(sum>available){
    // Share the remaining budget between handwritten and recorded memories.
    // Even sampling spans the event and keeps complete messages where they fit.
    const allocate=(list,budget,cost)=>{
      const count=Math.min(list.length,Math.floor(budget/Math.max(1,list.reduce((a,m)=>a+cost(m),0)/Math.max(1,list.length))));
      const selected=[];let used=0;
      for(const m of cineEvenPick(list,count))if(used+cost(m)<=budget){selected.push(m);used+=cost(m);}
      return [selected,used];
    };
    let used=0;[keepTapes,used]=allocate(tapes,notes.length?available*.55:available,cineTapeSeconds);
    [keepNotes]=allocate(notes,available-used,cineNoteSeconds);
  }
  const include=new Set([...hero,...keepNotes,...keepTapes]);
  return {photos,hero,notes:keepNotes,tapes:keepTapes,memories:memories.filter(m=>include.has(m)),curated:hero.length<photos.length||keepNotes.length<notes.length||keepTapes.length<tapes.length};
}
function cineFinaleStyle(count,choice=CINE.finale){
  const selected=['portrait','guest','signature','collage'].includes(choice)?choice:'auto';
  if(CINE.live){
    const mode=selected==='auto'?(CINE.liveCover?'guest':count>=30?'signature':'collage'):selected==='guest'||selected==='portrait'?(CINE.liveCover?'guest':'signature'):selected;
    if(count<30)return {kind:'collage',cover:mode==='collage'?null:mode};
    return {kind:mode,cover:null};
  }
  if(count<30)return {kind:'collage',cover:selected==='auto'||selected==='collage'?null:selected};
  return {kind:selected==='auto'?'portrait':selected,cover:null};
}
// Two independent, deterministic arrangements: the tabletop and the film.
// Notes and tapes remain interspersed even when submissions arrived in batches.
function cineShuffle(list,seed){
  const result=list.slice();
  for(let i=result.length-1;i>0;i--){const j=Math.floor(cineRand(seed+i*13.7)*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}
function cineInterleave(list,seed,getScene=x=>x){
  const photos=[],notes=[],tapes=[];
  for(const item of list){const s=getScene(item);(s.kind==='tape'?tapes:s.items[0]?.type==='photo'?photos:notes).push(item);}
  const p=cineShuffle(photos,seed+11),n=cineShuffle(notes,seed+37),v=cineShuffle(tapes,seed+71);
  // Space voices between letters and space both between photographs.
  const extras=[...n.map((item,i)=>({item,key:(i+.5)/n.length})),...v.map((item,i)=>({item,key:(i+.5)/v.length+.0001}))].sort((a,b)=>a.key-b.key).map(x=>x.item);
  if(!p.length)return extras;
  const slots=Array.from({length:p.length},()=>[]);
  for(let i=0;i<extras.length;i++)slots[Math.min(p.length-1,Math.floor((i+.5)*p.length/extras.length))].push(extras[i]);
  return p.flatMap((shot,i)=>[shot,...slots[i]]);
}
function makeCinemaScenes(memories){
  const plan=cinePlan(memories);CINE.plan=plan;const out=[{kind:'opening',duration:5.5}],groups=new Map(),moments=new Map();
  const photoShot=(m,mode='photos')=>out.push({kind:'page',mode,items:[m],duration:CINE_PHOTO_SECONDS});
  plan.memories.forEach((m,i)=>{
    if(!['photo','note','tape'].includes(m.type))return;
    if(m.type==='photo'&&m.momentKey){if(!moments.has(m.momentKey))moments.set(m.momentKey,[]);moments.get(m.momentKey).push(m);return;}
    const key=m.guestId||m.guest_id||Symbol(i);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);
  });
  for(const list of groups.values()){
    const photos=list.filter(m=>m.type==='photo'),notes=list.filter(m=>m.type==='note'),tapes=list.filter(m=>m.type==='tape');
    for(const tape of tapes){
      const items=[tape];
      if(notes.length&&String(notes[0].data).length<=96&&(Number(tape.duration)||60)>=6)items.push(notes.shift());
      out.push({kind:'tape',mode:items.length>1||photos.length?'living':'voice',items,duration:cineTapeSeconds(tape),budget:cineTapeSeconds(tape)});
    }
    for(const photo of photos)photoShot(photo);
    for(const note of notes)out.push({kind:'page',mode:'letter',items:[note],duration:cineNoteSeconds(note)});
  }
  for(const list of moments.values())for(const photo of list)photoShot(photo,list.length>1?'moment':'photos');
  const shots=cineInterleave(out.splice(1),171.3+plan.photos.length);
  out.push(...shots);
  const photos=plan.photos,style=cineFinaleStyle(photos.length);
  if(out.length>1)out.push({kind:'mosaic',mode:style.kind==='collage'?'collage':'mosaic',style:style.kind,coverStyle:style.cover,items:photos,duration:18});
  else out.push({kind:'empty',duration:4});
  out.push({kind:'ending',duration:10});
  return out;
}
function cineRatio(m){
  if(m.type==='photo'){const im=m.albumImage,r=im?(im.width||im.naturalWidth)/(im.height||im.naturalHeight):.9;return (r+.04)/(1+.092*r);}
  if(m.type==='tape')return 1.68;
  const n=String(m.data||'').length;return n<60?1.65:n<140?1.42:n<260?1.05:.76;
}
// A persistent, tactile tabletop. Print sizes and angles are stable for the
// entire film. Pack individual memories, never precomposed slideshow panels.
const cineRand=(n)=>{const x=Math.sin(n*91.73+37.92)*43758.5453;return x-Math.floor(x);};
function cineLayout(w,h){
  const ratio=w/h,wide=ratio>=1,key=[A.epoch,ratio.toFixed(3),A.scenes.length].join(':');
  if(CINE.layout?.epoch===A.epoch&&CINE.layout.wide===wide&&Math.abs(CINE.layout.ratio-ratio)/CINE.layout.ratio<.095&&CINE.layout.sceneCount===A.scenes.length&&CINE.layout.reduced===reducedAlbum())return CINE.layout;
  const min=Math.min(w,h),vw=w/min*1000,vh=h/min*1000;
  const gallery=A.scenes.map((s,i)=>({s,i})).filter(x=>['page','tape'].includes(x.s.kind));
  const groups=[],objects=[];
  const packing=cineInterleave(gallery,713.8+gallery.length,x=>x.s);
  for(const {s,i} of packing)for(const m of s.items){
    const q=objects.length,r=cineRatio(m),base=m.type==='tape'?280:m.type==='note'?340:350;
    const area=base*base*(.70+cineRand(q+232)*.71),height=Math.sqrt(area/r),width=height*r;
    objects.push({m,scene:i,ordinal:q,w:width,h:height,rotation:(cineRand(q+901)>.48?1:-1)*(.055+cineRand(q+44)*.21),zOrder:m.type==='photo'?0:m.type==='note'?1:2,envelope:m.type==='note'&&q%3!==1});
  }
  const total=objects.reduce((a,o)=>a+o.w*o.h,0);
  const target=Math.max(850,Math.sqrt(total*(wide?1.62:.65))*.96),rows=[];
  let row=[],used=0;
  for(const o of objects){
    const add=o.w*(row.length?.81:1);
    if(row.length>=2&&used+add>target*1.10){rows.push(row);row=[];used=0;}
    used+=o.w*(row.length?.81:1);row.push(o);
  }
  if(row.length)rows.push(row);
  // Independent spatial arrangement: alternate packing direction, not the playback direction.
  // Variable photo formats and note sizes break up any obvious grid.
  let y=0,prevHeight=0;
  rows.forEach((r,k)=>{
    const list=k%2?r.slice().reverse():r.slice(),height=Math.max(...r.map(o=>o.h));
    const rowWidth=list.reduce((a,o,i)=>a+o.w-(i?Math.min(o.w,list[i-1].w)*(.13+cineRand(o.ordinal+17)*.11):0),0);
    if(k)y+=(prevHeight+height)*.5*.76;
    const offset=(cineRand(k+610)-.5)*185;
    let x=(target-rowWidth)*.5+offset;
    // A short end row follows the snake rather than floating in the middle.
    if(k===rows.length-1&&k&&rowWidth<target*.65)x=k%2?target-rowWidth-35:35;
    list.forEach((o,i)=>{
      if(i)x-=Math.min(o.w,list[i-1].w)*(.13+cineRand(o.ordinal+17)*.11);
      o.x=x+o.w/2+(cineRand(o.ordinal+67)-.5)*44;
      o.y=y+(cineRand(o.ordinal+87)-.5)*height*.27;
      x+=o.w;
    });
    prevHeight=height;
  });
  const bounds=cineBounds(objects),bw=bounds.r-bounds.l,bh=bounds.b-bounds.t;
  function frame(o,zoom,dx=0,dy=0,focus=null){
    const z=zoom,hw=vw/z/2,hh=vh/z/2;
    // Let prints spill beyond the crop. Near the perimeter, favour a view
    // of the rest of the table instead of exposing bare wood.
    const lx=bounds.l+hw*.95,rx=bounds.r-hw*.95,ty=bounds.t+hh*.95,by=bounds.b-hh*.95;
    let x=lx<=rx?cineClamp(o.x+dx,lx,rx):(bounds.l+bounds.r)/2,y=ty<=by?cineClamp(o.y+dy,ty,by):(bounds.t+bounds.b)/2;
    if(focus){
      const ax=Math.max(0,hw*.94-(focus.r-focus.l)/2),ay=Math.max(0,hh*.94-(focus.b-focus.t)/2),cx=(focus.l+focus.r)/2,cy=(focus.t+focus.b)/2;
      x=cineClamp(x,cx-ax,cx+ax);y=cineClamp(y,cy-ay,cy+ay);
    }
    return {x,y,z};
  }
  for(const {s,i} of gallery){
    const members=objects.filter(o=>o.scene===i),photoOnly=members.every(o=>o.m.type==='photo');
    const points=members.map(o=>{
      const b=cineBounds([o]);
      const z=photoOnly?Math.min(2.80,vw*(wide?.71:.78)/(b.r-b.l),vh*.73/(b.b-b.t)):
        Math.min(1.87,vw*.77/(b.r-b.l),vh*.66/(b.b-b.t));
      // Center the photo itself instead of privileging neighbouring prints.
      if(photoOnly){
        const zoom=z*.96,safe=frame(o,zoom,0,0,b);
        // Keep the print prominent while looking slightly inward from
        // the outer edge of the table, instead of showing bare wood.
        return {x:cineClamp(safe.x,o.x-vw/zoom*.065,o.x+vw/zoom*.065),y:cineClamp(safe.y,o.y-vh/zoom*.105,o.y+vh/zoom*.105),z:zoom};
      }
      return frame(o,z,0,0,b);
    });
    // Keep a tape (and its associated letter) in view while its voice plays.
    if(s.kind==='tape'){
      const focus=members[0],b=cineBounds(members),fb=cineBounds([focus]),z=Math.min(1.58,vw*.85/(b.r-b.l),vh*.80/(b.b-b.t));
      const p=frame({x:(b.l+b.r)/2,y:(b.t+b.b)/2},z,0,0,b);
      const tapeZoom=Math.min(1.48,vw*.72/(fb.r-fb.l),vh*.65/(fb.b-fb.t));
      points.splice(0,points.length,p,frame(focus,tapeZoom,10,-8,fb));
    }else if(members.length===1){
      const p=points[0];
      if(photoOnly)points.push({x:p.x+3,y:p.y-4,z:p.z*1.045});
      else points.push(frame(members[0],p.z*1.035,10,-13,cineBounds(members)));
    }
    groups.push({i,start:points[0],end:points.at(-1),points,members,mode:s.mode});
  }
  const overview={x:(bounds.l+bounds.r)/2,y:(bounds.t+bounds.b)/2,z:Math.min(vw*.97/Math.max(1,bw),vh*.92/Math.max(1,bh),1.22)};
  const drawOrder=objects.slice().sort((a,b)=>a.zOrder-b.zOrder||a.ordinal-b.ordinal);
  const layout={key,epoch:A.epoch,ratio,sceneCount:A.scenes.length,reduced:reducedAlbum(),vw,vh,wide,groups,objects,drawOrder,overview,byIndex:new Map(groups.map(g=>[g.i,g]))};
  CINE.layout=layout;return layout;
}
function cineBounds(objects){
  if(!objects.length)return {l:-1,r:1,t:-1,b:1};
  const bounds=objects.map(o=>{
    const a=Math.abs(o.rotation||0),x=(o.w*Math.cos(a)+o.h*Math.sin(a))/2,y=(o.w*Math.sin(a)+o.h*Math.cos(a))/2;
    return {l:o.x-x,r:o.x+x,t:o.y-y,b:o.y+y};
  });
  return {l:Math.min(...bounds.map(o=>o.l)),r:Math.max(...bounds.map(o=>o.r)),t:Math.min(...bounds.map(o=>o.t)),b:Math.max(...bounds.map(o=>o.b))};
}
function cineTravel(group,prior,duration){
  const photo=group.members.length===1&&group.members[0].m.type==='photo';
  const distance=Math.hypot(group.start.x-prior.x,group.start.y-prior.y);
  return photo?cineClamp(.92+distance/1500,.92,1.76):Math.min(1.85,duration*.30,.98+distance/1450);
}
function cineCamera(layout,index,t){
  const group=layout.byIndex.get(index);
  if(!group)return layout.groups[0]?.start||layout.overview;
  const n=layout.groups.indexOf(group),prior=n>0?layout.groups[n-1].end:group.start;
  if(reducedAlbum())return group.start;
  const scene=A.scenes[index],dur=scene.duration,singlePhoto=group.members.length===1&&group.members[0].m.type==='photo';
  const travel=cineTravel(group,prior,dur);
  if(t<travel){
    const u=cineClamp(t/travel),p=cineEase(u),cam=cineInter(prior,group.start,p);
    const dx=group.start.x-prior.x,dy=group.start.y-prior.y,distance=Math.hypot(dx,dy);
    // Long lateral leaps pull back briefly, then settle into the next print.
    // A gentle curved route prevents a mechanical left-to-right scan.
    const bend=Math.sin(Math.PI*p)**2,span=Math.min(70,distance*.07)*(cineRand(index+92)>.5?1:-1);
    if(distance>1){cam.x+=-dy/distance*span*bend;cam.y+=dx/distance*span*bend;}
    const wide=Math.min(cam.z,Math.max(layout.overview.z*1.24,Math.min(prior.z,group.start.z)/(1+distance/650)));
    const pullback=cineEase(u/.30)*cineEase((1-u)/.30);
    cam.z=cineMix(cam.z,wide,pullback*cineClamp((distance-250)/500));
    return cam;
  }
  if(singlePhoto)return cineInter(group.start,group.end,cineEase((t-travel)/Math.max(.1,dur-travel)));
  // Slide past each print in the same world. Curved Catmull-Rom tracking
  // makes each shot a continuous camera movement, rather than stop/start cuts.
  const points=group.points,p=cineEase((t-travel)/Math.max(.1,dur-travel))*(points.length-1);
  const j=Math.min(points.length-2,Math.floor(p)),u=cineClamp(p-j),a=points[Math.max(0,j-1)],b=points[j],c=points[j+1],d=points[Math.min(points.length-1,j+2)];
  const value=k=>.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u);
  return {x:value('x'),y:value('y'),z:Math.max(.25,value('z'))};
}
function cineProject(o,cam,w,h){
  const k=Math.min(w,h)/1000*cam.z;
  return {x:w/2+(o.x-cam.x)*k,y:h/2+(o.y-cam.y)*k,w:o.w*k,h:o.h*k,rotation:o.rotation};
}
function cineBackground(g,w,h){
  const ratio=w/h;
  if(!CINE.backdrop||Math.abs(CINE.backdrop.ratio-ratio)>.008){
    const c=magicCanvas(Math.min(384,Math.round(384*ratio)),Math.min(384,Math.round(384/ratio))),ctx=c.getContext('2d');
    // Keep the exact composition ratio, even for narrow screens.
    c.width=ratio>=1?384:Math.round(384*ratio);c.height=ratio>=1?Math.round(384/ratio):384;
    const u=c.width,v=c.height;
    ctx.fillStyle='#080809';ctx.fillRect(0,0,u,v);
    const grad=ctx.createRadialGradient(u*.48,v*.45,0,u*.48,v*.45,Math.hypot(u,v)*.60);
    grad.addColorStop(0,'#141313');grad.addColorStop(.65,'#09090a');grad.addColorStop(1,'#030304');
    ctx.fillStyle=grad;ctx.fillRect(0,0,u,v);CINE.backdrop={ratio,canvas:c};
  }
  g.drawImage(CINE.backdrop.canvas,0,0,w,h);
}
// The wood is anchored to the same world coordinates as the memories, not the screen.
function cineLoadTable(){
  if(CINE.table||CINE.tablePending)return;
  CINE.tablePending=true;
  const im=new Image();
  im.onload=()=>{
    // Mirror at the outer edges so no hard seams cross the moving camera.
    const tw=im.naturalWidth,th=im.naturalHeight,tile=magicCanvas(tw*2,th*2),g=tile.getContext('2d');
    for(let y=0;y<2;y++)for(let x=0;x<2;x++){
      g.save();g.translate((x+x%2)*tw,(y+y%2)*th);g.scale(x?-1:1,y?-1:1);g.drawImage(im,0,0,tw,th);g.restore();
    }
    CINE.table={tile,unit:2400/tw};CINE.tableDone=true;CINE.patterns=new WeakMap();if(!A.started)cineReleaseAtlas();
    if(document.body.classList.contains('cinema-album')&&!A.playing)drawAlbum();
  };
  im.onerror=()=>{CINE.tablePending=false;CINE.tableDone=true;};
  im.src='album/cinema-table.jpg?v=1';
}
function cineTable(g,w,h,cam,alpha=1){
  if(alpha<.001||!cam)return;
  const k=Math.min(w,h)/1000*cam.z;
  g.save();g.globalAlpha*=alpha;
  g.fillStyle='#30241f';g.fillRect(0,0,w,h);
  if(CINE.table){
    const unit=CINE.table.unit,scale=k*unit;
    let pattern=CINE.patterns.get(g);
    if(!pattern){pattern=g.createPattern(CINE.table.tile,'repeat');if(pattern)CINE.patterns.set(g,pattern);}
    if(pattern){
      g.save();g.translate(w/2-cam.x*k,h/2-cam.y*k);g.scale(scale,scale);
      g.fillStyle=pattern;g.fillRect((cam.x-w/(2*k))/unit-1,(cam.y-h/(2*k))/unit-1,w/scale+2,h/scale+2);g.restore();
    }
  }
  // Soft overhead warm illumination and a restrained lens falloff; grain remains visible in the dark.
  const light=g.createRadialGradient(w*.38,h*.31,0,w*.43,h*.38,Math.hypot(w,h)*.76);
  light.addColorStop(0,'rgba(237,197,146,.105)');light.addColorStop(.45,'rgba(139,105,73,.025)');light.addColorStop(1,'rgba(5,4,4,.57)');
  g.fillStyle=light;g.fillRect(0,0,w,h);
  const edge=g.createRadialGradient(w*.5,h*.47,Math.min(w,h)*.18,w*.5,h*.47,Math.hypot(w,h)*.63);
  edge.addColorStop(0,'rgba(0,0,0,0)');edge.addColorStop(.75,'rgba(0,0,0,.08)');edge.addColorStop(1,'rgba(0,0,0,.31)');
  g.fillStyle=edge;g.fillRect(0,0,w,h);g.restore();
}
function cineLoadTape(){
  if(CINE.tapeTexture||CINE.tapePending)return;
  CINE.tapePending=true;const im=new Image();
  im.onload=()=>{CINE.tapeTexture=im;CINE.tapeDone=true;cineClearSprites();if(!A.started)cineReleaseAtlas();if(document.body.classList.contains('cinema-album')&&!A.playing)drawAlbum();};
  im.onerror=()=>{CINE.tapePending=false;CINE.tapeDone=true;};im.src='album/cinema-cassette.webp?v=1';
}
function cineTapePhoto(g,m,x,y,w,h,t){
  const im=CINE.tapeTexture;
  if(!im){drawTapeA(g,m,x,y,w,h,t);return;}
  const k=Math.min(w/im.naturalWidth,h/im.naturalHeight),dw=im.naturalWidth*k,dh=im.naturalHeight*k;
  const lx=x+(w-dw)/2,ly=y+(h-dh)/2;
  g.save();g.shadowColor='rgba(4,2,1,.75)';g.shadowBlur=dw*.022;g.shadowOffsetX=dw*.006;g.shadowOffsetY=dw*.015;
  g.drawImage(im,lx,ly,dw,dh);g.shadowColor='transparent';
  const name=m.guest||'';
  fitTextA(g,name,lx+dw*.5,ly+dh*.193,dw*.78,dh*.112,5,'#3d352e','Caveat, cursive');
  fitTextA(g,A.name,lx+dw*.5,ly+dh*.281,dw*.78,dh*.046,4,'#76634d','Caveat, cursive');
  g.restore();
}
function cineTapeReels(g,x,y,w,h,t){
  const im=CINE.tapeTexture;if(!im||t<=0||reducedAlbum())return;
  const k=Math.min(w/im.naturalWidth,h/im.naturalHeight),dw=im.naturalWidth*k,dh=im.naturalHeight*k,lx=x+(w-dw)/2,ly=y+(h-dh)/2;
  for(const [u,v,speed] of [[.283,.488,1.8],[.701,.488,1.25]]){
    const cx=lx+u*dw,cy=ly+v*dh,rad=dh*.105,sr=rad/k;
    g.save();g.beginPath();g.arc(cx,cy,rad,0,Math.PI*2);g.clip();g.translate(cx,cy);g.rotate(t*speed);
    g.drawImage(im,u*im.naturalWidth-sr,v*im.naturalHeight-sr,sr*2,sr*2,-rad,-rad,rad*2,rad*2);g.restore();
  }
}
function cineRealLetter(g,m,x,y,w,h,seed){
  const pw=w*.96,ph=h*.94,lx=x+(w-pw)/2,ly=y+(h-ph)/2,pad=pw*.113,ink='#2d3d4b',font='Caveat, "Segoe Print", cursive';
  const edge=Math.max(.4,pw*.0018),q=(i)=>cineRand(seed*43+i)*edge;
  g.save();g.beginPath();g.moveTo(lx+q(1),ly+q(2));g.lineTo(lx+pw*.49,ly-q(3));g.lineTo(lx+pw-q(4),ly+q(5));g.lineTo(lx+pw+q(6),ly+ph*.58);g.lineTo(lx+pw-q(7),ly+ph-q(8));g.lineTo(lx+pw*.42,ly+ph+q(9));g.lineTo(lx-q(10),ly+ph-q(11));g.closePath();
  g.shadowColor='rgba(11,5,1,.67)';g.shadowBlur=Math.min(pw,ph)*.036;g.shadowOffsetX=pw*.006;g.shadowOffsetY=ph*.017;
  const paper=g.createLinearGradient(lx,ly,lx+pw,ly+ph);paper.addColorStop(0,'#f3e9d7');paper.addColorStop(.48,'#eae0cd');paper.addColorStop(1,'#e4d6bc');
  g.fillStyle=paper;g.fill();g.shadowColor='transparent';g.clip();
  // Fine paper fibres and a faint crease add tactility, without cartoon torn edges.
  for(let i=0;i<850;i++){const px=lx+cineRand(seed*699+i*2)*pw,py=ly+cineRand(seed*499+i*2+1)*ph;g.fillStyle=i%3?'rgba(91,67,35,.032)':'rgba(255,255,255,.15)';g.fillRect(px,py,Math.max(.35,pw*.0017),Math.max(.35,ph*.0015));}
  const crease=ly+ph*.62,fold=g.createLinearGradient(0,crease-2,0,crease+3);fold.addColorStop(0,'#8d775700');fold.addColorStop(.48,'#8d775719');fold.addColorStop(.56,'#fff9e94a');fold.addColorStop(1,'#fff9e900');g.fillStyle=fold;g.fillRect(lx,crease-2,pw,5);
  let z=Math.min(pw*.082,ph*.105),lines;
  for(;z>5;z-=.5){g.font=z+'px '+font;lines=wrapA(g,String(m.data||''),pw-2*pad);if(lines.length*z*1.33+z*2.2<ph*.78)break;}
  const first=ly+(ph-(lines.length*z*1.33+z*1.7))/2+z*.65;
  for(let i=0;i<lines.length;i++)textA(g,lines[i],lx+pad,first+i*z*1.33,z,ink,font,'left');
  fitTextA(g,m.guest,lx+pw*.59,first+lines.length*z*1.33+z*.46,pw*.67,z*1.02,5,ink,'Marck Script, Caveat, cursive');
  g.restore();
}
function cineClearSprites(){
  for(const entry of CINE.sprites.values()){entry.canvas.width=1;entry.canvas.height=1;}
  CINE.sprites.clear();CINE.pixels=0;
}
function cineReleaseAtlas(){
  if(CINE.atlas?.canvas){CINE.atlas.canvas.width=1;CINE.atlas.canvas.height=1;}
  if(CINE.atlas?.soft){CINE.atlas.soft.width=1;CINE.atlas.soft.height=1;}
  CINE.atlas=null;
}
function cineSprite(o,detail,fixed=false){
  const level=fixed?detail:detail<150?160:detail<360?360:760,key=[o.ordinal,o.w.toFixed(0),o.h.toFixed(0),level].join(':');
  if(CINE.sprites.has(key)){const entry=CINE.sprites.get(key);CINE.sprites.delete(key);CINE.sprites.set(key,entry);return entry;}
  const border=.075,scale=level/Math.max(o.w,o.h),w=Math.max(4,Math.round(o.w*scale)),h=Math.max(4,Math.round(o.h*scale)),pad=Math.max(4,Math.round(Math.max(w,h)*border));
  const c=magicCanvas(w+pad*2,h+pad*2),g=c.getContext('2d'),m=o.m;
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  if(m.type==='photo'){
    const im=m.albumImage,b=Math.max(2,w*.021),bottom=Math.max(7,w*.053);
    g.shadowColor='#080400c9';g.shadowBlur=pad*.64;g.shadowOffsetX=pad*.13;g.shadowOffsetY=pad*.24;
    const paper=g.createLinearGradient(pad,pad,pad+w,pad+h);
    paper.addColorStop(0,'#f5ede0');paper.addColorStop(.65,'#eae0d0');paper.addColorStop(1,'#dbccb6');
    fillA(g,pad,pad,w,h,Math.max(.3,w*.001),paper);g.shadowColor='transparent';
    g.strokeStyle='rgba(255,255,255,.50)';g.lineWidth=Math.max(.4,w*.0014);g.strokeRect(pad+.6,pad+.6,w-1.2,h-1.2);
    if(im){const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight,k=Math.min((w-2*b)/iw,(h-b-bottom)/ih);g.drawImage(im,pad+(w-iw*k)/2,pad+b+((h-b-bottom)-ih*k)/2,iw*k,ih*k);}
    fitTextA(g,m.guest,pad+w/2,pad+h-bottom*.49,w-2*b,Math.min(bottom*.72,w*.06),6,'#4a4136','Caveat, cursive');
  }else if(m.type==='note'){
    cineRealLetter(g,m,pad,pad,w,h,o.ordinal);
  }else cineTapePhoto(g,m,pad,pad,w,h,0);
  const pixels=c.width*c.height;const entry={canvas:c,pixels,innerW:w,innerH:h};CINE.sprites.set(key,entry);CINE.pixels+=pixels;
  while(CINE.pixels>(CINE.atlas?12e6:7e6)&&CINE.sprites.size>1){const k=CINE.sprites.keys().next().value;const old=CINE.sprites.get(k);CINE.pixels-=old.pixels;old.canvas.width=1;old.canvas.height=1;CINE.sprites.delete(k);}
  return entry;
}
function cineDrawCard(g,o,p,t,opacity=1,active=false){
  if(p.w<3||p.h<3||opacity<=.001)return;
  g.save();g.globalAlpha*=opacity;g.translate(p.x,p.y);g.rotate(reducedAlbum()?0:p.rotation);
  if(o.m.type==='tape'&&active&&t>=0&&!CINE.tapeTexture)drawTapeA(g,o.m,-p.w/2,-p.h/2,p.w,p.h,Math.max(0,t-2.25));
  else{
    const spr=cineSprite(o,Math.max(p.w,p.h)),sw=p.w*spr.canvas.width/spr.innerW,sh=p.h*spr.canvas.height/spr.innerH;
    g.drawImage(spr.canvas,-sw/2,-sh/2,sw,sh);
    if(o.m.type==='tape'&&active)cineTapeReels(g,-p.w/2,-p.h/2,p.w,p.h,Math.max(0,t-2.25));
  }
  g.restore();
}
function cineEnvelope(g,o,p,alpha){
  g.save();g.globalAlpha*=alpha;g.translate(p.x+p.w*.15,p.y+p.h*.15);g.rotate(p.rotation-.16);
  const w=p.w*1.04,h=p.h*.84,x=-w/2,y=-h/2;
  const paper=g.createLinearGradient(x,y,x+w,y+h);paper.addColorStop(0,'#9c825e');paper.addColorStop(.55,'#b69b75');paper.addColorStop(1,'#80694c');
  g.shadowColor='#080400ba';g.shadowBlur=Math.min(w,h)*.045;g.shadowOffsetY=h*.025;g.fillStyle=paper;g.fillRect(x,y,w,h);g.shadowColor='transparent';
  g.strokeStyle='#67503364';g.lineWidth=Math.max(.5,w*.004);g.beginPath();g.moveTo(x,y+h);g.lineTo(0,y+h*.34);g.lineTo(x+w,y+h);g.stroke();
  g.fillStyle='#bda17a';g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);g.lineTo(0,y+h*.58);g.closePath();g.fill();g.stroke();g.restore();
}
function cineLight(g,w,h,alpha=1){
  const ratio=w/h;
  if(!CINE.light||Math.abs(CINE.light.ratio-ratio)>.008){
    const u=ratio>=1?384:Math.round(384*ratio),v=ratio>=1?Math.round(384/ratio):384;
    const c=magicCanvas(u,v),ctx=c.getContext('2d');
    const light=ctx.createRadialGradient(u*.49,v*.46,Math.min(u,v)*.15,u*.49,v*.46,Math.hypot(u,v)*.56);
    light.addColorStop(0,'rgba(34,21,9,0)');light.addColorStop(.42,'rgba(39,24,12,.13)');light.addColorStop(.78,'rgba(18,12,8,.39)');light.addColorStop(1,'rgba(6,4,3,.65)');
    ctx.fillStyle=light;ctx.fillRect(0,0,u,v);CINE.light={ratio,canvas:c};
  }
  g.save();g.globalAlpha*=alpha;g.drawImage(CINE.light.canvas,0,0,w,h);g.restore();
}
// Build an opaque, resolution-bounded world image BEFORE playback. Each
// frame only crops/scales that static surface, rather than painting 53
// rotated cards, paper fibres, shadows, repeated wood and gradients again.
// A small, prefiltered copy of the same tabletop supplies optical depth of
// field. Do the Gaussian blur once at load/resize, never on an animation frame.
// The separable filter works even on WebKit versions without canvas.filter.
function cineSoftAtlas(source){
  let c;
  try{
    const w=Math.max(1,Math.round(source.width/3)),h=Math.max(1,Math.round(source.height/3));
    c=magicCanvas(w,h);const g=c.getContext('2d',{alpha:false});
    if(!g)throw Error('Soft surface unavailable');
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(source,0,0,w,h);
    const im=g.getImageData(0,0,w,h),d=im.data,tmp=new Uint8ClampedArray(d.length);
    for(let y=0;y<h;y++){
      const row=y*w*4;
      for(let x=0;x<w;x++){
        const i=row+x*4,b=row+Math.max(0,x-1)*4,e=row+Math.min(w-1,x+1)*4;
        for(let k=0;k<3;k++)tmp[i+k]=(d[b+k]+2*d[i+k]+d[e+k])/4;
        tmp[i+3]=255;
      }
    }
    for(let y=0;y<h;y++){
      const row=y*w*4,b=Math.max(0,y-1)*w*4,e=Math.min(h-1,y+1)*w*4;
      for(let x=0;x<w*4;x+=4){
        for(let k=0;k<3;k++)d[row+x+k]=(tmp[b+x+k]+2*tmp[row+x+k]+tmp[e+x+k])/4;
        d[row+x+3]=255;
      }
    }
    g.putImageData(im,0,0);return c;
  }catch(e){if(c){c.width=1;c.height=1;}return null;}
}
function cineBuildAtlas(l){
  if(CINE.atlas?.layout===l)return CINE.atlas;
  if(CINE.failedAtlas===l)return null;
  cineReleaseAtlas();
  if(!l.objects.length)return null;
  const b=cineBounds(l.objects),poses=[l.overview,...l.groups.flatMap(q=>q.points)];
  let x0=b.l-150,x1=b.r+150,y0=b.t-150,y1=b.b+150;
  for(const cam of poses){
    x0=Math.min(x0,cam.x-l.vw/(2*cam.z)-65);x1=Math.max(x1,cam.x+l.vw/(2*cam.z)+65);
    y0=Math.min(y0,cam.y-l.vh/(2*cam.z)-65);y1=Math.max(y1,cam.y+l.vh/(2*cam.z)+65);
  }
  const ww=x1-x0,hh=y1-y0,scale=Math.min(1.45,Math.sqrt(6.4e6/(ww*hh)),4000/Math.max(ww,hh));
  let c;
  try{
    c=magicCanvas(Math.ceil(ww*scale),Math.ceil(hh*scale));const g=c.getContext('2d',{alpha:false});
    if(!g)throw Error('Canvas unavailable');
    g.fillStyle='#30241f';g.fillRect(0,0,c.width,c.height);
    if(CINE.table){
      const unit=CINE.table.unit,pat=g.createPattern(CINE.table.tile,'repeat');
      if(pat){
        g.save();g.translate(-x0*scale,-y0*scale);g.scale(unit*scale,unit*scale);
        g.fillStyle=pat;g.fillRect(x0/unit-2,y0/unit-2,ww/unit+4,hh/unit+4);g.restore();
      }
    }
    g.fillStyle='rgba(23,14,9,.16)';g.fillRect(0,0,c.width,c.height);
    for(const o of l.drawOrder){
      const p={x:(o.x-x0)*scale,y:(o.y-y0)*scale,w:o.w*scale,h:o.h*scale,rotation:o.rotation};
      if(o.envelope)cineEnvelope(g,o,p,1);
      cineDrawCard(g,o,p,-1,1,false);
    }
    // A lightweight readback confirms the backing surface actually exists.
    // No readbacks occur during playback.
    g.getImageData(0,0,1,1);
    CINE.atlas={layout:l,canvas:c,soft:reducedAlbum()?null:cineSoftAtlas(c),x:x0,y:y0,scale,w:c.width/scale,h:c.height/scale};
    CINE.atlasBuilds++;return CINE.atlas;
  }catch(e){if(c){c.width=1;c.height=1;}CINE.failedAtlas=l;return null;}
  finally{cineClearSprites();}
}
function cinePhotoAt(l,index){
  const q=l.byIndex.get(index);return q?.members.length===1&&q.members[0].m.type==='photo'?q.members[0]:null;
}
function cineFocusLevel(l,w=$('albumCanvas').width,h=$('albumCanvas').height){
  return Math.round(Math.max(720,Math.min(1440,Math.min(w,h)*1.28)));
}
function cineWarmFocus(l,index,immediate=false){
  const level=cineFocusLevel(l),key=l.key+':'+level+':'+index;if(CINE.focusWarm===key)return;
  CINE.focusWarm=key;
  const warm=()=>{
    if(CINE.layout!==l||A.epoch!==l.epoch||CINE.focusWarm!==key)return;
    const previous=cinePhotoAt(l,index-1);if(previous)cineSprite(previous,level,true);
    const upcoming=l.groups.filter(q=>q.i>=index&&cinePhotoAt(l,q.i)).slice(0,3);
    for(const q of upcoming)cineSprite(q.members[0],level,true);
    if(!upcoming.length&&CINE.mosaic?.ok){const anchor=cineRevealAnchor(l,CINE.mosaic);if(anchor)cineSprite(anchor.o,level,true);}
  };
  if(immediate)warm();else if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:700});else setTimeout(warm,80);
}
function cineLift(g,l,o,cam,w,h,amount){
  if(!o||amount<.002)return;
  const p=cineProject(o,cam,w,h),spr=cineSprite(o,cineFocusLevel(l,w,h),true);
  // Seconds of sustained, readable focus. A tiny lift makes the entire
  // original print visible above the neighbouring memories, then settles
  // back in the exact same position. No flying panels or abrupt cuts.
  const scale=1+.028*amount,sw=p.w*spr.canvas.width/spr.innerW*scale,sh=p.h*spr.canvas.height/spr.innerH*scale;
  g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium';g.globalAlpha*=amount;g.translate(p.x,p.y-3*amount);g.rotate(reducedAlbum()?0:p.rotation);
  g.drawImage(spr.canvas,-sw/2,-sh/2,sw,sh);g.restore();
}
// Unfocus before the camera begins travelling, then rack focus in only
// as the new camera position settles. Leave notes, tapes and the finale crisp.
function cineDepthAmount(l,index,t){
  if(reducedAlbum()||!cinePhotoAt(l,index))return 0;
  const q=l.byIndex.get(index),prior=l.byIndex.get(index-1)?.end||q.start,dur=A.scenes[index].duration;
  const travel=cineTravel(q,prior,dur);
  return cineP(t,travel-.12,travel+.48)*(1-cineP(t,dur-.55,dur));
}
function cineRenderTable(g,l,cam,w,h,index,t,alpha=1){
  if(alpha<.001)return;
  const a=cineBuildAtlas(l);
  if(!a){
    cineTable(g,w,h,cam,alpha);cineDrawWall(g,l,cam,w,h,index,t,alpha);return;
  }
  const k=Math.min(w,h)/1000*cam.z,b={x:w/2+(a.x-cam.x)*k,y:h/2+(a.y-cam.y)*k,w:a.w*k,h:a.h*k};
  g.save();g.globalAlpha*=alpha;g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
  if(b.x>0||b.y>0||b.x+b.w<w||b.y+b.h<h){g.fillStyle='#30241f';g.fillRect(0,0,w,h);}
  const depth=a.soft?cineDepthAmount(l,index,t):0;
  // At full focus there is still only ONE background draw. The brief
  // rack-focus transition blends the two cached textures; no live blur,
  // image readback, or animation-time surface allocation.
  if(depth<.999)cineCropCanvas(g,a.canvas,b,w,h);
  if(depth>.001){
    g.save();g.globalAlpha*=depth;cineCropCanvas(g,a.soft,b,w,h);g.restore();
  }
  const q=l.byIndex.get(index),priorGroup=l.byIndex.get(index-1),prior=priorGroup?.end||q?.start;
  const photo=cinePhotoAt(l,index),previous=cinePhotoAt(l,index-1);
  if(previous&&!reducedAlbum())cineLift(g,l,previous,cam,w,h,1-cineP(t,0,.82));
  if(photo){
    const travel=cineTravel(q,prior,A.scenes[index].duration);
    cineLift(g,l,photo,cam,w,h,cineP(t,travel*.50,travel+.26));
  }
  if(A.scenes[index]?.kind==='mosaic'&&CINE.mosaic?.ok&&t>=3.05){
    const anchor=cineRevealAnchor(l,CINE.mosaic);
    if(anchor)cineLift(g,l,anchor.o,cam,w,h,cineP(t,3.05,4.35));
  }
  // Tapes remain physical objects: only the two moving reels are drawn live.
  const group=l.byIndex.get(index);
  if(t>1.55&&group&&CINE.tapeTexture){
    const o=group.members.find(o=>o.m.type==='tape');
    if(o){const p=cineProject(o,cam,w,h);g.save();g.translate(p.x,p.y);g.rotate(reducedAlbum()?0:p.rotation);cineTapeReels(g,-p.w/2,-p.h/2,p.w,p.h,t-1.55);g.restore();}
  }
  g.restore();cineLight(g,w,h,alpha);
}
function cineDrawWall(g,l,cam,w,h,index,t,alpha=1){
  // A real table is already laid out; the travelling camera discovers the memories.
  // No cards pop into existence, scale up, or fly around the table.
  for(const o of l.drawOrder){
    const current=o.scene===index,p=cineProject(o,cam,w,h);
    const a=Math.abs(p.rotation),ex=(p.w*Math.cos(a)+p.h*Math.sin(a))*.55,ey=(p.w*Math.sin(a)+p.h*Math.cos(a))*.55;
    if(p.x+ex<0||p.x-ex>w||p.y+ey<0||p.y-ey>h)continue;
    if(o.envelope)cineEnvelope(g,o,p,alpha);
    cineDrawCard(g,o,p,current?t:-1,alpha,current&&o.m.type==='tape');
  }
  cineLight(g,w,h,alpha);
}
function cineCrop(g,im,x,y,w,h){
  const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight,k=Math.max(w/iw,h/ih);
  const sw=w/k,sh=h/k;g.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h);
}
function cineMosaic(photos,target){
  if(CINE.mosaic&&CINE.mosaic.epoch===A.epoch&&CINE.mosaic.count===photos.length&&CINE.mosaic.target===target)return CINE.mosaic;
  const result={epoch:A.epoch,count:photos.length,target,ok:false,reason:'insufficient'};
  const unique=[...new Set(photos)].filter(m=>m.albumImage);
  if(unique.length<8||!target){CINE.mosaic=result;return result;}
  try{
    const ratio=(target.naturalWidth||target.width)/(target.naturalHeight||target.height);
    const cols=Math.min(80,Math.max(ratio<1?60:68,Math.ceil(Math.sqrt(unique.length*ratio*1.4)))),rows=Math.max(1,Math.round(cols/ratio)),cell=20,N=cols*rows;
    if(N<unique.length){result.reason='too_many';CINE.mosaic=result;return result;}
    const thumb=magicCanvas(12,12),tg=thumb.getContext('2d',{willReadFrequently:true}),sm=magicCanvas(cols,rows),sg=sm.getContext('2d',{willReadFrequently:true});
    sg.drawImage(target,0,0,cols,rows);const rgb=sg.getImageData(0,0,cols,rows).data;
    const shared=new Map(),tiles=unique.map(m=>{
      const cached=shared.get(m.albumImage);
      if(cached)return {m,...cached,used:0};
      cineCrop(tg,m.albumImage,0,0,12,12);const d=tg.getImageData(0,0,12,12).data,avg=[0,0,0];
      for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)avg[j]+=d[i+j]/144;
      let tileImage=null;if(unique.length<=100){tileImage=magicCanvas(cell,cell);cineCrop(tileImage.getContext('2d'),m.albumImage,0,0,cell,cell);}
      let medium=null,large=null;
      if(unique.length<=64){medium=magicCanvas(128,128);cineCrop(medium.getContext('2d'),m.albumImage,0,0,128,128);large=magicCanvas(320,320);cineCrop(large.getContext('2d'),m.albumImage,0,0,320,320);}
      const source={avg,image:tileImage,medium,large};shared.set(m.albumImage,source);return {m,...source,used:0};
    });
    const distance=(i,t)=>{const j=i*4;return (rgb[j]-t.avg[0])**2+(rgb[j+1]-t.avg[1])**2+(rgb[j+2]-t.avg[2])**2};
    const picked=new Int32Array(N);picked.fill(-1);const reserved=new Map();
    // Reserve one color-appropriate cell for every unique photo, before choosing repeats.
    tiles.forEach((tile,k)=>{let best=-1,score=Infinity;for(let i=0;i<N;i++)if(picked[i]<0){const d=distance(i,tile);if(d<score){best=i;score=d;}}if(best>=0){picked[best]=k;tile.used++;reserved.set(tile.m,best);}});
    const c=magicCanvas(cols*cell,rows*cell),g=c.getContext('2d');let error=0;
    for(let i=0;i<N;i++){
      const x=i%cols,y=Math.floor(i/cols),j=i*4;let best=picked[i];
      if(best<0){let score=Infinity;for(let k=0;k<tiles.length;k++){
        const tile=tiles[k],d=distance(i,tile)+tile.used*18+((x>0&&picked[i-1]===k)||(y>0&&picked[i-cols]===k)?5000:0);
        if(d<score){score=d;best=k;}
      }picked[i]=best;tiles[best].used++;}
      const tile=tiles[best];error+=distance(i,tile);
      if(tile.image)g.drawImage(tile.image,x*cell,y*cell);else cineCrop(g,tile.m.albumImage,x*cell,y*cell,cell,cell);
      // Tint only the derived mosaic cell, never the original contribution.
      g.fillStyle='rgba('+rgb[j]+','+rgb[j+1]+','+rgb[j+2]+',0.38)';g.fillRect(x*cell,y*cell,cell,cell);
    }
    const rms=Math.sqrt(error/(3*N));
    // Conservative fallback for extremely mismatched source palettes.
    if(rms>103&&!target.cineSignature){result.reason='color_match';result.rms=rms;CINE.mosaic=result;return result;}
    // Introduce exact spatial detail from the reference, rather than just pixel-averaged colors.
    g.save();g.globalAlpha=.17;g.imageSmoothingQuality='high';g.drawImage(target,0,0,c.width,c.height);g.restore();
    // A sharp photographic finish: the mosaic remains a fine texture over the high-resolution portrait.
    const detail=magicCanvas(c.width,c.height),dg=detail.getContext('2d');
    dg.imageSmoothingQuality='high';dg.drawImage(target,0,0,detail.width,detail.height);
    dg.globalAlpha=target.cineSignature?.45:.12;dg.drawImage(c,0,0);dg.globalAlpha=1;
    Object.assign(result,{ok:true,reason:null,rms,canvas:c,detail,cols,rows,reserved,tiles,picked,rgb,unique:reserved.size});
  }catch(e){result.reason='asset';}
  CINE.mosaic=result;return result;
}
function cineSignatureTarget(name){
  const c=magicCanvas(1200,1600),g=c.getContext('2d'),parts=String(name||'Memori').split(/\s*(?:&|\+|\band\b)\s*/i).filter(Boolean);
  const a=(parts[0]?.trim().match(/\p{L}/u)?.[0]||'M').toUpperCase(),b=(parts[1]?.trim().match(/\p{L}/u)?.[0]||'').toUpperCase();
  const bg=g.createRadialGradient(600,700,45,600,780,1000);bg.addColorStop(0,'#25201b');bg.addColorStop(1,'#070707');g.fillStyle=bg;g.fillRect(0,0,1200,1600);
  const gold=g.createLinearGradient(150,300,1000,1200);gold.addColorStop(0,'#f8e7c4');gold.addColorStop(.45,'#dec095');gold.addColorStop(1,'#be9764');
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=gold;g.font='italic 570px Georgia, serif';
  if(b){g.fillText(a,430,605,670);g.fillText(b,752,975,670);g.font='italic 160px Georgia, serif';g.fillText('&',600,790);}
  else g.fillText(a,600,800,1000);
  c.cineSignature=true;return c;
}
function cineCollage(scene){
  if(CINE.collage?.epoch===A.epoch&&CINE.collage.scene===scene)return CINE.collage;
  const photos=scene.items.filter(m=>m.albumImage),n=photos.length;
  if(!n)return null;
  const c=magicCanvas(1200,1500),g=c.getContext('2d',{alpha:false}),cells=new Map();
  g.fillStyle='#141313';g.fillRect(0,0,c.width,c.height);
  // Small events receive a composed editorial contact sheet; large events a
  // bounded gallery wall. Every visible contribution appears exactly once.
  const cols=Math.max(1,Math.ceil(Math.sqrt(n*.80))),rows=Math.ceil(n/cols),margin=n>100?8:26,gap=n>100?2:n>40?5:14;
  let i=0;
  for(let r=0;r<rows;r++){
    const count=Math.ceil((n-i)/(rows-r)),cy=margin+r*(c.height-2*margin+gap)/rows,hh=(c.height-2*margin-gap*(rows-1))/rows;
    const weights=Array.from({length:count},(_,j)=>n<=30?.88+cineRand(r*91+j+14)*.37:1),sum=weights.reduce((a,b)=>a+b,0);
    let x=margin;
    for(let j=0;j<count;j++,i++){
      const m=photos[i],ww=(c.width-2*margin-gap*(count-1))*weights[j]/sum,border=n>100?0:Math.max(2,Math.min(7,ww*.022));
      if(border){g.fillStyle='#e5d9c6';g.fillRect(x,cy,ww,hh);}
      cineCrop(g,m.albumImage,x+border,cy+border,ww-2*border,hh-2*border);
      cells.set(m,{x:x/c.width,y:cy/c.height,w:ww/c.width,h:hh/c.height});x+=ww+gap;
    }
  }
  return CINE.collage={epoch:A.epoch,scene,canvas:c,cells,count:n};
}
function cineCollageFrame(g,l,scene,w,h,t){
  const c=cineCollage(scene),last=l.groups.at(-1)?.end||l.overview;
  if(!c){cineRenderTable(g,l,cineInter(last,l.overview,cineP(t,0,5)),w,h,A.index,t);g.save();g.globalAlpha*=cineP(t,11.4,13);cineNames(g,w,h,.89);g.restore();return;}
  const dissolve=cineP(t,3.8,5.6);
  if(dissolve<1)cineRenderTable(g,l,cineInter(last,l.overview,cineP(t,0,4.7)),w,h,A.index,t);
  if(dissolve>.001){
    g.save();g.globalAlpha*=dissolve;cineBackground(g,w,h);
    const r=c.canvas.width/c.canvas.height,scale=cineMix(1.17,1,cineP(t,4.1,11.4));
    const fh=Math.min(h*.70,w*.91/r)*scale,fw=fh*r,base={x:(w-fw)/2,y:h*.44-fh/2,w:fw,h:fh};
    cineCropCanvas(g,c.canvas,base,w,h);
    // For a small photo collection an explicitly chosen portrait or
    // signature follows the one-copy collage instead of inventing tiles.
    if(scene.coverStyle&&A.cover){
      const p=cineP(t,11.4,13.4);if(p>.001){g.save();g.globalAlpha*=p;cineBackground(g,w,h);const im=A.cover,rr=(im.width||im.naturalWidth)/(im.height||im.naturalHeight),ih=Math.min(h*.70,w*.91/rr),iw=ih*rr;g.drawImage(im,(w-iw)/2,h*.44-ih/2,iw,ih);g.restore();}
    }
    g.globalAlpha*=cineP(t,13.8,15.3);cineNames(g,w,h,.86);g.restore();
  }
}
function cineMosaicBox(m,w,h,t){
  const r=m.canvas.width/m.canvas.height,named=cineP(t,14.3,15.5),fh=Math.min(h*(.86-.14*named),w*.92/r),fw=fh*r;
  return {x:(w-fw)/2,y:h*(.49-.058*named)-fh/2,w:fw,h:fh};
}
function cineRevealAnchor(l,m){
  if(m.anchor?.layout===l)return m.anchor;
  // Select a genuine tile near the portrait's center: the camera can match-cut
  // from the physical print into the same photograph in the mosaic.
  let best=null,score=Infinity;
  for(const o of l.objects){
    const i=m.reserved.get(o.m);if(i===undefined)continue;
    const u=(i%m.cols+.5)/m.cols,v=(Math.floor(i/m.cols)+.5)/m.rows;
    const d=(u-.5)**2+(v-.48)**2+((o.x-l.overview.x)/l.vw)**2*.022+((o.y-l.overview.y)/l.vh)**2*.022;
    if(d<score){score=d;best={o,u,v,i,layout:l};}
  }
  return m.anchor=best;
}
function cineRevealCamera(l,m,w,h,t){
  const last=l.groups.at(-1)?.end||l.overview,overview=cineInter(last,l.overview,cineP(t,0,3.05));
  const anchor=cineRevealAnchor(l,m);
  if(!anchor||t<=3.05)return overview;
  const o=anchor.o,end={x:o.x,y:o.y,z:Math.max(l.vw/o.w,l.vh/o.h)*1.72};
  return cineInter(l.overview,end,cineP(t,3.05,5.08));
}
function cineCropCanvas(g,im,b,w,h){
  // Crop source to the visible viewport rather than asking mobile browsers to paint a huge scaled image.
  const x=Math.max(0,b.x),y=Math.max(0,b.y),r=Math.min(w,b.x+b.w),d=Math.min(h,b.y+b.h);
  if(r<=x||d<=y)return;
  const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight;
  g.drawImage(im,(x-b.x)/b.w*iw,(y-b.y)/b.h*ih,(r-x)/b.w*iw,(d-y)/b.h*ih,x,y,r-x,d-y);
}
function cineRevealLens(m,w,h,t,anchor){
  const final=cineMosaicBox(m,w,h,t),p=reducedAlbum()?1:cineClamp((t-5.08)/(11.4-5.08));
  const startScale=Math.max(w,h)*1.46/(final.w/m.cols),zoom=Math.exp(Math.log(startScale)*Math.pow(1-p,1.68));
  const drift=cineEase(p),u=cineMix(anchor?.u??.5,.5,drift),v=cineMix(anchor?.v??.5,.5,drift);
  const fw=final.w*zoom,fh=final.h*zoom;
  return {x:final.x+final.w/2-u*fw,y:final.y+final.h/2-v*fh,w:fw,h:fh,zoom};
}
function cineDrawCloseTiles(g,m,b,w,h,t,alpha=1){
  if(alpha<.001)return;
  const tw=b.w/m.cols,th=b.h/m.rows;
  const x0=Math.max(0,Math.floor(-b.x/tw)),x1=Math.min(m.cols-1,Math.floor((w-b.x)/tw));
  const y0=Math.max(0,Math.floor(-b.y/th)),y1=Math.min(m.rows-1,Math.floor((h-b.y)/th));
  const tone=.38*cineP(t,5.65,8.1);
  g.save();g.globalAlpha*=alpha;g.imageSmoothingQuality='medium';
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*m.cols+x,tile=m.tiles[m.picked[i]],px=b.x+x*tw,py=b.y+y*th;
    // Actual source photos at full detail, not enlarged 20px thumbnails.
    const thumb=tw<140?tile.medium:tw<350?tile.large:null;
    if(thumb)g.drawImage(thumb,px,py,tw+.4,th+.4);else cineCrop(g,tile.m.albumImage,px,py,tw+.4,th+.4);
    if(tone){const j=i*4;g.fillStyle='rgba('+m.rgb[j]+','+m.rgb[j+1]+','+m.rgb[j+2]+','+tone+')';g.fillRect(px,py,tw+.4,th+.4);}
  }
  g.restore();
}
function cineMosaicFrame(g,l,scene,w,h,t){
  if(scene.style==='collage'){cineCollageFrame(g,l,scene,w,h,t);return;}
  const m=cineMosaic(scene.items,A.cover),last=l.groups.at(-1)?.end||l.overview;
  if(!m.ok){cineCollageFrame(g,l,scene,w,h,t);return;}
  const anchor=cineRevealAnchor(l,m),optical=reducedAlbum()?1:cineP(t,4.52,5.60);
  if(optical<1){
    const cam=cineRevealCamera(l,m,w,h,t);
    cineRenderTable(g,l,cam,w,h,A.index,t);
  }
  if(optical>.001){
    g.save();g.globalAlpha*=optical;
    // A quiet photographic match dissolve, then one uninterrupted optical pullback.
    // The crescendo lands precisely as the full portrait resolves at 11.4s.
    cineBackground(g,w,h);
    const b=cineRevealLens(m,w,h,t,anchor),tw=b.w/m.cols;
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality=A.export?'high':'medium';
    const threshold=Math.max(40,Math.sqrt(w*h/130)),close=cineEase((tw-threshold*.78)/(threshold*.55));
    if(close<1) cineCropCanvas(g,m.canvas,b,w,h);
    if(close>0)cineDrawCloseTiles(g,m,b,w,h,t,close);
    const clarity=.24*cineP(t,7.9,9.6)+.76*cineP(t,9.15,11.4);
    if(clarity>0){g.save();g.globalAlpha*=clarity;cineCropCanvas(g,m.detail,b,w,h);g.restore();}
    g.restore();
  }
  if(t>14.3||reducedAlbum()){
    const box=cineMosaicBox(m,w,h,t),y=Math.min(.88,(box.y+box.h)/h+.068);
    g.save();g.globalAlpha*=cineP(t,14.3,15.5);cineNames(g,w,h,y);g.restore();
  }
}
function cineNames(g,w,h,y=.89){
  const u=Math.min(w,h);albumTitleA(g,A.name,w/2,h*y,w*.86,u*.067,'#f1e9dc');
  if(A.date)fitTextA(g,A.date,w/2,h*(y+.065),w*.85,u*.027,u*.015,'#c3ac86','Manrope, system-ui');
}
function cineOpening(g,w,h,t){
  const u=Math.min(w,h),a=A.started?(reducedAlbum()?1:cineP(t,0,.85)*(1-cineP(t,4.25,5.5))):1;
  g.save();g.globalAlpha=a;albumTitleA(g,A.name,w/2,h*.445,w*.85,u*.105,'#f4ece0');
  if(A.date)fitTextA(g,A.date,w/2,h*.545,w*.86,u*.033,u*.016,'#c9b391','Manrope, system-ui');
  g.restore();
}
function cineEnding(g,l,w,h,t){
  const u=Math.min(w,h),prev=A.scenes[A.index-1];
  if(t<1.8&&prev?.kind==='mosaic'&&!reducedAlbum()){
    g.save();g.globalAlpha=1-cineP(t,0,1.8);cineMosaicFrame(g,l,prev,w,h,prev.duration);g.restore();
  }
  const words=cineWords().ending,vanish=1-cineP(t,7.3,8.3);
  g.save();g.globalAlpha*=vanish;
  for(let i=0;i<3;i++){g.save();g.globalAlpha*=cineP(t,1.7+i*.6,2.55+i*.6);albumTitleA(g,words[i],w/2,h*(.365+i*.092),w*.88,u*.070,'#f0e8dc');g.restore();}
  g.save();g.globalAlpha*=cineP(t,4.05,4.95);fitTextA(g,words[3],w/2,h*.675,w*.85,u*.032,u*.018,'#c0aa88','Manrope, system-ui');g.restore();g.restore();
  g.save();g.globalAlpha=cineP(t,7.6,8.35);textA(g,'memori.',w/2,h*.49,u*.114,'#eee5d7','Georgia');g.restore();
}
function drawCinemaAlbum(){
  const c=$('albumCanvas'),g=c.getContext('2d');if(!g||!A.scenes.length)return;
  if(CINE.epoch!==A.epoch){CINE.epoch=A.epoch;CINE.layout=null;CINE.mosaic=null;CINE.collage=null;cineReleaseAtlas();cineClearSprites();CINE.slow=0;CINE.qualityDrops=0;CINE.lastDraw=0;CINE.lastControls=0;CINE.frameGap=0;CINE.frameCost=0;CINE.focusWarm='';CINE.failedAtlas=null;}
  const w=c.width,h=c.height,s=A.scenes[A.index],t=A.elapsed;
  if(!s)return;
  g.save();g.globalAlpha=1;if(!['page','tape'].includes(s.kind))cineBackground(g,w,h);
  if(s.kind==='opening'){
    if(A.started){
      const l=cineLayout(w,h);
      if(A.export&&CINE.atlas?.layout!==l){cineBuildAtlas(l);cineWarmFocus(l,0,true);}
      if(l.groups.length){const alpha=cineP(t,3.9,5.5);cineRenderTable(g,l,l.groups[0].start,w,h,-1,0,alpha);}
    }
    cineOpening(g,w,h,t);
    if(!A.started&&!$('albumBegin').disabled&&CINE.atlasBuild!==A.epoch){
      const epoch=A.epoch,deadline=performance.now()+8000;CINE.atlasBuild=epoch;$('albumBegin').disabled=true;$('albumInfo').textContent=albumWords()[30];
      const build=()=>{
        if(A.epoch!==epoch||A.started)return;
        if((!CINE.tableDone||!CINE.tapeDone)&&performance.now()<deadline){setTimeout(build,40);return;}
        // The loading view is a safe place for static compositing, not the animation.
        const pending=A.scenes.find(q=>q.kind==='mosaic');
        if(pending){if(pending.style==='collage')cineCollage(pending);else if(A.cover)cineMosaic(pending.items,A.cover);}
        const c=$('albumCanvas'),l=cineLayout(c.width,c.height);cineBuildAtlas(l);cineWarmFocus(l,0,true);
        if(A.epoch!==epoch)return;
        $('albumBegin').disabled=false;$('albumInfo').textContent=albumWords()[15];drawAlbum();
      };
      setTimeout(build,30);
    }
  }
  else if(s.kind==='empty')albumTitleA(g,albumWords()[36],w/2,h*.5,w*.84,Math.min(w,h)*.05);
  else{
    const l=cineLayout(w,h);
    if(s.kind==='mosaic')cineMosaicFrame(g,l,s,w,h,t);
    else if(s.kind==='ending')cineEnding(g,l,w,h,t);
    else{
      const cam=cineCamera(l,A.index,t);cineRenderTable(g,l,cam,w,h,A.index,t);cineWarmFocus(l,A.index);
      if(s.mode==='moment'){
        g.save();g.globalAlpha=cineP(t,2.2,3.1)*(1-cineP(t,s.duration-.9,s.duration));fitTextA(g,cineWords().moment,w/2,h*.93,w*.84,Math.min(w,h)*.027,12,'#d2bd9d','Georgia');g.restore();
      }
    }
  }
  g.restore();
}
/* Audio transport — score cue starts with the mosaic. Scene/clock offsets maintain alignment on pause, seek and export. */
const CINE_CUE={body:'album/cinema-body.mp3',final:'album/cinema-finale.mp3'};
function cinePrefetch(){
  for(const url of Object.values(CINE_CUE))if(!CINE.audioBytes.has(url)){
    const p=fetch(url).then(r=>{if(!r.ok)throw Error('Score unavailable');return r.arrayBuffer();});p.catch(()=>{});CINE.audioBytes.set(url,p);
  }
}
function cineStopMusic(fade=0){
  CINE.musicToken++;
  const old=CINE.music;CINE.music=null;
  if(old){try{if(fade&&A.ctx&&A.ctx.state==='running'){const n=A.ctx.currentTime;old.gain.gain.cancelScheduledValues(n);old.gain.gain.setValueAtTime(old.gain.gain.value,n);old.gain.gain.linearRampToValueAtTime(0,n+fade);old.node.stop(n+fade+.05);}else old.node.stop();}catch(e){}}
}
function cineCue(){
  const scene=A.scenes[A.index],fin=A.scenes.findIndex(x=>x.kind==='mosaic');
  if(fin>=0&&A.index>=fin)return {name:'final',offset:A.scenes.slice(fin,A.index).reduce((s,x)=>s+x.duration,0)+A.elapsed};
  return {name:'body',offset:A.scenes.slice(0,A.index).reduce((s,x)=>s+x.duration,0)+A.elapsed};
}
async function cineSyncMusic(force=false){
  const ctx=A.ctx;if(!ctx||!A.playing)return;
  const cue=cineCue();
  if(!force&&CINE.music?.name===cue.name&&CINE.music.ctx===ctx)return;
  cineStopMusic(force?.10:1.65);const token=CINE.musicToken,url=CINE_CUE[cue.name];cinePrefetch();
  try{
    let decoded=CINE.buffers.get(url);
    if(!decoded){decoded=await ctx.decodeAudioData((await CINE.audioBytes.get(url)).slice(0));CINE.buffers.set(url,decoded);}
    if(token!==CINE.musicToken||A.ctx!==ctx||!A.playing||cineCue().name!==cue.name)return;
    const current=cineCue(),node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=decoded;node.loop=cue.name==='body';node.connect(gain);gain.connect(A.music);
    const offset=node.loop?current.offset%decoded.duration:Math.min(current.offset,decoded.duration-.02);
    gain.gain.setValueAtTime(.001,ctx.currentTime);gain.gain.linearRampToValueAtTime(2.7,ctx.currentTime+(force?.38:1.3));node.start(0,offset);CINE.music={node,gain,ctx,name:cue.name};
  }catch(e){if(token===CINE.musicToken){if(A.export?.production)abortExport(true);else albumNotice(albumWords()[35]);}}
}
async function cineStartVoice(scene,offset){
  stopAlbumVoice();cineSyncMusic();if(scene.kind!=='tape'||!A.ctx)return;
  const m=scene.items[0],token=A.voiceToken;musicLevel(true);
  try{
    let buf=m.albumAudio;if(!buf){const res=await fetch(m.data);if(!res.ok)throw Error('Voice');buf=await A.ctx.decodeAudioData(await res.arrayBuffer());m.albumAudio=buf;}
    if(token!==A.voiceToken||!A.playing)return;
    scene.duration=Math.min(scene.budget||CINE_VOICE_MAX,cineClamp(buf.duration+2.2,4.8,CINE_VOICE_MAX));
    const src=A.ctx.createBufferSource(),level=A.ctx.createGain();src.buffer=buf;src.connect(level);level.connect(A.voice);A.voiceSource=src;
    const lead=1.55,elapsed=A.elapsed,off=Math.max(0,elapsed-lead);
    const start=A.ctx.currentTime+Math.max(0,lead-elapsed),remaining=Math.min(buf.duration-off,scene.duration-Math.max(lead,elapsed)-.25);
    if(remaining>0){
      // A long recording is an excerpt in the film, not a truncated stored memory.
      if(off+remaining<buf.duration-.02){level.gain.setValueAtTime(1,start);level.gain.setValueAtTime(1,start+Math.max(0,remaining-.45));level.gain.linearRampToValueAtTime(0,start+remaining);}
      src.start(start,off,remaining);
    }
  }catch(e){if(token===A.voiceToken){if(A.export?.production){abortExport(true);return;}albumNotice(albumWords()[35]);musicLevel(false);scene.duration=Math.min(scene.duration,6);}}
}
// The export clock is phase-locked to a 30fps grid, rather than measuring
// 30ms since the last paint (which drifted on 60/120Hz displays).
function cineCaptureSlot(clock,now){
  if(clock.start===null)clock.start=now;
  const slot=Math.max(0,Math.floor((now-clock.start+1.5)*clock.fps/1000));
  if(slot<=clock.slot)return null;
  const advance=slot-clock.slot;
  if(clock.slot>=0){clock.missed+=Math.max(0,advance-1);clock.maxGap=Math.max(clock.maxGap,now-clock.last);}
  clock.slot=slot;clock.last=now;clock.drawn++;
  return slot;
}
function cineRecordTick(now){
  const job=A.export,clock=job.clock,slot=cineCaptureSlot(clock,now);
  if(slot===null){A.raf=requestAnimationFrame(cineTick);return;}
  // Keep audio on the wall clock; sample motion at evenly spaced film times.
  A.elapsed+=(slot-clock.previousSlot)/clock.fps;clock.previousSlot=slot;
  while(A.elapsed>=A.scenes[A.index].duration){
    const d=A.scenes[A.index].duration;
    if(A.index>=A.scenes.length-1){
      A.elapsed=d;drawAlbum();job.captureFrame?.();finishAlbumExport();return;
    }
    A.elapsed-=d;A.index++;CINE.lastControls=-Infinity;albumAccessible();startAlbumVoice(A.scenes[A.index],A.elapsed);
  }
  drawAlbum();job.captureFrame?.();
  if(now-CINE.lastControls>=125){
    CINE.lastControls=now;updateAlbumControls();
    $('exportStatus').textContent='Recording '+job.w+' × '+job.h+' · 30 FPS · '+Math.round(parseFloat($('albumProgressFill').style.width)||0)+'%';
  }
  A.raf=requestAnimationFrame(cineTick);
}
function cinePrepareRecording(w,h){
  const l=cineLayout(w,h);cineBuildAtlas(l);
  const finale=A.scenes.find(s=>s.kind==='mosaic');
  if(finale){if(finale.style==='collage')cineCollage(finale);else if(A.cover)cineMosaic(finale.items,A.cover);}
  CINE.focusWarm='';cineWarmFocus(l,0,true);
}
function cineTick(now){
  if(!A.playing)return;
  if(A.export?.production&&A.export.clock){try{cineRecordTick(now);}catch{abortExport(true);$('exportStatus').textContent='The renderer was interrupted. Retry generation in an active desktop tab.';}return;}
  // Wall time and Web Audio run at the same rate; a slow render skips frames rather than delaying the score.
  if(!A.last)A.last=now;
  const delta=Math.max(0,(now-A.last)/1000);A.last=now;A.elapsed+=delta;
  while(A.elapsed>=A.scenes[A.index].duration){
    const d=A.scenes[A.index].duration;
    if(A.index>=A.scenes.length-1){A.elapsed=d;drawAlbum();if(A.export){finishAlbumExport();return;}pauseAlbum();revealControls();return;}
    A.elapsed-=d;A.index++;CINE.lastControls=-Infinity;albumAccessible();startAlbumVoice(A.scenes[A.index],A.elapsed);
  }
  // 120Hz devices need not paint this film 120 times per second. Update
  // controls at 8Hz (rather than doing DOM/layout work on every frame).
  if(!CINE.lastDraw||now-CINE.lastDraw>=15||(A.export&&!A.export.production)){
    const gap=CINE.lastDraw?now-CINE.lastDraw:16.7;CINE.lastDraw=now;
    const start=performance.now();drawAlbum();const cost=performance.now()-start;
    if(now-CINE.lastControls>=125){CINE.lastControls=now;updateAlbumControls();if(A.export)$('exportStatus').textContent=albumWords()[31]+' '+Math.round(parseFloat($('albumProgressFill').style.width)||0)+'%';}
    if(!A.export&&!reducedAlbum()){
      CINE.frameCost=CINE.frameCost*.92+cost*.08;CINE.frameGap=CINE.frameGap*.92+Math.min(100,gap)*.08;
      CINE.slow=CINE.frameCost>11||CINE.frameGap>25?CINE.slow+1:Math.max(0,CINE.slow-2);
      if(CINE.slow>60&&CINE.qualityDrops<2){
        const c=$('albumCanvas'),stage=$('albumStage'),floor=Math.min(stage.clientWidth,stage.clientHeight)*.90;
        if(Math.min(c.width,c.height)>floor*1.1){
          const scale=Math.max(.82,floor/Math.min(c.width,c.height));
          c.width=Math.round(c.width*scale);c.height=Math.round(c.height*scale);CINE.qualityDrops++;CINE.lastDraw=0;
        }
        CINE.slow=0;
      }
    }
  }
  A.raf=requestAnimationFrame(cineTick);
}
function cineSamples(){
  const sample=magicSamples(),names=['Nora','Besnik','Amelia','Valon','Hana','Luan','Adela','Ilir'];
  const letters=[
    'The way you looked at each other tonight said everything. Hold on to that feeling forever.',
    'May your home always be full of music, laughter, and the people you love.',
    'I will remember your first dance for the rest of my life. What a beautiful night.',
    'Never stop making each other laugh. The little moments are the big ones.',
    'Wishing you a thousand ordinary mornings together, and a lifetime of extraordinary memories.',
    'Seeing all your favourite people in one room was the sweetest part of today.',
    'To new adventures, slow Sundays, dancing in the kitchen, and growing old together.',
    'Thank you for letting us be part of your story. All our love, always.'
  ];
  names.forEach((guest,i)=>{
    const guestId='cinema-guest-'+i;
    for(let j=0;j<3;j++)sample.push({type:'photo',guest,guestId,data:'album/cinema-sheet.jpg#tile='+(i*3+j)});
    sample.push({type:'note',guest,guestId,data:letters[i]});
    if(i===1||i===6)sample.push({type:'tape',guest,guestId,data:'album/cinema-voice-'+(i===1?'mira':'ardit')+'.mp3',duration:7.5});
  });
  return sample;
}
function cineScenarioSamples(count){
  const base=cineSamples(),photos=base.filter(m=>m.type==='photo'),notes=base.filter(m=>m.type==='note'),tapes=base.filter(m=>m.type==='tape');
  if(count===40)return base;
  if(count<40){
    const keep=new Set([...cineEvenPick(photos,count),...cineEvenPick(notes,count<=10?2:7),...cineEvenPick(tapes,count<=10?1:2)]);
    return base.filter(m=>keep.has(m));
  }
  const extra=[];
  for(let i=40;i<count;i++){
    const source=photos[(i*17+Math.floor(i/40)*7)%photos.length],guest=String(i%240+1).padStart(3,'0');
    extra.push({...source,guest:'Guest '+guest,guestId:'simulated-'+guest,momentKey:undefined});
  }
  return [...base,...extra];
}
// Bounded collection loader. The large-count preview never decodes 1,000 big
// canvas copies. Deduplicate sources, use bounded workers, and thumbnail
// non-featured images for the mosaic. Real assets stay private.
async function cinePrepareSample(memories,preview,sample){
  stopAlbum();A.epoch++;const epoch=A.epoch;A.assets=new Map();A.preview=preview;A.sample=sample;A.name=eventName;
  A.date=$('dateInput').value?new Date($('dateInput').value+'T12:00:00').toLocaleDateString($('lang').value,{day:'numeric',month:'long',year:'numeric'}):'';
  A.coverColor=$('albumCoverColor').value;A.scenes=makeAlbumScenes(memories);A.index=0;A.elapsed=0;A.started=false;A.playing=false;A.cover=null;
  const plan=CINE.plan,style=cineFinaleStyle(plan.photos.length);
  show('album');$('albumEntry').classList.remove('hidden');$('albumControls').classList.add('hidden');$('albumExportPanel').classList.add('hidden');$('albumBegin').disabled=true;
  albumText();$('albumInfo').textContent=albumWords()[30];resizeAlbum();
  const hero=new Set(plan.hero),bySource=new Map();
  for(const m of plan.photos){
    const src=m.data;let e=bySource.get(src);if(!e){e={src,items:[],hero:false};bySource.set(src,e);}
    e.items.push(m);e.hero||=hero.has(m);
  }
  const sources=[...bySource.values()];let next=0;
  const requested=style.cover||style.kind;
  const coverSrc=CINE.live?(requested==='guest'?CINE.liveCover:null):requested==='guest'?plan.photos.find(m=>m.data==='album/wedding-1.jpg')?.data||plan.photos[0]?.data:albumCoverURL;
  const coverJob=requested==='signature'?Promise.resolve(cineSignatureTarget(A.name)):loadAlbumImage(coverSrc);
  let failures=0,done=0;
  const progress=()=>{if(CINE.live&&A.epoch===epoch)$('albumInfo').textContent='Preparing your memories… '+done+' / '+(sources.length+plan.tapes.length);};
  const worker=async()=>{
    while(next<sources.length&&A.epoch===epoch){
      const e=sources[next++];try{
        let im=await loadAlbumImage(e.src);if(A.epoch!==epoch)return;
        // Grade once at useful source resolution. No intermediate low-res hero
        // canvas, and no animation-time filtering or grain.
        const edge=e.hero?(A.production?1440:plan.photos.length<=64?1440:1100):128;
        const image=cinemaAlbumImage(im,edge);if(!image)throw Error('Image unavailable');for(const m of e.items)m.albumImage=image;
        A.assets.delete(e.src);
      }catch(e){failures++;}finally{done++;progress();}
    }
  };
  const jobs=Array.from({length:Math.min(CINE.live?4:6,sources.length)},worker);
  jobs.push(coverJob.then(im=>{if(epoch===A.epoch){A.cover=im;if(CINE.live&&coverSrc&&!im)failures++;}}).catch(()=>failures++));
  if(CINE.live){
    let voiceNext=0;
    const voiceWorker=async()=>{while(voiceNext<plan.tapes.length&&A.epoch===epoch){
      const m=plan.tapes[voiceNext++];try{const blob=await window.MemoriCinema.media(m.data);if(A.epoch!==epoch)return;if(!blob.size)throw Error('Empty tape');const url=URL.createObjectURL(blob);CINE.liveUrls.push(url);m.data=url;}catch{failures++;}finally{done++;progress();}
    }};
    for(let i=0;i<Math.min(2,plan.tapes.length);i++)jobs.push(voiceWorker());
  }
  if(document.fonts?.ready)jobs.push(document.fonts.ready.catch(()=>{}));
  await Promise.allSettled(jobs);if(epoch!==A.epoch)return;
  if(CINE.live&&failures){$('albumInfo').textContent='Some verified memories could not be loaded. Return to the dashboard and retry; no incomplete film will start.';return;}
  $('albumBegin').disabled=false;$('albumInfo').textContent=albumWords()[15];drawAlbum();
}
function activateCinemaAlbum(){
  activateMagicAlbum();document.body.classList.remove('magic-album');document.body.classList.add('cinema-album');
  albumCoverURL=managerCinemaMode?null:'album/cinema-portrait.jpg';
  const previousLoad=loadAlbumImage;
  loadAlbumImage=function(src){
    const match=typeof src==='string'&&src.match(/^(album\/cinema-sheet\.jpg)#tile=(\d+)$/);
    if(CINE.live&&src){
      if(A.assets.has(src))return A.assets.get(src);
      const p=window.MemoriCinema.media(src).then(blob=>new Promise((resolve,reject)=>{
        const url=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(url);resolve(im)};im.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Image decode failed'))};im.src=url;
      }));
      A.assets.set(src,p);return p;
    }
    if(!match)return previousLoad(src);
    if(A.assets.has(src))return A.assets.get(src);
    const p=previousLoad(match[1]).then(sheet=>{
      if(!sheet)return null;const i=Number(match[2]),tw=sheet.naturalWidth/6,th=sheet.naturalHeight/4;
      const portrait=[1,2,4,12,14,18,23].includes(i),landscape=[3,5,6,8,17,20,21,22].includes(i);
      const cw=portrait?tw*.84:tw,ch=landscape?th*.81:th,c=magicCanvas(cw,ch);
      c.getContext('2d').drawImage(sheet,(i%6)*tw+(tw-cw)/2,Math.floor(i/6)*th+(th-ch)/2,cw,ch,0,0,c.width,c.height);return c;
    });A.assets.set(src,p);return p;
  };
  const scenario=Number(params.get('photos')||40),count=[5,10,30,40,100,1000].includes(scenario)?scenario:40;
  CINE.finale=params.get('finale')||'auto';
  sampleMemories=()=>cineScenarioSamples(count);
  const originalPrepare=prepareAlbum;prepareAlbum=function(memories,preview,sample){if(sample||CINE.live)return cinePrepareSample(memories,preview,sample);return originalPrepare(memories,preview,sample);};
  if(params.get('finaleOnly')==='1'){
    const originalBegin=beginAlbum;beginAlbum=function(){if(A.started)return;originalBegin();const i=A.scenes.findIndex(s=>s.kind==='mosaic');if(i>=0){goAlbum(i);cineSyncMusic(true);}};
  }
  makeAlbumScenes=makeCinemaScenes;drawAlbum=drawCinemaAlbum;albumTick=cineTick;startAlbumVoice=cineStartVoice;
  const previousAccessible=albumAccessible;
  albumAccessible=function(){const scene=A.scenes[A.index];if(scene?.kind==='mosaic')$('albumAccessible').textContent=A.name+' — '+scene.items.length;else previousAccessible();};
  startAlbumMusic=()=>{clearInterval(A.musicTimer);cineSyncMusic(true);};
  window.removeEventListener('resize',resizeAlbum);
  resizeAlbum=function(){
    if(!document.body.classList.contains('inAlbum')||A.export)return;
    const c=$('albumCanvas'),stage=$('albumStage'),w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),mobile=Math.min(w,h)<600;
    const scale=Math.min(mobile?1.25:1.5,window.devicePixelRatio||1,Math.sqrt((mobile?780000:1700000)/(w*h)),1920/Math.max(w,h));
    const nw=Math.max(1,Math.round(w*scale)),nh=Math.max(1,Math.round(h*scale));
    if(c.width!==nw||c.height!==nh){c.width=nw;c.height=nh;}
    if(!A.started&&CINE.atlasBuild===A.epoch&&!$('albumBegin').disabled){
      const l=cineLayout(nw,nh);if(CINE.atlas?.layout!==l){cineBuildAtlas(l);cineWarmFocus(l,0,true);}
    }
    drawAlbum();
  };
  let cineResizeTimer=0;
  window.addEventListener('resize',()=>{clearTimeout(cineResizeTimer);if(A.playing)cineResizeTimer=setTimeout(resizeAlbum,150);else resizeAlbum();});
  const pause=pauseAlbum,stop=stopAlbum,finish=finishAlbumExport,abort=abortExport;
  pauseAlbum=function(){cineStopMusic();CINE.lastDraw=0;CINE.lastControls=0;pause();};
  stopAlbum=function(){cineStopMusic();stop();cineReleaseAtlas();cineClearSprites();};
  finishAlbumExport=function(){cineStopMusic();finish();};
  abortExport=function(e){cineStopMusic();abort(e);};
  albumStep=function(d){if(!A.started||A.export)return;goAlbum(A.index+d);if(!A.playing){A.elapsed=Math.min(A.scenes[A.index].duration-.15,A.scenes[A.index].kind==='mosaic'?11.4:3.4);drawAlbum();updateAlbumControls();}else cineSyncMusic(true);revealControls();};
  cinePrefetch();cineLoadTable();cineLoadTape();
}
