(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = $('showcase'), canvas = $('showcase-canvas');
  if (!dialog || !canvas || !dialog.showModal) return;
  const ctx = canvas.getContext('2d', { alpha:false });
  if (!ctx) return;
  const poster = $('watch-demo'), overlay = $('showcase-overlay'), controls = $('showcase-controls');
  const playBtn = $('showcase-play'), book = $('showcase-book'), pauseBtn = $('showcase-pause'), soundBtn = $('showcase-sound');
  const audio = new Audio('landing/showcase-score.mp3');
  audio.preload = 'metadata';
  const words = {
    en:['The Memori experience','Preparing the film…','Play','Watch again','Book your event','Pause','Continue','Mute','Unmute','Close showcase','Illustrative memories','A night seen through their eyes.','In their own words.','A voice to keep.','One night. A thousand perspectives.','Your night.','Their memories.','Yours forever.','May you never stop finding joy in the little things.','With love, Nora','Unable to load the film. Please try again.'],
    sq:['Përvoja Memori','Filmi po përgatitet…','Luaje filmin','Shikoje sërish','Rezervo eventin','Ndalo','Vazhdo','Pa zë','Aktivizo zërin','Mbylle filmin','Kujtime ilustruese','Një natë, përmes syve të tyre.','Me fjalët e tyre.','Një zë për ta ruajtur.','Një natë. Një mijë këndvështrime.','Nata jote.','Kujtimet e tyre.','Të tuat përgjithmonë.','Uroj që të gjeni gjithmonë gëzim në gjërat e vogla.','Me dashuri, Nora','Filmi nuk u ngarkua. Provo përsëri.'],
    mk:['Доживувањето Memori','Филмот се подготвува…','Пушти го филмот','Гледај повторно','Резервирај настан','Пауза','Продолжи','Исклучи звук','Вклучи звук','Затвори го филмот','Илустративни спомени','Една вечер низ нивните очи.','Со нивни зборови.','Глас за паметење.','Една вечер. Илјада перспективи.','Твојата вечер.','Нивните спомени.','Твои засекогаш.','Секогаш наоѓајте радост во малите нешта.','Со љубов, Нора','Филмот не се вчита. Обиди се повторно.'],
    tr:['Memori deneyimi','Film hazırlanıyor…','Filmi oynat','Tekrar izle','Etkinliğini planla','Duraklat','Devam et','Sesi kapat','Sesi aç','Filmi kapat','Temsili anılar','Onların gözünden bir gece.','Kendi sözleriyle.','Saklanacak bir ses.','Bir gece. Bin farklı bakış açısı.','Senin gecen.','Onların anıları.','Sonsuza dek senin.','Küçük şeylerde mutluluk bulmayı hiç bırakmayın.','Sevgiler, Nora','Film yüklenemedi. Tekrar dene.']
  };
  let t = words.en, images, items, mosaic, table, vignette, artLang, W=1,H=1, cssW=1,cssH=1;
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
  function makeMosaic(){
    const cols=30,rows=40,cell=24,m=surface(cols*cell,rows*cell),p=m.getContext('2d');
    const sample=surface(cols,rows),q=sample.getContext('2d',{willReadFrequently:true});q.drawImage(images.portrait,0,0,cols,rows);const pixels=q.getImageData(0,0,cols,rows).data;
    const tiny=surface(1,1),a=tiny.getContext('2d',{willReadFrequently:true}),colors=[];
    for(let i=0;i<24;i++){a.drawImage(images.sheet,i%6*256,Math.floor(i/6)*256,256,256,0,0,1,1);colors.push(Array.from(a.getImageData(0,0,1,1).data).slice(0,3))}
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const [r,g,b]=pixels.slice((y*cols+x)*4,(y*cols+x)*4+3);
      let best=0,score=Infinity;
      colors.forEach((v,i)=>{const d=(v[0]-r)**2+(v[1]-g)**2+(v[2]-b)**2+((x*13+y*7+i*17)%23)*90;if(d<score){score=d;best=i}});
      p.drawImage(images.sheet,best%6*256,Math.floor(best/6)*256,256,256,x*cell,y*cell,cell,cell);
      p.fillStyle='rgba('+r+','+g+','+b+',.53)';p.fillRect(x*cell,y*cell,cell,cell);
    }
    return m;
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
    items=configs.map(([key,x,y,w,h,r,name,tile,at])=>({x,y,w,h,r,at,im:card(images[key],w,h,name,tile)}));
    items.push({x:1215,y:785,w:470,h:350,r:-.09,at:19.1,im:note()});
    items.push({x:770,y:465,w:440,h:262,r:.10,at:25.1,im:images.tape});
    mosaic=mosaic||makeMosaic();
  }
  function resize(){
    const rect=canvas.getBoundingClientRect();cssW=Math.max(1,rect.width);cssH=Math.max(1,rect.height);
    const d=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1900000/(cssW*cssH)));
    W=Math.round(cssW*d);H=Math.round(cssH*d);canvas.width=W;canvas.height=H;
    vignette=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.20,W/2,H/2,Math.hypot(W,H)*.56);
    vignette.addColorStop(0,'#0000');vignette.addColorStop(.68,'#0001');vignette.addColorStop(1,'#000a');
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
  function tabletop(time){
    const [x,y,z]=camera(reduced.matches?(cameras.filter(a=>a[0]<=time).at(-1)?.[0]||4):time);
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
    const label=time<19.5?t[11]:time<25.2?t[12]:t[13];
    const fade=time<19.5?show(time,5,19.5):time<25.2?show(time,20.1,25.4):show(time,26.1,33.5);
    bottom(label,fade);
  }
  function reveal(time){
    // Build the portrait from 40 precomposed strips, then resolve into the
    // original high-resolution image without changing the composition.
    const f=smooth((time-34)/5.0), vh=Math.min(H*.79,W*1.18),vw=vh*.75;
    const size=lerp(1.16,1,f),w=vw*size,h=vh*size,x=(W-w)/2,y=(H-h)/2-H*.035;
    for(let i=0;i<40;i++){
      const q=smooth((time-34-(i%7)*.13-Math.floor(i/7)*.12)/2.0);
      ctx.save();ctx.globalAlpha=q;ctx.drawImage(mosaic,0,i*24,mosaic.width,24,x+(i%2?1:-1)*(1-q)*W*.60,y+i*h/40,w,h/40+.8);ctx.restore();
    }
    ctx.save();ctx.globalAlpha=smooth((time-37.4)/2.0)*.81;ctx.drawImage(images.portrait,x,y,w,h);ctx.restore();
    bottom(t[14],show(time,37.9,41.2,.7));ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  }
  function draw(time){
    ctx.fillStyle='#11100f';ctx.fillRect(0,0,W,H);
    if(time<4.7){
      ctx.save();ctx.globalAlpha=show(time,0,4.8,.9);
      title('Arben & Elira',.47,Math.min(W*.087,H*.097));title('memori.',.57,Math.min(W*.039,H*.039),'#d5b78c');ctx.restore();
    }else if(time<34){
      tabletop(time);
      const fade=1-show(time,4.6,34,.47);ctx.fillStyle='rgba(17,16,15,'+fade+')';ctx.fillRect(0,0,W,H);
    }else if(time<41.2){
      reveal(reduced.matches?Math.max(37,time):time);
      ctx.fillStyle='rgba(17,16,15,'+smooth((time-40.4)/.8)+')';ctx.fillRect(0,0,W,H);
    }else{
      ctx.save();ctx.globalAlpha=smooth((time-41.2)/.6);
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
    $('showcase-disclosure').textContent=t[10];overlay.hidden=false;controls.hidden=true;playBtn.hidden=true;book.hidden=true;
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
