/* Memori — Every Moment, Together
 * Sample-only direction: persistent world, continuously moving camera,
 * color-matched photo mosaic, and synchronized original instrumental demo cues.
 * No changes to the live-event backend, no third-party services. */
const CINE={layout:null,mosaic:null,epoch:-1,sprites:new Map(),pixels:0,music:null,musicToken:0,buffers:new Map(),audioBytes:new Map(),slow:0,clock:'',qualityDrops:0,table:null,tablePending:false,patterns:new WeakMap(),mosaicBuild:-1};
const cineClamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const cineEase=x=>{x=cineClamp(x);return x*x*x*(x*(x*6-15)+10)};
const cineMix=(a,b,t)=>a+(b-a)*t;
const cineP=(t,a,b)=>reducedAlbum()?(t>=a?1:0):cineEase((t-a)/(b-a));
const cineInter=(a,b,t)=>({x:cineMix(a.x,b.x,t),y:cineMix(a.y,b.y,t),z:cineMix(a.z,b.z,t)});
const CINE_LEX={
 en:{ending:['Every moment.','Every voice.','Every memory.','Made possible by you.'],moment:'One moment, many eyes',sample:'Sample memories — not from your event'},
 sq:{ending:['Çdo çast.','Çdo zë.','Çdo kujtim.','U bë e mundur falë jush.'],moment:'Një çast, shumë sy',sample:'Kujtime shembull — jo nga eventi juaj'},
 mk:{ending:['Секој миг.','Секој глас.','Секој спомен.','Овозможено благодарение на вас.'],moment:'Еден миг, многу погледи',sample:'Пример спомени — не се од вашиот настан'},
 tr:{ending:['Her an.','Her ses.','Her anı.','Sizin sayenizde mümkün oldu.'],moment:'Bir an, birçok bakış',sample:'Örnek anılar — etkinliğinizden değil'}
};
const cineWords=()=>CINE_LEX[$('lang').value]||CINE_LEX.en;
function makeCinemaScenes(memories){
  const out=[{kind:'opening',duration:5.5}],groups=new Map(),moments=new Map(),photoCount=memories.filter(m=>m.type==='photo').length;
  const maxGroup=photoCount>160?5:photoCount>60?4:3;
  let pending=[];
  function flush(){
    while(pending.length){const items=pending.splice(0,maxGroup);out.push({kind:'page',mode:'photos',items,duration:items.length===1?6.2:items.length===2?7.2:8.4});}
  }
  memories.forEach((m,i)=>{
    if(!['photo','note','tape'].includes(m.type))return;
    if(m.type==='photo'&&m.momentKey){if(!moments.has(m.momentKey))moments.set(m.momentKey,[]);moments.get(m.momentKey).push(m);return;}
    const key=m.guestId||m.guest_id||Symbol(i);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);
  });
  for(const list of groups.values()){
    const photos=list.filter(m=>m.type==='photo'),notes=list.filter(m=>m.type==='note'),tapes=list.filter(m=>m.type==='tape');
    if(tapes.length){flush();for(const tape of tapes){
      const items=[tape];if(photos.length)items.push(photos.shift());
      // A genuinely short letter can stay with its guest's recording; long letters get their own focus.
      if(notes.length&&String(notes[0].data).length<=96&&(Number(tape.duration)||60)>=6)items.push(notes.shift());
      out.push({kind:'tape',mode:items.length>1?'living':'voice',items,duration:Math.max(4,Number(tape.duration)||60)+3.5});
    }}
    for(const photo of photos){pending.push(photo);if(pending.length>=maxGroup)flush();}
    for(const note of notes){flush();out.push({kind:'page',mode:'letter',items:[note],duration:Math.max(7.5,Math.ceil(String(note.data).trim().split(/\s+/).length/2.4)+3.5)});}
  }
  flush();
  for(const list of moments.values())while(list.length){const items=list.splice(0,maxGroup);out.push({kind:'page',mode:items.length>1?'moment':'photos',items,duration:8.5});}
  const photos=memories.filter(m=>m.type==='photo');
  if(out.length>1)out.push({kind:'mosaic',mode:photos.length>=8?'mosaic':'keepsake',items:photos,duration:18});
  else out.push({kind:'empty',duration:4});
  out.push({kind:'ending',duration:10});
  return out;
}
function cineRatio(m){
  if(m.type==='photo'){const im=m.albumImage,r=im?(im.width||im.naturalWidth)/(im.height||im.naturalHeight):.9;return (r+.04)/(1+.092*r);}
  if(m.type==='tape')return 1.68;
  const n=String(m.data||'').length;return n<60?1.65:n<140?1.42:n<260?1.05:.76;
}
function cineFit(m,box){
  const r=cineRatio(m);let w=Math.min(box.w,box.h*r),h=w/r;return {x:box.x+box.w/2,y:box.y+box.h/2,w,h};
}
function cineSplit(box,ratio,gap,vertical){
  if(vertical){const a=(box.h-gap)*ratio;return [{...box,h:a},{...box,y:box.y+a+gap,h:box.h-a-gap}];}
  const a=(box.w-gap)*ratio;return [{...box,w:a},{...box,x:box.x+a+gap,w:box.w-a-gap}];
}
function cineSlots(items,box,wide){
  const n=items.length,gap=26;
  if(n===1)return [box];
  if(n===2)return cineSplit(box,.5,gap,!wide);
  if(n===3&&items[0].type==='tape'){
    // On a portrait screen a living memory travels from a photo to the tape and letter.
    if(wide){const [a,b]=cineSplit(box,.53,gap,false),[c,d]=cineSplit(b,.49,gap,true);return [c,a,d];}
    const [a,b]=cineSplit(box,.50,gap,true),[c,d]=cineSplit(b,.48,gap,true);return [d,a,c];
  }
  if(n===3){
    const [a,b]=cineSplit(box,.54,gap,!wide),[c,d]=cineSplit(b,.5,gap,wide);
    return [a,c,d];
  }
  const cols=wide?3:2,rows=Math.ceil(n/cols),sw=(box.w-gap*(cols-1))/cols,sh=(box.h-gap*(rows-1))/rows;
  return items.map((_,i)=>({x:box.x+(i%cols)*(sw+gap),y:box.y+Math.floor(i/cols)*(sh+gap),w:sw,h:sh}));
}
function cineLayout(w,h){
  const ratio=w/h,wide=ratio>=1,key=[A.epoch,ratio.toFixed(3),A.scenes.length].join(':');
  if(CINE.layout?.key===key)return CINE.layout;
  const min=Math.min(w,h),vw=w/min*1000,vh=h/min*1000;
  const gallery=A.scenes.map((s,i)=>({s,i})).filter(x=>['page','tape'].includes(x.s.kind));
  const cols=wide?Math.min(3,Math.max(1,Math.ceil(Math.sqrt(gallery.length*1.4)))):Math.min(3,Math.max(1,Math.ceil(Math.sqrt(gallery.length))));
  const groups=[],objects=[];
  gallery.forEach(({s,i},k)=>{
    const row=Math.floor(k/cols),ci=k%cols,col=row%2?cols-1-ci:ci;
    const x=col*vw*.81,y=row*vh*.78,box={x:x-vw*.345,y:y-vh*.344,w:vw*.69,h:vh*.688};
    const slots=cineSlots(s.items,box,wide);
    const members=s.items.map((m,j)=>{
      const o={...cineFit(m,slots[j]),m,scene:i,ordinal:objects.length,delay:1.2+j*.55,rotation:m.type==='tape'?0:((j+k)%2?1:-1)*(.013+((j+k)%3)*.006)};
      if(s.kind==='tape'){o.delay=m.type==='tape'?1.2:m.type==='note'?3.1:0.9;}
      objects.push(o);return o;
    });
    // Actual bounds of the laid-out cards determine zoom; no reserved space for missing memories.
    const bounds=cineBounds(members),cx=(bounds.l+bounds.r)/2,cy=(bounds.t+bounds.b)/2;
    const z=Math.min(1.27,vw*.79/Math.max(1,bounds.r-bounds.l),vh*.80/Math.max(1,bounds.b-bounds.t));
    const start={x:cx,y:cy,z},end={x:cx+vw*.012*(row%2?-1:1),y:cy-vh*.01,z:z*.97};
    if(s.mode==='living'&&!wide&&members.length>2){
      const focus=cineBounds(members.filter(o=>o.m.type!=='photo'));
      end.x=(focus.l+focus.r)/2;end.y=(focus.t+focus.b)/2;end.z=Math.min(1.38,vw*.85/(focus.r-focus.l),vh*.73/(focus.b-focus.t));
    }
    groups.push({i,start,end,members,mode:s.mode});
  });
  const bounds=cineBounds(objects),overview={x:(bounds.l+bounds.r)/2,y:(bounds.t+bounds.b)/2,z:Math.min(vw*.84/Math.max(1,bounds.r-bounds.l),vh*.76/Math.max(1,bounds.b-bounds.t),1.0)};
  const layout={key,vw,vh,wide,groups,objects,overview,byIndex:new Map(groups.map(g=>[g.i,g]))};
  CINE.layout=layout;return layout;
}
function cineBounds(objects){
  if(!objects.length)return {l:-1,r:1,t:-1,b:1};
  return {l:Math.min(...objects.map(o=>o.x-o.w*.53)),r:Math.max(...objects.map(o=>o.x+o.w*.53)),t:Math.min(...objects.map(o=>o.y-o.h*.53)),b:Math.max(...objects.map(o=>o.y+o.h*.53))};
}
function cineCamera(layout,index,t){
  const group=layout.byIndex.get(index);
  if(!group)return layout.groups[0]?.start||layout.overview;
  const n=layout.groups.indexOf(group),prior=n>0?layout.groups[n-1].end:group.start;
  if(reducedAlbum())return group.start;
  const dur=A.scenes[index].duration,travel=Math.min(2.25,dur*.32),p=cineEase(t/travel);
  if(t<travel)return cineInter(prior,group.start,p);
  return cineInter(group.start,group.end,cineEase((t-travel)/Math.max(.1,dur-travel)));
}
function cineProject(o,cam,w,h){
  const k=Math.min(w,h)/1000*cam.z;
  return {x:w/2+(o.x-cam.x)*k,y:h/2+(o.y-cam.y)*k,w:o.w*k,h:o.h*k,rotation:o.rotation};
}
function cineBackground(g,w,h){
  g.fillStyle='#080809';g.fillRect(0,0,w,h);
  // Opening and credits retain the dramatic black atmosphere.
  const grad=g.createRadialGradient(w*.48,h*.45,0,w*.48,h*.45,Math.hypot(w,h)*.60);
  grad.addColorStop(0,'#141313');grad.addColorStop(.65,'#09090a');grad.addColorStop(1,'#030304');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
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
    CINE.table={tile,unit:2400/tw};CINE.patterns=new WeakMap();
    if(document.body.classList.contains('cinema-album')&&!A.playing)drawAlbum();
  };
  im.onerror=()=>{CINE.tablePending=false;};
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
function cineSprite(o,detail){
  const level=detail<150?160:detail<360?360:760,key=[o.ordinal,o.w.toFixed(0),o.h.toFixed(0),level].join(':');
  if(CINE.sprites.has(key)){const entry=CINE.sprites.get(key);CINE.sprites.delete(key);CINE.sprites.set(key,entry);return entry;}
  const border=.075,scale=level/Math.max(o.w,o.h),w=Math.max(4,Math.round(o.w*scale)),h=Math.max(4,Math.round(o.h*scale)),pad=Math.max(4,Math.round(Math.max(w,h)*border));
  const c=magicCanvas(w+pad*2,h+pad*2),g=c.getContext('2d'),m=o.m;
  if(m.type==='photo'){
    const im=m.albumImage,b=Math.max(2,w*.021),bottom=Math.max(7,w*.053);
    g.shadowColor='#080400c9';g.shadowBlur=pad*.64;g.shadowOffsetX=pad*.13;g.shadowOffsetY=pad*.24;
    fillA(g,pad,pad,w,h,Math.max(.4,w*.002),'#f8f3e9');g.shadowColor='transparent';
    if(im){const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight,k=Math.min((w-2*b)/iw,(h-b-bottom)/ih);g.drawImage(im,pad+(w-iw*k)/2,pad+b+((h-b-bottom)-ih*k)/2,iw*k,ih*k);}
    fitTextA(g,m.guest,pad+w/2,pad+h-bottom*.49,w-2*b,Math.min(bottom*.72,w*.06),6,'#4a4136','Caveat, cursive');
  }else if(m.type==='note'){
    drawNoteA(g,m,pad,pad,w,h,o.ordinal%3);
  }else drawTapeA(g,m,pad,pad,w,h,0);
  const pixels=c.width*c.height;const entry={canvas:c,pixels,innerW:w,innerH:h};CINE.sprites.set(key,entry);CINE.pixels+=pixels;
  while(CINE.pixels>7e6&&CINE.sprites.size>1){const k=CINE.sprites.keys().next().value;CINE.pixels-=CINE.sprites.get(k).pixels;CINE.sprites.delete(k);}
  return entry;
}
function cineDrawCard(g,o,p,t,opacity=1,active=false){
  if(p.w<3||p.h<3||opacity<=.001)return;
  g.save();g.globalAlpha*=opacity;g.translate(p.x,p.y);g.rotate(reducedAlbum()?0:p.rotation);
  if(o.m.type==='tape'&&active&&t>=0){drawTapeA(g,o.m,-p.w/2,-p.h/2,p.w,p.h,Math.max(0,t-2.25));}
  else{
    const spr=cineSprite(o,Math.max(p.w,p.h)),sw=p.w*spr.canvas.width/spr.innerW,sh=p.h*spr.canvas.height/spr.innerH;
    g.drawImage(spr.canvas,-sw/2,-sh/2,sw,sh);
  }
  g.restore();
}
function cineDrawWall(g,l,cam,w,h,index,t,alpha=1){
  for(const o of l.objects){
    if(o.scene>index)continue;
    const current=o.scene===index,local=current?t-o.delay:10;
    if(local<0&&!reducedAlbum())continue;
    const p=cineProject(o,cam,w,h),e=reducedAlbum()?1:cineEase(local/1.40),side=(o.ordinal%2?1:-1);
    p.x+=(1-e)*w*.045*side;p.y+=(1-e)*Math.min(w,h)*.025;p.w*=.91+.09*e;p.h*=.91+.09*e;p.rotation+=(1-e)*side*.045;
    if(p.x+p.w*.58<0||p.x-p.w*.58>w||p.y+p.h*.58<0||p.y-p.h*.58>h)continue;
    cineDrawCard(g,o,p,current?t:-1,alpha*e,current&&o.m.type==='tape');
  }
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
    const tiles=unique.map(m=>{
      cineCrop(tg,m.albumImage,0,0,12,12);const d=tg.getImageData(0,0,12,12).data,avg=[0,0,0];
      for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)avg[j]+=d[i+j]/144;
      const tileImage=magicCanvas(cell,cell);cineCrop(tileImage.getContext('2d'),m.albumImage,0,0,cell,cell);
      return {m,avg,used:0,image:tileImage};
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
      g.drawImage(tile.image,x*cell,y*cell);
      // Tint only the derived mosaic cell, never the original contribution.
      g.fillStyle='rgba('+rgb[j]+','+rgb[j+1]+','+rgb[j+2]+',0.38)';g.fillRect(x*cell,y*cell,cell,cell);
    }
    const rms=Math.sqrt(error/(3*N));
    // Conservative fallback for extremely mismatched source palettes.
    if(rms>103){result.reason='color_match';result.rms=rms;CINE.mosaic=result;return result;}
    // Introduce exact spatial detail from the reference, rather than just pixel-averaged colors.
    g.save();g.globalAlpha=.17;g.imageSmoothingQuality='high';g.drawImage(target,0,0,c.width,c.height);g.restore();
    // A sharp photographic finish: the mosaic remains a fine texture over the high-resolution portrait.
    const detail=magicCanvas(c.width,c.height),dg=detail.getContext('2d');
    dg.imageSmoothingQuality='high';dg.drawImage(target,0,0,detail.width,detail.height);
    dg.globalAlpha=.12;dg.drawImage(c,0,0);dg.globalAlpha=1;
    Object.assign(result,{ok:true,reason:null,rms,canvas:c,detail,cols,rows,reserved,unique:reserved.size});
  }catch(e){result.reason='asset';}
  CINE.mosaic=result;return result;
}
function cineMosaicBox(m,w,h,t){
  const r=m.canvas.width/m.canvas.height,scale=cineMix(1.11,1,cineP(t,8.7,11.4)),named=cineP(t,14.3,15.5),fh=Math.min(h*(.78-.105*named),w*.88/r)*scale,fw=fh*r;
  const cy=h*(.49-.048*named);return {x:(w-fw)/2,y:cy-fh/2,w:fw,h:fh};
}
function cineMosaicFrame(g,l,scene,w,h,t){
  const m=cineMosaic(scene.items,A.cover);
  const last=l.groups.at(-1)?.end||l.overview,cam=cineInter(last,l.overview,cineP(t,0,4.35));
  if(!m.ok){
    cineDrawWall(g,l,cam,w,h,A.index,10);
    g.save();g.globalAlpha*=cineP(t,14.3,15.5);cineNames(g,w,h,.90);g.restore();return;
  }
  if(t<4.35&&!reducedAlbum()){cineDrawWall(g,l,cam,w,h,A.index,10);return;}
  const b=cineMosaicBox(m,w,h,t),assembly=cineP(t,4.35,8.8);
  const mount=Math.max(2,Math.min(w,h)*.006),printAlpha=cineP(t,5.0,8.8);
  g.save();g.globalAlpha*=printAlpha;
  g.shadowColor='rgba(0,0,0,.65)';g.shadowBlur=Math.min(w,h)*.022;g.shadowOffsetY=Math.min(w,h)*.008;
  g.fillStyle='#e9dfcb';g.fillRect(b.x-mount,b.y-mount,b.w+mount*2,b.h+mount*2);g.restore();
  // Keep the support dark as tiles assemble; avoid an exposed white rectangle.
  g.save();g.globalAlpha*=printAlpha;g.fillStyle='#1d1917';g.fillRect(b.x,b.y,b.w,b.h);g.restore();
  if(assembly<1&&!reducedAlbum()){
    // The exact gallery card positions are the starting positions of the transformation.
    // Mosaic cells fill in in soft bands, then each original card docks at its reserved cell.
    const strips=12;
    for(let i=0;i<strips;i++){
      const a=cineP(t,5.3+(i%6)*.15,8.2+(i%6)*.10);if(!a)continue;
      const sy=i*m.canvas.height/strips,sh=m.canvas.height/strips;
      g.save();g.globalAlpha=a;g.drawImage(m.canvas,0,sy,m.canvas.width,sh,b.x,b.y+i*b.h/strips,b.w,b.h/strips+.5);g.restore();
    }
    for(const o of l.objects){
      const p=cineProject(o,l.overview,w,h);
      if(o.m.type!=='photo'||!m.reserved.has(o.m)){
        const fade=1-cineP(t,4.35,6.1);p.y+=Math.min(w,h)*.035*(1-fade);cineDrawCard(g,o,p,-1,fade);continue;
      }
      const i=m.reserved.get(o.m),xx=i%m.cols,yy=Math.floor(i/m.cols),tw=b.w/m.cols,th=b.h/m.rows,lag=(o.ordinal%7)*.105;
      const q=cineP(t,4.35+lag,7.8+lag),dest={x:b.x+(xx+.5)*tw,y:b.y+(yy+.5)*th,w:tw,h:th};
      const move={x:cineMix(p.x,dest.x,q),y:cineMix(p.y,dest.y,q),w:cineMix(p.w,tw,q),h:cineMix(p.h,th,q),rotation:p.rotation*(1-q)};
      cineDrawCard(g,o,move,-1,1-cineP(t,7.1+lag,8.6+lag));
    }
  }else{
    g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(m.canvas,b.x,b.y,b.w,b.h);
    // At the musical resolution, pull away into a clear photographic portrait with delicate tile texture.
    g.globalAlpha*=cineP(t,8.9,11.4);g.drawImage(m.detail,b.x,b.y,b.w,b.h);g.restore();
  }
  if(t>14.3||reducedAlbum()){
    g.save();g.globalAlpha*=cineP(t,14.3,15.5);cineNames(g,w,h,.88);g.restore();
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
  if(CINE.epoch!==A.epoch){CINE.epoch=A.epoch;CINE.layout=null;CINE.mosaic=null;CINE.sprites.clear();CINE.pixels=0;CINE.slow=0;CINE.qualityDrops=0;}
  const w=c.width,h=c.height,s=A.scenes[A.index],t=A.elapsed;
  if(!s)return;
  g.save();g.globalAlpha=1;cineBackground(g,w,h);
  if(s.kind==='opening'){
    if(A.started){
      const l=cineLayout(w,h);
      if(l.groups.length)cineTable(g,w,h,l.groups[0].start,cineP(t,3.9,5.5));
    }
    cineOpening(g,w,h,t);
    // Compute the mosaic before the reveal so the pullback does not hitch on a slower phone.
    const pending=A.scenes.find(q=>q.kind==='mosaic');
    if(pending&&A.cover&&pending.items.every(m=>m.albumImage)&&CINE.mosaicBuild!==A.epoch){
      const epoch=A.epoch;CINE.mosaicBuild=epoch;
      const build=()=>{if(A.epoch===epoch)cineMosaic(pending.items,A.cover);};
      if(window.requestIdleCallback)requestIdleCallback(build,{timeout:1200});else setTimeout(build,50);
    }
  }
  else if(s.kind==='empty')albumTitleA(g,albumWords()[36],w/2,h*.5,w*.84,Math.min(w,h)*.05);
  else{
    const l=cineLayout(w,h);
    if(s.kind==='mosaic'){
      const cam=cineInter(l.groups.at(-1)?.end||l.overview,l.overview,cineP(t,0,4.35));
      cineTable(g,w,h,cam);cineMosaicFrame(g,l,s,w,h,t);
    }
    else if(s.kind==='ending'){
      if(A.scenes[A.index-1]?.kind==='mosaic')cineTable(g,w,h,l.overview,1-cineP(t,0,1.8));
      cineEnding(g,l,w,h,t);
    }
    else{
      const cam=cineCamera(l,A.index,t);cineTable(g,w,h,cam);cineDrawWall(g,l,cam,w,h,A.index,t);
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
  }catch(e){if(token===CINE.musicToken)albumNotice(albumWords()[35]);}
}
async function cineStartVoice(scene,offset){
  stopAlbumVoice();cineSyncMusic();if(scene.kind!=='tape'||!A.ctx)return;
  const m=scene.items[0],token=A.voiceToken;musicLevel(true);
  try{
    let buf=m.albumAudio;if(!buf){const res=await fetch(m.data);if(!res.ok)throw Error('Voice');buf=await A.ctx.decodeAudioData(await res.arrayBuffer());m.albumAudio=buf;}
    if(token!==A.voiceToken||!A.playing)return;
    scene.duration=Math.max(7,buf.duration+3.5);
    const src=A.ctx.createBufferSource();src.buffer=buf;src.connect(A.voice);A.voiceSource=src;
    const lead=2.25,elapsed=A.elapsed,off=Math.max(0,elapsed-lead);
    if(off<buf.duration)src.start(A.ctx.currentTime+Math.max(0,lead-elapsed),off);
  }catch(e){if(token===A.voiceToken){albumNotice(albumWords()[35]);musicLevel(false);scene.duration=Math.min(scene.duration,6);}}
}
function cineTick(now){
  if(!A.playing)return;
  // Wall time and Web Audio run at the same rate; a slow render skips frames rather than delaying the score.
  if(!A.last)A.last=now;
  const delta=Math.max(0,(now-A.last)/1000);A.last=now;A.elapsed+=delta;
  while(A.elapsed>=A.scenes[A.index].duration){
    const d=A.scenes[A.index].duration;
    if(A.index>=A.scenes.length-1){A.elapsed=d;drawAlbum();if(A.export){finishAlbumExport();return;}pauseAlbum();revealControls();return;}
    A.elapsed-=d;A.index++;albumAccessible();startAlbumVoice(A.scenes[A.index],A.elapsed);
  }
  const start=performance.now();drawAlbum();updateAlbumControls();
  if(A.export)$('exportStatus').textContent=albumWords()[31]+' '+Math.round(parseFloat($('albumProgressFill').style.width)||0)+'%';
  else if(!reducedAlbum()){
    const render=performance.now()-start;CINE.slow=render>25?CINE.slow+1:Math.max(0,CINE.slow-2);
    if(CINE.slow>45&&CINE.qualityDrops<2){const c=$('albumCanvas');if(Math.min(c.width,c.height)>480){c.width=Math.round(c.width*.85);c.height=Math.round(c.height*.85);CINE.qualityDrops++;}CINE.slow=0;}
  }
  A.raf=requestAnimationFrame(cineTick);
}
function activateCinemaAlbum(){
  activateMagicAlbum();document.body.classList.remove('magic-album');document.body.classList.add('cinema-album');
  albumCoverURL='album/cinema-portrait.jpg';
  makeAlbumScenes=makeCinemaScenes;drawAlbum=drawCinemaAlbum;albumTick=cineTick;startAlbumVoice=cineStartVoice;
  startAlbumMusic=()=>{clearInterval(A.musicTimer);cineSyncMusic(true);};
  const pause=pauseAlbum,stop=stopAlbum,finish=finishAlbumExport,abort=abortExport;
  pauseAlbum=function(){cineStopMusic();pause();};
  stopAlbum=function(){cineStopMusic();stop();};
  finishAlbumExport=function(){cineStopMusic();finish();};
  abortExport=function(e){cineStopMusic();abort(e);};
  albumStep=function(d){if(!A.started||A.export)return;goAlbum(A.index+d);if(!A.playing){A.elapsed=Math.min(A.scenes[A.index].duration-.15,A.scenes[A.index].kind==='mosaic'?11.4:3.5);drawAlbum();updateAlbumControls();}else cineSyncMusic(true);revealControls();};
  cinePrefetch();cineLoadTable();
}
