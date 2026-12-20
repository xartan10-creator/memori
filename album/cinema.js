/* Memori — Every Moment, Together
 * Sample-only direction: persistent world, continuously moving camera,
 * color-matched photo mosaic, and synchronized original instrumental demo cues.
 * No changes to the live-event backend, no third-party services. */
const CINE={layout:null,mosaic:null,epoch:-1,sprites:new Map(),pixels:0,music:null,musicToken:0,buffers:new Map(),audioBytes:new Map(),slow:0,clock:'',qualityDrops:0,table:null,tablePending:false,patterns:new WeakMap(),mosaicBuild:-1,tapeTexture:null,tapePending:false};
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
// Deliberately irregular compositions, like real prints set down by hand.
// Nothing is randomly repositioned during playback; all offsets are deterministic.
const cineRand=(n)=>{const x=Math.sin(n*91.73+37.92)*43758.5453;return x-Math.floor(x);};
function cineSlots(items,box,wide,seed=0){
  const n=items.length;
  const at=(x,y,w,h)=>({x:box.x+(x-w/2)*box.w,y:box.y+(y-h/2)*box.h,w:w*box.w,h:h*box.h});
  if(n===1)return [at(.49,.49,.96,.96)];
  // Scatter photo-only piles with distinct, intentionally asymmetric compositions.
  // Three prints no longer automatically get one hero slot and two subordinate slots.
  if(items.every(m=>m.type==='photo')){
    const variation=seed%4;
    let places;
    if(n===2){
      places=wide?[
        [[.28,.43,.64,.90],[.73,.57,.63,.96]],
        [[.70,.37,.65,.93],[.28,.62,.65,.91]],
        [[.33,.32,.64,.76],[.70,.68,.70,.83]],
        [[.30,.61,.62,.90],[.70,.39,.69,.90]]
      ][variation]:[
        [[.39,.27,.91,.59],[.61,.73,.91,.60]],
        [[.59,.23,.83,.59],[.41,.73,.94,.62]],
        [[.38,.68,.87,.60],[.60,.27,.90,.57]],
        [[.53,.29,.95,.60],[.38,.74,.87,.56]]
      ][variation];
    }else if(n===3){
      places=wide?[
        [[.18,.35,.43,.77],[.52,.63,.45,.80],[.84,.38,.45,.82]],
        [[.28,.24,.50,.67],[.75,.49,.52,.85],[.24,.75,.47,.65]],
        [[.78,.25,.49,.65],[.25,.50,.53,.86],[.71,.77,.51,.63]],
        [[.20,.59,.47,.78],[.48,.31,.49,.79],[.82,.63,.43,.80]]
      ][variation]:[
        [[.37,.16,.79,.39],[.65,.49,.81,.40],[.41,.82,.81,.39]],
        [[.24,.30,.64,.43],[.75,.40,.62,.43],[.48,.70,.69,.43]],
        [[.52,.25,.69,.43],[.24,.64,.62,.43],[.77,.73,.64,.43]],
        [[.27,.36,.64,.47],[.72,.22,.64,.45],[.61,.72,.70,.43]]
      ][variation];
    }else{
      // Larger guest piles also use offset rows, not a perfectly centered grid.
      const cols=wide?3:2,rows=Math.ceil(n/cols);
      places=items.map((_,i)=>{
        const row=Math.floor(i/cols),col=i%cols,last=Math.min(cols,n-row*cols);
        const cx=(col+.5+(cols-last)*.50)/cols+(cineRand(seed*19+i+31)-.5)*.14;
        const cy=(row+.5)/rows+(cineRand(seed*23+i+52)-.5)*.14;
        return [cx,cy,(1.14+cineRand(seed*7+i)*.12)/cols,(1.10+cineRand(seed*11+i)*.11)/rows];
      });
    }
    return places.map(([x,y,w,h],i)=>at(x+(cineRand(seed*29+i+81)-.5)*.05,y+(cineRand(seed*31+i+98)-.5)*.035,w,h));
  }
  // Preserve the readable note/cassette composition and standalone memories.
  if(n===2){
    if(wide)return [at(.28,.47,.62,.98),at(.76,.56,.60,.89)];
    return [at(.47,.27,.93,.63),at(.55,.76,.88,.57)];
  }
  if(n===3&&items[0].type==='tape'){
    if(wide)return [at(.77,.29,.49,.53),at(.28,.49,.64,.96),at(.74,.73,.50,.53)];
    return [at(.57,.81,.86,.37),at(.44,.27,.92,.61),at(.49,.59,.82,.34)];
  }
  let cols=wide?3:2,rows=Math.ceil(n/cols);
  return items.map((_,i)=>at((i%cols+.5)/cols+(cineRand(i+9)-.5)*.08,(Math.floor(i/cols)+.5)/rows+(cineRand(i+22)-.5)*.09,1.12/cols,1.13/rows));
}
// Control the amount of overlap, rather than forcing the photo pile into a grid.
// A little corner overlap is intentional, but the central subjects stay visible.
function cineTidyPile(members){
  if(members.length<2)return;
  const areas=members.map(o=>o.w*o.h).sort((a,b)=>a-b),median=areas[Math.floor(areas.length/2)];
  for(const o of members){
    const area=o.w*o.h;
    const scale=cineClamp(Math.sqrt(cineClamp(area,median*.69,median*1.42)/area),.89,1.12);
    o.w*=scale;o.h*=scale;
  }
  for(let pass=0;pass<4;pass++)for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
    const a=members[i],b=members[j],dx=b.x-a.x,dy=b.y-a.y;
    const ox=(a.w+b.w)/2-Math.abs(dx),oy=(a.h+b.h)/2-Math.abs(dy);
    if(ox<=0||oy<=0)continue;
    const allowed=Math.min(a.w*a.h,b.w*b.h)*.14;
    if(ox*oy<=allowed)continue;
    const sx=ox-allowed/oy,sy=oy-allowed/ox;
    if(sx<sy){const v=(dx>=0?1:-1)*sx*.52;a.x-=v;b.x+=v;}
    else{const v=(dy>=0?1:-1)*sy*.52;a.y-=v;b.y+=v;}
  }
}
function cineLayout(w,h){
  const ratio=w/h,wide=ratio>=1,key=[A.epoch,ratio.toFixed(3),A.scenes.length].join(':');
  if(CINE.layout?.key===key)return CINE.layout;
  const min=Math.min(w,h),vw=w/min*1000,vh=h/min*1000;
  const gallery=A.scenes.map((s,i)=>({s,i})).filter(x=>['page','tape'].includes(x.s.kind));
  const cols=wide?Math.min(3,Math.max(1,Math.ceil(Math.sqrt(gallery.length*1.4)))):Math.min(3,Math.max(1,Math.ceil(Math.sqrt(gallery.length))));
  const groups=[],objects=[];
  gallery.forEach(({s,i},k)=>{
    const row=Math.floor(k/cols),ci=k%cols,n=Math.min(cols,gallery.length-row*cols),col=(row%2?n-1-ci:ci)+(cols-n)/2;
    const x=col*vw*.88+(cineRand(k+110)-.5)*vw*.15+(row%2?.036:-.036)*vw;
    const y=row*vh*.84+(cineRand(k+210)-.5)*vh*.12;
    const box={x:x-vw*.357,y:y-vh*.357,w:vw*.714,h:vh*.714};
    const photoPile=s.items.every(m=>m.type==='photo'),slots=cineSlots(s.items,box,wide,k);
    const members=s.items.map((m,j)=>{
      const q=objects.length,fit=cineFit(m,slots[j]),sign=photoPile?(cineRand(q+901)>.47?1:-1):((j+k)%2?1:-1),tilt=sign*(photoPile?(.055+cineRand(q+44)*.165):(.047+cineRand(q+44)*.105));
      const o={...fit,m,scene:i,ordinal:q,
        x:fit.x+(cineRand(q+64)-.5)*vw*.032,
        y:fit.y+(cineRand(q+82)-.5)*vh*.036,
        w:fit.w*(1.015+cineRand(q+32)*.085),h:fit.h*(1.015+cineRand(q+32)*.085),
        rotation:tilt,zOrder:m.type==='photo'?j:m.type==='note'?8:9};
      objects.push(o);return o;
    });
    if(photoPile)cineTidyPile(members);
    // Actual bounds of the laid-out cards determine zoom; no reserved space for missing memories.
    const bounds=cineBounds(members),cx=(bounds.l+bounds.r)/2,cy=(bounds.t+bounds.b)/2;
    const z=Math.min(1.40,vw*.88/Math.max(1,bounds.r-bounds.l),vh*.85/Math.max(1,bounds.b-bounds.t));
    const start={x:cx,y:cy,z},end={x:cx+vw*.012*(row%2?-1:1),y:cy-vh*.01,z:z*.97};
    if(s.mode==='living'&&!wide&&members.length>2){
      const focus=cineBounds(members.filter(o=>o.m.type!=='photo'));
      end.x=(focus.l+focus.r)/2;end.y=(focus.t+focus.b)/2;end.z=Math.min(1.38,vw*.85/(focus.r-focus.l),vh*.73/(focus.b-focus.t));
    }
    groups.push({i,start,end,members,mode:s.mode});
  });
  const bounds=cineBounds(objects),overview={x:(bounds.l+bounds.r)/2,y:(bounds.t+bounds.b)/2,z:Math.min(vw*.84/Math.max(1,bounds.r-bounds.l),vh*.76/Math.max(1,bounds.b-bounds.t),1.0)};
  const drawOrder=objects.slice().sort((a,b)=>a.scene-b.scene||a.zOrder-b.zOrder);
  const layout={key,vw,vh,wide,groups,objects,drawOrder,overview,byIndex:new Map(groups.map(g=>[g.i,g]))};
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
function cineLoadTape(){
  if(CINE.tapeTexture||CINE.tapePending)return;
  CINE.tapePending=true;const im=new Image();
  im.onload=()=>{CINE.tapeTexture=im;CINE.sprites.clear();CINE.pixels=0;if(document.body.classList.contains('cinema-album')&&!A.playing)drawAlbum();};
  im.onerror=()=>{CINE.tapePending=false;};im.src='album/cinema-cassette.webp?v=1';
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
function cineSprite(o,detail){
  const level=detail<150?160:detail<360?360:760,key=[o.ordinal,o.w.toFixed(0),o.h.toFixed(0),level].join(':');
  if(CINE.sprites.has(key)){const entry=CINE.sprites.get(key);CINE.sprites.delete(key);CINE.sprites.set(key,entry);return entry;}
  const border=.075,scale=level/Math.max(o.w,o.h),w=Math.max(4,Math.round(o.w*scale)),h=Math.max(4,Math.round(o.h*scale)),pad=Math.max(4,Math.round(Math.max(w,h)*border));
  const c=magicCanvas(w+pad*2,h+pad*2),g=c.getContext('2d'),m=o.m;
  if(m.type==='photo'){
    const im=m.albumImage,b=Math.max(2,w*.021),bottom=Math.max(7,w*.053);
    g.shadowColor='#080400c9';g.shadowBlur=pad*.64;g.shadowOffsetX=pad*.13;g.shadowOffsetY=pad*.24;
    const paper=g.createLinearGradient(pad,pad,pad+w,pad+h);
    paper.addColorStop(0,'#fcf8f0');paper.addColorStop(.65,'#f1ece3');paper.addColorStop(1,'#e5daca');
    fillA(g,pad,pad,w,h,Math.max(.3,w*.001),paper);g.shadowColor='transparent';
    g.strokeStyle='rgba(255,255,255,.50)';g.lineWidth=Math.max(.4,w*.0014);g.strokeRect(pad+.6,pad+.6,w-1.2,h-1.2);
    if(im){const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight,k=Math.min((w-2*b)/iw,(h-b-bottom)/ih);g.drawImage(im,pad+(w-iw*k)/2,pad+b+((h-b-bottom)-ih*k)/2,iw*k,ih*k);}
    fitTextA(g,m.guest,pad+w/2,pad+h-bottom*.49,w-2*b,Math.min(bottom*.72,w*.06),6,'#4a4136','Caveat, cursive');
  }else if(m.type==='note'){
    cineRealLetter(g,m,pad,pad,w,h,o.ordinal);
  }else cineTapePhoto(g,m,pad,pad,w,h,0);
  const pixels=c.width*c.height;const entry={canvas:c,pixels,innerW:w,innerH:h};CINE.sprites.set(key,entry);CINE.pixels+=pixels;
  while(CINE.pixels>7e6&&CINE.sprites.size>1){const k=CINE.sprites.keys().next().value;CINE.pixels-=CINE.sprites.get(k).pixels;CINE.sprites.delete(k);}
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
function cineDrawWall(g,l,cam,w,h,index,t,alpha=1){
  // A real table is already laid out; the travelling camera discovers the memories.
  // No cards pop into existence, scale up, or fly around the table.
  for(const o of l.drawOrder){
    const current=o.scene===index,p=cineProject(o,cam,w,h);
    const a=Math.abs(p.rotation),ex=(p.w*Math.cos(a)+p.h*Math.sin(a))*.55,ey=(p.w*Math.sin(a)+p.h*Math.cos(a))*.55;
    if(p.x+ex<0||p.x-ex>w||p.y+ey<0||p.y-ey>h)continue;
    cineDrawCard(g,o,p,current?t:-1,alpha,current&&o.m.type==='tape');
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
      let medium=null,large=null;
      if(unique.length<=64){medium=magicCanvas(128,128);cineCrop(medium.getContext('2d'),m.albumImage,0,0,128,128);large=magicCanvas(320,320);cineCrop(large.getContext('2d'),m.albumImage,0,0,320,320);}
      return {m,avg,used:0,image:tileImage,medium,large};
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
    Object.assign(result,{ok:true,reason:null,rms,canvas:c,detail,cols,rows,reserved,tiles,picked,rgb,unique:reserved.size});
  }catch(e){result.reason='asset';}
  CINE.mosaic=result;return result;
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
  const m=cineMosaic(scene.items,A.cover),last=l.groups.at(-1)?.end||l.overview;
  if(!m.ok){
    const cam=cineInter(last,l.overview,cineP(t,0,4.35));
    cineTable(g,w,h,cam);cineDrawWall(g,l,cam,w,h,A.index,10);
    g.save();g.globalAlpha*=cineP(t,14.3,15.5);cineNames(g,w,h,.90);g.restore();return;
  }
  const anchor=cineRevealAnchor(l,m),optical=reducedAlbum()?1:cineP(t,4.52,5.60);
  if(optical<1){
    const cam=cineRevealCamera(l,m,w,h,t);
    cineTable(g,w,h,cam);cineDrawWall(g,l,cam,w,h,A.index,10);
  }
  if(optical>.001){
    g.save();g.globalAlpha*=optical;
    // A quiet photographic match dissolve, then one uninterrupted optical pullback.
    // The crescendo lands precisely as the full portrait resolves at 11.4s.
    cineBackground(g,w,h);
    const b=cineRevealLens(m,w,h,t,anchor),tw=b.w/m.cols;
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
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
      const waiting=!A.started&&!$('albumBegin').disabled;
      if(waiting){$('albumBegin').disabled=true;$('albumInfo').textContent=albumWords()[30];}
      const build=()=>{if(A.epoch!==epoch)return;cineMosaic(pending.items,A.cover);if(waiting&&!A.started){$('albumBegin').disabled=false;$('albumInfo').textContent=albumWords()[15];drawAlbum();}};
      if(window.requestIdleCallback)requestIdleCallback(build,{timeout:500});else setTimeout(build,20);
    }
  }
  else if(s.kind==='empty')albumTitleA(g,albumWords()[36],w/2,h*.5,w*.84,Math.min(w,h)*.05);
  else{
    const l=cineLayout(w,h);
    if(s.kind==='mosaic')cineMosaicFrame(g,l,s,w,h,t);
    else if(s.kind==='ending')cineEnding(g,l,w,h,t);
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
  cinePrefetch();cineLoadTable();cineLoadTape();
}
