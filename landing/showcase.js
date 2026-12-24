(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = $('showcase'), canvas = $('showcase-canvas');
  if (!dialog || !canvas || !dialog.showModal) return;
  const ctx = canvas.getContext('2d', { alpha:false });
  if (!ctx) return;
  const poster = $('watch-demo'), overlay = $('showcase-overlay'), controls = $('showcase-controls');
  const playBtn = $('showcase-play'), book = $('showcase-book'), pauseBtn = $('showcase-pause'), soundBtn = $('showcase-sound');
  const audio = new Audio('landing/showcase-score.mp3?v=2');
  audio.preload = 'metadata';
  const words = {
    en:['The Memori experience','Preparing the film…','Play','Watch again','Book your event','Pause','Continue','Mute','Unmute','Close showcase','Illustrative memories','A night seen through their eyes.','In their own words.','A voice to keep.','One night. A thousand perspectives.','Your night.','Their memories.','Yours forever.','May you never stop finding joy in the little things.','With love, Nora','Unable to load the film. Please try again.'],
    sq:['Përvoja me Memori','Po përgatitet filmi…','Shiko filmin','Shikoje përsëri','Rezervo eventin','Pauzë','Vazhdo','Çaktivizo zërin','Aktivizo zërin','Mbyll filmin','Kujtime të krijuara për demonstrim','Një natë, e parë me sytë e tyre.','Urime që mbeten në zemër.','Edhe zërat bëhen kujtime.','Çast pas çasti, e gjithë historia.','Festa jote.','Kujtimet e tyre.','Me ty përgjithmonë.','Ju uroj një jetë plot dashuri, të qeshura dhe gëzim në gjërat e vogla.','Me dashuri, Nora','Filmi nuk u hap. Provo përsëri.'],
    mk:['Доживеј го Memori','Филмот се подготвува…','Пушти го филмот','Погледни повторно','Резервирај настан','Пауза','Продолжи','Исклучи звук','Вклучи звук','Затвори го филмот','Спомени создадени за демонстрација','Една вечер, видена низ нивните очи.','Желби што остануваат во срцето.','И гласовите стануваат спомени.','Миг по миг, целата приказна.','Твојата прослава.','Нивните спомени.','Со тебе засекогаш.','Ви посакувам живот исполнет со љубов, смеа и радост во малите нешта.','Со љубов, Нора','Филмот не се вчита. Обиди се повторно.'],
    tr:['Memori deneyimi','Film hazırlanıyor…','Filmi izle','Yeniden izle','Etkinliğini planla','Duraklat','Devam et','Sesi kapat','Sesi aç','Filmi kapat','Tanıtım için hazırlanmış temsili anılar','Bir gece, sevdiklerinin gözünden.','Kalpten gelen dilekler.','Sesler de anıya dönüşür.','Anılar birleşir, hikâyen tamamlanır.','Senin gecen.','Onların anıları.','Ömür boyu seninle.','Bir ömür boyu sevgi, kahkaha ve küçük mutluluklar sizinle olsun.','Sevgiler, Nora','Film açılamadı. Lütfen tekrar dene.']
  };
  let t = words.en, images, items, mosaic, mosaicLayout, mosaicScene, table, vignette, artLang, W=1,H=1, cssW=1,cssH=1;
  let loadTask, playing=false, elapsed=0, startTime=0, lastFrame=-Infinity, raf=0, run=0, ready=false, muted=false, soundClock=false, playback=0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = x => Math.max(0,Math.min(1,x));
  const lerp = (a,b,f) => a+(b-a)*f;
  const smooth = x => {x=clamp(x);return x*x*(3-2*x)};
  const show = (v,start,end,fade=.6) => smooth((v-start)/fade)*smooth((end-v)/fade);
  const assets = {
    hero:'landing/hero.jpg',p1:'album/wedding-1.jpg',p2:'album/wedding-2.jpg',p3:'album/wedding-3.jpg',p4:'album/wedding-4.jpg',
    sheet:'album/cinema-sheet.jpg',portrait:'album/cinema-portrait.jpg',table:'album/cinema-table.jpg',tape:'album/cinema-cassette.webp'
  };
  function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function loadImages(){
    if(!loadTask)loadTask=Promise.all(Object.entries(assets).map(([key,url])=>new Promise((resolve,reject)=>{
      const im=new Image();im.onload=()=>resolve([key,im]);im.onerror=()=>reject(Error('Missing showcase image'));im.src=url;
    }))).then(v=>images=Object.fromEntries(v)).catch(e=>{loadTask=null;throw e});
    return loadTask;
  }
  function cover(c,im,x,y,w,h){
    const scale=Math.max(w/im.width,h/im.height),sw=w/scale,sh=h/scale;
    c.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,x,y,w,h);
  }
  function lineText(c,s,x,y,size,color='#f8eedc',align='center',font='Georgia'){
    c.font=size+'px '+font;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);
  }
  function wrapped(c,s,width,size,font){
    c.font=size+'px '+font;const lines=[];let line='';
    for(const word of s.split(' ')){const next=line?line+' '+word:word;if(line&&c.measureText(next).width>width){lines.push(line);line=word}else line=next}
    if(line)lines.push(line);return lines;
  }
  function card(im,w,h,name,tile){
    const margin=22,base=surface(w+2*margin,h+2*margin),c=base.getContext('2d');
    c.shadowColor='#0009';c.shadowBlur=16;c.shadowOffsetY=10;c.fillStyle='#f2e9d6';c.fillRect(margin,margin,w,h);c.shadowColor='transparent';
    const b=13, photoH=h-53;
    if(tile!==undefined)c.drawImage(im,(tile%6)*256,Math.floor(tile/6)*256,256,256,margin+b,margin+b,w-2*b,photoH);
    else cover(c,im,margin+b,margin+b,w-2*b,photoH);
    lineText(c,name,base.width/2,margin+h-22,22,'#625440','center','italic Georgia');
    return base;
  }
  function note(){
    const c=surface(500,390),p=c.getContext('2d');
    p.shadowColor='#000a';p.shadowBlur=18;p.shadowOffsetY=10;p.fillStyle='#f1e6cc';
    p.beginPath();p.moveTo(22,22);for(let i=0;i<=12;i++)p.lineTo(22+i*38,22+Math.sin(i*2.8)*2);p.lineTo(480,365);for(let i=12;i>=0;i--)p.lineTo(22+i*38,365+Math.sin(i*3.1)*2);p.closePath();p.fill();p.shadowColor='transparent';
    for(let y=90;y<330;y+=42){p.strokeStyle='#b8a78a55';p.beginPath();p.moveTo(50,y);p.lineTo(450,y);p.stroke()}
    const lines=wrapped(p,t[18],402,31,'italic Georgia');lines.forEach((s,i)=>lineText(p,s,50,77+i*42,31,'#344965','left','italic Georgia'));
    lineText(p,t[19],448,323,25,'#344965','right','italic Georgia');return c;
  }
  // Use the exact production mosaic functions from album/cinema.js. Only
  // the showcase's private, fictional tabletop and data are adapted.
  const demoState={epoch:1,cover:null,name:'Arben & Elira',date:'',index:0,export:false};
  globalThis.A=demoState;
  globalThis.magicCanvas=(w,h)=>surface(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
  globalThis.reducedAlbum=()=>reduced.matches;
  globalThis.albumTitleA=(g,s,x,y,w,z,color)=>{g.font=z+'px Georgia';if(g.measureText(s).width>w)z*=w/g.measureText(s).width;lineText(g,s,x,y,z,color);};
  globalThis.fitTextA=(g,s,x,y,w,z,min,color,font)=>{g.font=z+'px '+font;z=Math.max(min,Math.min(z,z*w/Math.max(1,g.measureText(s).width)));lineText(g,s,x,y,z,color,'center',font);};
  // The production finale's camera uses the original renderer's world units
  // (1000 per short canvas edge). The adapter preserves this showcase table.
  cineRenderTable=(g,l,cam,w,h,index,tm,alpha=1)=>{
    g.save();g.globalAlpha*=alpha;renderTable(34,[cam.x,cam.y,cam.z*Math.min(w,h)/1000]);g.restore();
  };
  function prepareMosaic(){
    if(mosaic)return;
    const sheet=images.sheet,tw=sheet.width/6,th=sheet.height/4;
    const memories=new Map();
    for(let i=0;i<24;i++){
      const tile=surface(Math.round(tw),Math.round(th));tile.getContext('2d').drawImage(sheet,i%6*tw,Math.floor(i/6)*th,tw,th,0,0,tile.width,tile.height);
      memories.set('sheet:'+i,{type:'photo',albumImage:tile});
    }
    for(const key of ['hero','p1','p2','p3','p4'])memories.set(key,{type:'photo',albumImage:images[key]});
    demoState.cover=images.portrait;
    mosaicScene={kind:'mosaic',style:'portrait',items:[...memories.values()],duration:18};
    mosaic=cineMosaic(mosaicScene.items,demoState.cover);
    if(!mosaic.ok)throw Error('Production mosaic failed: '+mosaic.reason);
    return memories;
  }
  let mosaicMemories;
  function prepareLayout(){
    const k=1000/Math.min(W,H),[x,y,z]=camera(32.5),[ox,oy,oz]=camera(34);
    mosaicLayout={vw:W*k,vh:H*k,overview:{x:ox,y:oy,z:oz*k},groups:[{end:{x,y,z:z*k}}],objects:items.filter(i=>i.memory).map(i=>({m:i.memory,x:i.x,y:i.y,w:i.w,h:i.h,rotation:i.r}))};
  }
  function prepare(){
    if(items&&artLang===document.documentElement.lang)return;
    artLang=document.documentElement.lang;
    table=surface(1600,1100);const c=table.getContext('2d');cover(c,images.table,0,0,1600,1100);c.fillStyle='#08060438';c.fillRect(0,0,1600,1100);
    // Organic overlapping prints, placed on real tabletop imagery.
    const configs=[
      ['sheet',290,250,293,275,-.16,'Hana',1,4.2],['sheet',680,150,305,276,.12,'Luan',9,4.6],
      ['sheet',1340,170,267,250,.14,'Mira',15,4.9],['sheet',230,790,335,305,.12,'Ilir',18,5.1],
      ['sheet',780,920,305,282,-.13,'Adela',21,5.4],['sheet',1440,930,290,268,.22,'Sara',20,5.7],
      ['p1',525,415,534,397,-.085,'Nora',undefined,5.4],
      ['p3',1165,465,535,397,.095,'Emma',undefined,9.5],
      ['hero',660,770,595,414,-.055,'Ardit',undefined,13.8],
      ['p2',1000,110,355,268,-.13,'Hana',undefined,6.1],
      ['p4',88,475,250,340,-.055,'Luan',undefined,6.5]
    ];
    mosaicMemories=mosaicMemories||prepareMosaic();
    items=configs.map(([key,x,y,w,h,r,name,tile,at])=>({x,y,w,h,r,at,memory:mosaicMemories.get(tile===undefined?key:'sheet:'+tile),im:card(images[key],w,h,name,tile)}));
    items.push({x:1215,y:785,w:470,h:350,r:-.09,at:19.1,im:note()});
    items.push({x:770,y:465,w:440,h:262,r:.10,at:25.1,im:images.tape});

  }
  function resize(){
    const rect=canvas.getBoundingClientRect();cssW=Math.max(1,rect.width);cssH=Math.max(1,rect.height);
    const d=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1900000/(cssW*cssH)));
    W=Math.round(cssW*d);H=Math.round(cssH*d);canvas.width=W;canvas.height=H;
    vignette=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.20,W/2,H/2,Math.hypot(W,H)*.56);
    vignette.addColorStop(0,'#0000');vignette.addColorStop(.68,'#0001');vignette.addColorStop(1,'#000a');
    if(items)prepareLayout();
    if(ready) draw(elapsed);
  }
  function title(s,y,size,color='#f4ead8'){
    const max=W*.86;ctx.font=size+'px Georgia';const measured=ctx.measureText(s).width;if(measured>max)size*=max/measured;
    lineText(ctx,s,W/2,H*y,size,color);
  }
  function bottom(s,opacity=1){
    ctx.save();ctx.globalAlpha=opacity;const sz=Math.max(12,Math.min(W*.040,H*.035,25));
    ctx.font=sz+'px Manrope, sans-serif';const lines=wrapped(ctx,s,W*.84,sz,'Manrope, sans-serif');
    ctx.shadowColor='#000';ctx.shadowBlur=10;lines.forEach((l,i)=>lineText(ctx,l,W/2,H*.80+i*(sz+4),sz,'#f9ecdb','center','Manrope, sans-serif'));ctx.restore();
  }
  // Keyframes describe the same world in both orientations. Each linger has a
  // small drift, and transitions ease continuously without changing the layout.
  const cameras=[
    [4,800,550,0],[6.2,810,548,0],[8.2,525,415,7],[11.1,540,405,7],
    [13.0,1165,465,7],[15.3,1150,460,7],[17.1,660,770,8],[19.1,675,760,8],
    [21.3,1215,785,9],[24.6,1200,780,9],[26.6,770,465,10],[32.5,785,465,10],[34,800,550,0]
  ];
  function camera(time){
    let i=cameras.findIndex(p=>p[0]>time);if(i<1)i=i===0?1:cameras.length-1;
    const a=cameras[i-1],b=cameras[i],f=smooth((time-a[0])/(b[0]-a[0]));
    const wide=Math.min(W/1600,H/1100)*1.12,fit=(w,h)=>Math.min(W/w,H/h)*.80;
    const zoom=[wide,0,0,0,0,0,0,fit(570,435),fit(650,455),fit(520,410),fit(455,290)];
    return [lerp(a[1],b[1],f),lerp(a[2],b[2],f),lerp(zoom[a[3]],zoom[b[3]],f)];
  }
  function renderTable(time,[x,y,z]){
    // Soft dark continuation outside the edges of the physical table.
    cover(ctx,images.table,0,0,W,H);ctx.fillStyle='#0008';ctx.fillRect(0,0,W,H);
    ctx.save();ctx.translate(W/2,H/2);ctx.scale(z,z);ctx.translate(-x,-y);ctx.drawImage(table,0,0);
    for(const item of items){
      const appear=smooth((time-item.at)/1.1);if(!appear)continue;
      ctx.save();ctx.globalAlpha=appear;ctx.translate(item.x,item.y+20*(1-appear));ctx.rotate(item.r-.045*(1-appear));
      const width=item.w+44,height=item.h+44;
      ctx.drawImage(item.im,-width/2,-height/2,width,height);ctx.restore();
    }
    ctx.restore();ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  }
  function tabletop(time){
    renderTable(time,camera(reduced.matches?(cameras.filter(a=>a[0]<=time).at(-1)?.[0]||4):time));
    const label=time<19.5?t[11]:time<25.2?t[12]:t[13];
    const fade=time<19.5?show(time,5,19.5):time<25.2?show(time,20.1,25.4):show(time,26.1,33.5);
    bottom(label,fade);
  }
  function reveal(time){
    // No imitation: the live album's exact color-matching, anchor selection,
    // optical match dissolve, high-detail zoom and final portrait framing.
    cineMosaicFrame(ctx,mosaicLayout,mosaicScene,W,H,time);
  }
  function draw(time){
    ctx.fillStyle='#11100f';ctx.fillRect(0,0,W,H);
    if(time<4.7){
      ctx.save();ctx.globalAlpha=show(time,0,4.8,.9);
      title('Arben & Elira',.47,Math.min(W*.087,H*.097));title('memori.',.57,Math.min(W*.039,H*.039),'#d5b78c');ctx.restore();
    }else if(time<23){
      // Keep the 45-second showcase; give the full real 18-second reveal
      // room to breathe, with the earlier tabletop scenes slightly shorter.
      const body=4.7+(time-4.7)*(32.5-4.7)/(23-4.7);
      tabletop(body);
      ctx.fillStyle='rgba(17,16,15,'+(1-smooth((time-4.7)/.47))+')';ctx.fillRect(0,0,W,H);
    }else if(time<41){
      reveal(time-23);
    }else{
      const f=smooth((time-41)/.7);
      if(f<1){reveal(18);ctx.fillStyle='rgba(17,16,15,'+f+')';ctx.fillRect(0,0,W,H);}
      ctx.save();ctx.globalAlpha=f;
      const size=Math.min(W*.073,H*.078);
      title(t[15],.36,size);title(t[16],.44,size);title(t[17],.52,size);
      title('memori.',.66,Math.min(W*.095,H*.10),'#dfc6a2');ctx.restore();
    }
  }
  // Word indexes: 15/16/17 are tagline, 18/19 are note and signature, 20 is error.
  function updateControls(){
    pauseBtn.textContent=playing?t[5]:t[6];soundBtn.textContent=muted?t[8]:t[7];soundBtn.setAttribute('aria-pressed',String(muted));
  }
  function beginAudio(){
    const id=playback;
    if(Math.abs(audio.currentTime-elapsed)>.5){try{audio.currentTime=elapsed}catch{}}
    audio.muted=muted;
    audio.play().then(()=>{
      if(id!==playback)return;
      if(playing&&dialog.open){soundClock=true;if(Math.abs(audio.currentTime-elapsed)>1){try{audio.currentTime=elapsed}catch{}}}
      else audio.pause();
    }).catch(()=>{
      if(id!==playback)return;
      soundClock=false;muted=true;audio.muted=true;updateControls();
    });
  }
  function setPlaying(value){
    ++playback;playing=value;cancelAnimationFrame(raf);soundClock=false;
    if(value){
      startTime=performance.now()-elapsed*1000;lastFrame=-Infinity;
      beginAudio();raf=requestAnimationFrame(tick);
    }else audio.pause();
    updateControls();
  }
  function finish(){
    elapsed=45;setPlaying(false);controls.hidden=true;overlay.hidden=false;
    $('showcase-title').textContent=t[17];$('showcase-status').textContent='memori.';
    playBtn.textContent=t[3];playBtn.hidden=false;book.hidden=false;book.textContent=t[4];playBtn.focus();
  }
  function tick(now){
    if(!playing||!dialog.open)return;
    if(now-lastFrame>=29){
      lastFrame=now;elapsed=Math.min(45,Math.max(elapsed,(now-startTime)/1000));
      if(elapsed>=44.98){draw(45);finish();return}
      draw(elapsed);$('showcase-progress').value=elapsed;
    }
    raf=requestAnimationFrame(tick);
  }
  function start(){
    overlay.hidden=true;controls.hidden=false;elapsed=0;$('showcase-progress').value=0;draw(0);setPlaying(true);
  }
  async function prepareOpen(id){
    try{
      await loadImages();if(id!==run||!dialog.open)return;
      prepare();ready=true;resize();
      // A direct tap on Play enables sound reliably, including on iOS Safari.
      $('showcase-status').textContent=t[10];playBtn.textContent=t[2];playBtn.hidden=false;playBtn.focus();
    }catch(e){
      if(id!==run||!dialog.open)return;
      $('showcase-status').textContent=t[20];playBtn.textContent=t[2];playBtn.hidden=false;
    }
  }
  function open(){
    if(dialog.open)return;
    const id=++run;t=words[document.documentElement.lang]||words.en;ready=false;muted=false;elapsed=0;
    $('showcase-title').textContent=t[0];$('showcase-status').textContent=t[1];$('showcase-close').setAttribute('aria-label',t[9]);
    $('showcase-disclosure').textContent=t[10];$('showcase-progress').setAttribute('aria-label',({en:'Film progress',sq:'Ecuria e filmit',mk:'Тек на филмот',tr:'Film ilerlemesi'})[document.documentElement.lang]||'Film progress');overlay.hidden=false;controls.hidden=true;playBtn.hidden=true;book.hidden=true;
    dialog.showModal();resize();$('showcase-close').focus();audio.volume=.86;audio.preload='auto';
    prepareOpen(id);
  }
  function cleanup(){++run;setPlaying(false);elapsed=0;try{audio.currentTime=0}catch{}poster.focus()}
  poster.addEventListener('click',e=>{e.preventDefault();open()});
  $('showcase-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',cleanup);
  playBtn.addEventListener('click',()=>{if(ready){start();pauseBtn.focus()}else{playBtn.hidden=true;$('showcase-status').textContent=t[1];prepareOpen(run)}});
  book.addEventListener('click',()=>dialog.close());
  pauseBtn.addEventListener('click',()=>setPlaying(!playing));
  soundBtn.addEventListener('click',()=>{muted=!muted;audio.muted=muted;if(!muted&&playing&&!soundClock)beginAudio();updateControls()});
  audio.addEventListener('error',()=>{if(!playing)return;soundClock=false;startTime=performance.now()-elapsed*1000;muted=true;updateControls()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)setPlaying(false)});
  window.addEventListener('resize',()=>{if(dialog.open)resize()});
})();
