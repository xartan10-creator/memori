/* Memori — experimental physical album, enabled only through the sample URL.
   Shared canvas renderer, deterministic layout and color matching, no new backend. */
const MAGIC={cache:new Map(),textures:null,mosaic:null,previous:null,frame:null,epoch:-1};
const magicEase=(v)=>{v=clampA(v,0,1);return v*v*(3-2*v)};
const magicMix=(a,b,t)=>a+(b-a)*t;
const magicP=(t,a,b)=>reducedAlbum()?1:magicEase((t-a)/(b-a));
function magicSamples(){
  const p=(guest,id,n,extra={})=>({type:'photo',guest,guestId:id,data:n>0?'album/magic-sheet.jpg#tile='+(n-1):'album/wedding-'+(-n)+'.jpg',...extra});
  return [
    p('Daniel','daniel',-4),
    p('Lina','lina',-1),p('Lina','lina',1),p('Driton','driton',2),p('Driton','driton',9),
    p('Sara','sara',5),{type:'note',guest:'Sara',guestId:'sara',data:'Keep choosing each other, every single day.'},
    {type:'tape',guest:'Sara',guestId:'sara',data:'album/sample-voice.mp3',duration:7.74},
    p('Emma','emma',3),p('Emma','emma',7),p('Emma','emma',-2),
    {type:'note',guest:'Elena',guestId:'elena',data:'May you always find joy in the little things. Keep laughing, keep choosing each other, and never forget this beautiful night.'},
    p('Daniel','daniel',10),p('Mira','mira',4),p('Mira','mira',8),p('Ardit','ardit',12),
    p('Driton','driton',-3,{momentKey:'dance'}),p('Lina','lina',6,{momentKey:'dance'}),p('Elena','elena',11,{momentKey:'dance'})
  ];
}
const magicLex={
 en:{moment:'One moment, many eyes',end:'You lived this night once.',end2:'Now relive it through the eyes of everyone who loves you.',voice:'A voice to remember',mosaic:'Every memory, together.'},
 sq:{moment:'Një çast, shumë këndvështrime',end:'Këtë natë e jetuat një herë.',end2:'Tani rijetojeni përmes syve të të gjithëve që ju duan.',voice:'Një zë që mbetet',mosaic:'Të gjitha kujtimet, në një vend.'},
 mk:{moment:'Еден миг, многу погледи',end:'Оваа ноќ ја доживеавте еднаш.',end2:'Сега доживејте ја повторно низ очите на сите што ве сакаат.',voice:'Глас за паметење',mosaic:'Сите спомени, заедно.'},
 tr:{moment:'Bir an, birçok bakış',end:'Bu geceyi bir kez yaşadınız.',end2:'Şimdi sizi seven herkesin gözünden yeniden yaşayın.',voice:'Hatırlanacak bir ses',mosaic:'Her anı, bir arada.'}
};
const magicWords=()=>magicLex[$('lang').value]||magicLex.en;
function makeMagicScenes(memories){
  const out=[{kind:'opening',mode:'book',duration:6}],groups=new Map(),moments=new Map();
  // Only group known guest identities. Display-name matches alone are not identities.
  memories.forEach((m,i)=>{
    if(!['photo','note','tape'].includes(m.type))return;
    if(m.type==='photo'&&m.momentKey){if(!moments.has(m.momentKey))moments.set(m.momentKey,[]);moments.get(m.momentKey).push(m);return;}
    const key=m.guestId||m.guest_id||Symbol(i);
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m);
  });
  function photoPages(arr){
    while(arr.length){const items=arr.splice(0,2);out.push({kind:'page',mode:'photos',items,duration:items.length>1?7.8:6.4});}
  }
  for(const group of groups.values()){
    const photos=group.filter(m=>m.type==='photo'),notes=group.filter(m=>m.type==='note'),tapes=group.filter(m=>m.type==='tape');
    for(const tape of tapes){
      const items=[tape];if(photos.length)items.push(photos.shift());
      if(notes.length&&String(notes[0].data).length<=105&&Number(tape.duration||60)>=6)items.push(notes.shift());
      out.push({kind:'tape',mode:items.length>1?'living':'voice',items,duration:Math.max(5,Number(tape.duration)||60)+1.7});
    }
    photoPages(photos);
    for(const note of notes){
      const secs=Math.ceil(String(note.data).trim().split(/\s+/).length/2.4);
      out.push({kind:'page',mode:'letter',items:[note],duration:Math.max(7,secs+3)});
    }
  }
  for(const arr of moments.values()){
    // Explicitly linked moments only; no claim that unrelated timestamps depict the same thing.
    while(arr.length){const items=arr.splice(0,3);out.push({kind:'page',mode:items.length>1?'moment':'photos',items,duration:items.length>1?9:6.4});}
  }
  const photos=memories.filter(m=>m.type==='photo');
  if(photos.length)out.push({kind:'mosaic',mode:photos.length>=8?'mosaic':'keepsake',items:photos,duration:10});
  if(out.length===1)out.push({kind:'empty',duration:4});
  out.push({kind:'ending',duration:8});
  return out;
}
function magicCanvas(w,h){
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
}
function magicTexture(){
  if(MAGIC.textures)return MAGIC.textures;
  const make=(cloth)=>{
    const c=magicCanvas(160,160),g=c.getContext('2d'),im=g.createImageData(160,160);let seed=235217;
    for(let y=0;y<160;y++)for(let x=0;x<160;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const weave=cloth?(x%3===0?19:-7)+(y%3===0?13:-5):0,noise=((seed>>>24)-128)*.17;
      const i=(y*160+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=clampA(Math.round(128+weave+noise),0,255);im.data[i+3]=cloth?105:55;
    }
    g.putImageData(im,0,0);return c;
  };
  return MAGIC.textures={cloth:make(true),paper:make(false)};
}
function magicGrain(g,x,y,w,h,cloth=false,opacity=.40){
  g.save();g.globalCompositeOperation='soft-light';g.globalAlpha*=opacity;g.fillStyle=g.createPattern(magicTexture()[cloth?'cloth':'paper'],'repeat');g.fillRect(x,y,w,h);g.restore();
}
function magicBackground(g,w,h){
  const l=g.createRadialGradient(w*.43,h*.33,0,w*.50,h*.47,Math.hypot(w,h)*.66);
  l.addColorStop(0,'#39332c');l.addColorStop(.33,'#282421');l.addColorStop(.70,'#131416');l.addColorStop(1,'#08090b');
  g.fillStyle=l;g.fillRect(0,0,w,h);magicGrain(g,0,0,w,h,true,.12);
}
function magicGeometry(w,h){
  const wide=w>=h,u=Math.min(w,h);
  const bh=wide?Math.min(h*.84,w*.91/1.65):Math.min(h*.72,w*.90/0.69);
  const bw=wide?bh*1.65:Math.min(w*.91,bh*.72);
  return {x:(w-bw)/2,y:(h-bh)/2-(wide?0:h*.025),w:bw,h:bh,wide,u};
}
function magicShadow(g,x,y,w,h,alpha=0.65){
  g.save();g.shadowColor='rgba(0,0,0,'+alpha+')';g.shadowBlur=Math.min(w,h)*.055;g.shadowOffsetY=Math.min(w,h)*.038;fillA(g,x,y,w,h,Math.min(w,h)*.015,'#171716');g.restore();
}
function magicFabric(g,x,y,w,h,stamped=false){
  g.save();roundRectA(g,x,y,w,h,Math.min(w,h)*.013);g.clip();
  const grad=g.createLinearGradient(x,y,x+w,y+h);grad.addColorStop(0,'#4a4440');grad.addColorStop(.22,'#353230');grad.addColorStop(.75,'#242222');grad.addColorStop(1,'#1b1b1d');g.fillStyle=grad;g.fillRect(x,y,w,h);magicGrain(g,x,y,w,h,true,.95);
  const edge=g.createLinearGradient(x,y,x+w,y);edge.addColorStop(0,'#0008');edge.addColorStop(.045,'#ffffff16');edge.addColorStop(.08,'#0004');edge.addColorStop(.12,'#0000');edge.addColorStop(.98,'#0000');edge.addColorStop(1,'#0008');g.fillStyle=edge;g.fillRect(x,y,w,h);
  if(stamped){
    const mx=w*.079,my=h*.061;
    g.strokeStyle='#ab91694d';g.lineWidth=Math.max(.65,w*.0015);g.strokeRect(x+mx,y+my,w-2*mx,h-2*my);
    const ink='#d5b987';
    g.shadowColor='#000b';g.shadowBlur=1.2;g.shadowOffsetY=1.3;
    albumTitleA(g,A.name,x+w/2,y+h*.45,w*.78,w*.118,ink);
    g.shadowColor='transparent';
    albumLineA(g,x+w*.5,y+h*.57,w*.15,'#bda074');
    if(A.date)fitTextA(g,A.date,x+w/2,y+h*.633,w*.76,w*.032,w*.018,ink,'Manrope, system-ui');
    textA(g,'memori.',x+w*.5,y+h*.872,w*.052,'#aa9069','Georgia');
  }
  g.restore();
}
function magicPage(g,x,y,w,h,side){
  const grad=g.createLinearGradient(x,y,x+w,y);
  if(side==='left'){
    grad.addColorStop(0,'#d9cbb0');grad.addColorStop(.04,'#f3e9d6');grad.addColorStop(.75,'#f2e7d2');grad.addColorStop(.95,'#e6d5b9');grad.addColorStop(1,'#867655');
  }else{
    grad.addColorStop(0,'#998465');grad.addColorStop(.055,'#e3d4b9');grad.addColorStop(.18,'#f1e7d4');grad.addColorStop(.96,'#f2e8d3');grad.addColorStop(1,'#d5c5a7');
  }
  fillA(g,x,y,w,h,Math.min(w,h)*.006,grad);magicGrain(g,x,y,w,h,false,.88);
}
function magicOpenBook(g,b){
  const {x,y,w,h,wide}=b,th=Math.max(2,h*.014);
  magicShadow(g,x-th,y-th,w+2*th,h+3*th,.75);
  magicFabric(g,x-th,y-th,w+2*th,h+3*th,false);
  for(let i=7;i>=1;i--){
    const s=i/7*th;fillA(g,x,y+s,w,h,2,i%2?'#c7b694':'#e3d2b2');
    g.strokeStyle='#86734f35';g.lineWidth=.65;g.beginPath();g.moveTo(x+2,y+h+s);g.lineTo(x+w-2,y+h+s);g.stroke();
  }
  if(wide){
    magicPage(g,x,y,w/2,h,'left');magicPage(g,x+w/2,y,w/2,h,'right');
    const spine=g.createLinearGradient(x+w*.5-th*1.8,0,x+w*.5+th*1.8,0);
    spine.addColorStop(0,'#38292000');spine.addColorStop(.49,'#4d3b263e');spine.addColorStop(.51,'#291f1877');spine.addColorStop(1,'#38292000');
    g.fillStyle=spine;g.fillRect(x+w*.5-th*1.8,y,th*3.6,h);
  }else magicPage(g,x,y,w,h,'right');
  // Narrow woven bookmark, attached to the spine.
  const rx=x+(wide?w*.5:w*.043),rw=h*.021;
  g.fillStyle='#694147';g.beginPath();g.moveTo(rx,y+h);g.lineTo(rx+rw,y+h);g.lineTo(rx+rw*.95,y+h+th*2.9);g.lineTo(rx+rw*.50,y+h+th*2.3);g.lineTo(rx,y+h+th*2.9);g.closePath();g.fill();
}
function magicPanel(b,side='full'){
  const pad=b.h*.064,top=b.h*.062;
  if(b.wide&&side!=='full'){
    const half=b.w/2;return {x:b.x+(side==='right'?half:0)+pad,y:b.y+top,w:half-2*pad,h:b.h-2*top};
  }
  return {x:b.x+pad*.78,y:b.y+top,w:b.w-pad*1.56,h:b.h-2*top};
}
function magicPhoto(g,m,box,t,seed=0,caption=true){
  const {x,y,w,h}=box;if(w<12||h<12)return;
  const im=m.albumImage,pad=Math.min(w,h)*.037,cap=caption?Math.min(w,h)*.09:pad;
  const mw=im?.width||im?.naturalWidth||4,mh=im?.height||im?.naturalHeight||3;
  const k=Math.max(.02,Math.min((w-pad*2)/mw,(h-pad-cap)/mh)),iw=mw*k,ih=mh*k,pw=iw+pad*2,ph=ih+pad+cap;
  g.save();g.translate(x+w/2,y+h/2);
  const arrive=magicP(t,.03,.65);g.translate(0,(1-arrive)*Math.min(w,h)*.055);
  g.rotate(reducedAlbum()?0:(seed%2?.013:-.017));
  g.shadowColor='#48331650';g.shadowBlur=Math.min(w,h)*.042;g.shadowOffsetY=Math.min(w,h)*.016;
  fillA(g,-pw/2,-ph/2,pw,ph,.7,'#fffaf0');g.shadowColor='transparent';
  const px=-pw/2+pad,py=-ph/2+pad;
  g.fillStyle='#d9cbb5';g.fillRect(px,py,iw,ih);
  if(im){
    const develop=magicP(t,.25,2.15);
    g.save();g.globalAlpha*=develop;g.drawImage(im,px,py,iw,ih);g.restore();
    const wash=(1-develop)*.14;if(wash>0){g.fillStyle='rgba(255,250,233,'+wash+')';g.fillRect(px,py,iw,ih);}
  }
  if(caption)fitTextA(g,m.guest,0,ph/2-cap*.49,pw-pad*2,Math.min(cap*.69,pw*.075),8,'#584f40','Caveat, cursive');
  // Archival photo corners fixed to the paper page.
  const a=Math.min(pw,ph)*.052;
  g.fillStyle='#b58b5135';
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const xx=sx*pw/2,yy=sy*ph/2;g.beginPath();g.moveTo(xx,yy);g.lineTo(xx-sx*a,yy);g.lineTo(xx,yy-sy*a);g.closePath();g.fill();
  }
  g.restore();
}
function magicEnvelope(g,x,y,w,h,open){
  const a=g.createLinearGradient(x,y,x+w,y+h);a.addColorStop(0,'#f7ebd0');a.addColorStop(1,'#cfb994');
  g.save();g.shadowColor='#44301940';g.shadowBlur=w*.045;g.shadowOffsetY=w*.018;fillA(g,x,y,w,h,1.5,a);g.shadowColor='transparent';
  g.strokeStyle='#9e825339';g.lineWidth=Math.max(1,w*.0018);
  g.beginPath();g.moveTo(x,y+h);g.lineTo(x+w*.5,y+h*.41);g.lineTo(x+w,y+h);g.stroke();
  g.beginPath();g.moveTo(x,y);g.lineTo(x+w*.5,y+h*.58*(1-2*open));g.lineTo(x+w,y);g.closePath();g.fillStyle=open>.5?'#ead8b4':'#e3cdaa';g.fill();g.stroke();
  if(open<.6){g.globalAlpha*=1-magicEase(open/.6);const r=w*.054,cy=y+h*.48;const wax=g.createRadialGradient(x+w*.48,cy-r*.25,1,x+w*.5,cy,r);wax.addColorStop(0,'#95504b');wax.addColorStop(1,'#5e282c');g.fillStyle=wax;g.beginPath();g.arc(x+w*.5,cy,r,0,7);g.fill();g.strokeStyle='#c88b7140';g.beginPath();g.arc(x+w*.5,cy,r*.77,0,7);g.stroke();textA(g,'m.',x+w*.5,cy,r*.91,'#d6a283');}
  g.restore();
}
function magicLetter(g,m,box,t){
  const {x,y,w,h}=box,envW=Math.min(w*.84,h*1.04),envH=envW*.48,ex=x+(w-envW)/2,ey=y+(h-envH)/2+h*.08;
  const flap=magicP(t,.15,.90),reveal=magicP(t,.65,1.85);
  if(reveal<1){g.save();g.globalAlpha*=1-magicP(t,1.2,2.05);magicEnvelope(g,ex,ey,envW,envH,flap);g.restore();}
  if(reveal>0){g.save();g.globalAlpha*=magicP(t,.65,1.05);g.translate(0,(1-reveal)*h*.18);g.beginPath();g.rect(x,y-h*.09,w,h*(.25+.84*reveal));g.clip();drawNoteA(g,m,x,y,w,h,2);g.restore();}
}
function magicCassette(g,m,box,t,duration){
  drawTapeA(g,m,box.x,box.y,box.w,box.h*.84,Math.max(0,t-.75));
  const p=clampA((t-.75)/Math.max(1,duration-1.7),0,1),bw=box.w*.60,bx=box.x+(box.w-bw)/2,by=box.y+box.h*.9;
  g.fillStyle='#79654825';g.fillRect(bx,by,bw,Math.max(1.5,box.h*.012));g.fillStyle='#94774e';g.fillRect(bx,by,bw*p,Math.max(1.5,box.h*.012));
}
function magicSplit(box,ratio,gap,vertical){
  if(vertical){const a=(box.h-gap)*ratio;return [{...box,h:a},{...box,y:box.y+a+gap,h:box.h-a-gap}];}
  const a=(box.w-gap)*ratio;return [{...box,w:a},{...box,x:box.x+a+gap,w:box.w-a-gap}];
}
function magicContents(g,scene,b,t){
  const items=scene.items||[],f=magicPanel(b),left=magicPanel(b,'left'),right=magicPanel(b,'right'),gap=b.h*.03;
  const photos=items.filter(m=>m.type==='photo'),notes=items.filter(m=>m.type==='note'),tape=items.find(m=>m.type==='tape');
  if(tape){
    if(b.wide&&photos.length){
      magicPhoto(g,photos[0],left,t,.5);
      if(notes.length){const [a,z]=magicSplit(right,.57,gap,true);magicCassette(g,tape,a,t,scene.duration);magicLetter(g,notes[0],z,Math.max(0,t-1.2));}
      else magicCassette(g,tape,right,t,scene.duration);
    }else if(b.wide&&notes.length){magicLetter(g,notes[0],left,t);magicCassette(g,tape,right,t,scene.duration);}
    else if(!b.wide&&(photos.length||notes.length)){
      const [a,z]=magicSplit(f,notes.length&&photos.length?.66:.61,gap,true);
      if(photos.length&&notes.length){
        // Keep the voice on the same page; reveal a legible letter after the photo develops.
        const p=magicP(t,3.7,4.6);g.save();g.globalAlpha*=1-p;if(p<1)magicPhoto(g,photos[0],a,t,0);g.restore();
        g.save();g.globalAlpha*=p;if(p>0)magicLetter(g,notes[0],a,Math.max(0,t-3.4));g.restore();
      }else if(photos.length)magicPhoto(g,photos[0],a,t,0);else magicLetter(g,notes[0],a,t);
      magicCassette(g,tape,z,t,scene.duration);
    }else{const c=b.wide?{x:f.x+f.w*.21,y:f.y+f.h*.10,w:f.w*.58,h:f.h*.80}:f;magicCassette(g,tape,c,t,scene.duration);}
    return;
  }
  if(notes.length){const box=b.wide?{x:f.x+f.w*.13,y:f.y+f.h*.02,w:f.w*.74,h:f.h*.96}:f;magicLetter(g,notes[0],box,t);return;}
  if(!photos.length)return;
  if(scene.mode==='moment'){fitTextA(g,magicWords().moment,b.x+b.w/2,b.y+b.h*.046,b.w*.83,b.h*.030,b.h*.015,'#8c7654','Georgia');}
  if(photos.length===1){
    const c=b.wide?{x:f.x+f.w*.12,y:f.y+f.h*.035,w:f.w*.76,h:f.h*.93}:f;magicPhoto(g,photos[0],c,t,0);return;
  }
  if(photos.length===2){
    if(b.wide){magicPhoto(g,photos[0],left,t,0);magicPhoto(g,photos[1],right,t-.42,1);}
    else{const [a,z]=magicSplit(f,.50,gap,true);magicPhoto(g,photos[0],a,t,0);magicPhoto(g,photos[1],z,t-.42,1);}
    return;
  }
  if(b.wide){const [a,z]=magicSplit(left,.5,gap,true);magicPhoto(g,photos[0],a,t,0);magicPhoto(g,photos[1],z,t-.35,1);magicPhoto(g,photos[2],right,t-.7,0);}
  else{const [a,z]=magicSplit(f,.51,gap,true),[c,d]=magicSplit(z,.50,gap,false);magicPhoto(g,photos[0],a,t,0);magicPhoto(g,photos[1],c,t-.35,1);magicPhoto(g,photos[2],d,t-.7,0);}
}
function magicSpread(g,scene,w,h,t){
  magicBackground(g,w,h);const b=magicGeometry(w,h);magicOpenBook(g,b);if(scene){g.save();g.beginPath();g.rect(b.x,b.y,b.w,b.h);g.clip();magicContents(g,scene,b,t);g.restore();}return b;
}
// Draw the moving leaf as vertically warped strips. Only the page rotates; the book and table stay stationary.
function magicWarp(g,tex,x,y,w,h,turn,side){
  const p=clampA(turn,0,1),angle=p*Math.PI/2,visible=Math.cos(angle),steps=72,sw=tex.width/steps;
  if(visible<.003)return;
  const warp=v=>v*visible+Math.sin(v*Math.PI)*Math.sin(angle)*.032;
  const rise=v=>Math.sin(angle)*Math.sin(v*Math.PI)*h*.048;
  g.save();g.beginPath();
  for(let i=0;i<=steps;i++){const q=i/steps,xx=x+side*w*warp(q),yy=y-rise(q);if(i===0)g.moveTo(xx,yy);else g.lineTo(xx,yy);}
  for(let i=steps;i>=0;i--){const q=i/steps;g.lineTo(x+side*w*warp(q),y+h+rise(q));}g.closePath();g.clip();
  for(let i=0;i<steps;i++){
    const q=i/steps,qn=(i+1)/steps,d1=warp(q),d2=warp(qn),dx=side===1?x+w*d1:x-w*d2,dw=w*(d2-d1)+.8;
    if(dw<=0)continue;const curve=rise((q+qn)/2),sx=side===1?i*sw:(steps-1-i)*sw;
    g.drawImage(tex,sx,0,Math.min(sw+.12,tex.width-sx),tex.height,dx,y-curve,dw,h+curve*2);
  }
  const edge=x+side*w*visible,shade=g.createLinearGradient(x,0,edge,0);
  shade.addColorStop(0,'rgba(36,25,14,'+(.20*Math.sin(angle))+')');shade.addColorStop(.62,'rgba(255,244,211,'+(.15*Math.sin(angle))+')');shade.addColorStop(1,'rgba(38,28,18,'+(.29*Math.sin(angle))+')');
  g.fillStyle=shade;g.fillRect(Math.min(edge,x)-w*.10,y-h*.10,Math.abs(edge-x)+w*.20,h*1.2);g.restore();
}
function magicSnapshot(scene,w,h,at=scene?scene.duration:3){
  const key=scene?A.scenes.indexOf(scene):-1;
  const id=[A.epoch,w,h,key,at].join(':');
  if(MAGIC.cache.has(id))return MAGIC.cache.get(id);
  if(MAGIC.cache.size>3)MAGIC.cache.clear();
  const c=magicCanvas(w,h);magicSpread(c.getContext('2d'),scene,w,h,at);MAGIC.cache.set(id,c);return c;
}
function magicLeafTexture(scene,b,w,h,right,at=scene?scene.duration:3){
  const snap=magicSnapshot(scene,w,h,at),pw=b.wide?b.w/2:b.w,c=magicCanvas(pw,b.h);
  c.getContext('2d').drawImage(snap,b.x+(right&&b.wide?pw:0),b.y,pw,b.h,0,0,c.width,c.height);return c;
}
function magicTurn(g,w,h,prev,scene,t){
  const b=magicGeometry(w,h),p=magicP(t,0,1.45),mid=p<.5;
  if(p>=1||reducedAlbum())return;
  // Cached previous/next paper contents, projected around the stationary binding.
  const k=[A.epoch,w,h,A.index].join(':');
  if(MAGIC.previous?.key!==k){
    MAGIC.previous={key:k,front:magicLeafTexture(prev,b,w,h,true),back:magicLeafTexture(scene,b,w,h,false,.95)};
  }
  const tex=mid?MAGIC.previous.front:MAGIC.previous.back,hinge=b.wide?b.x+b.w/2:b.x,leafW=b.wide?b.w/2:b.w;
  const turn=mid?p*2:(1-p)*2;
  if(b.wide&&mid){
    const old=magicSnapshot(prev,w,h);g.drawImage(old,b.x,b.y,b.w/2,b.h,b.x,b.y,b.w/2,b.h);
  }
  g.save();const shadow=g.createLinearGradient(hinge,0,hinge+leafW*.22,0);shadow.addColorStop(0,'#0005');shadow.addColorStop(1,'#0000');g.fillStyle=shadow;g.globalAlpha=Math.sin(p*Math.PI);g.fillRect(hinge,b.y,leafW*.23,b.h);g.restore();
  if(b.wide)magicWarp(g,tex,hinge,b.y,leafW,b.h,turn,mid?1:-1);
  else if(mid)magicWarp(g,tex,hinge,b.y,leafW,b.h,turn,1);
  else {g.save();g.globalAlpha=(1-p)*.36;magicWarp(g,tex,hinge,b.y,leafW,b.h,turn,1);g.restore();}
}
function magicCoverTexture(w,h){
  const key=['cover',A.name,A.date,w,h].join(':');
  if(MAGIC.cache.has(key))return MAGIC.cache.get(key);
  const c=magicCanvas(w,h);magicFabric(c.getContext('2d'),0,0,c.width,c.height,true);if(MAGIC.cache.size>3)MAGIC.cache.clear();MAGIC.cache.set(key,c);return c;
}
function magicCover(g,w,h,t,closing=false){
  magicBackground(g,w,h);const b=magicGeometry(w,h),cw=b.wide?b.w/2:b.w,ch=b.h,center=(w-cw)/2;
  const open=closing?1-magicP(t,.15,2.4):A.started?magicP(t,2.8,5.8):0;
  if(open>.005){
    const snap=magicSnapshot(null,w,h);g.save();g.globalAlpha=magicEase(open*2);g.drawImage(snap,0,0);g.restore();
    // The mosaic is now a treasured print inside the physical book as it closes.
    if(closing&&MAGIC.mosaic?.canvas){
      const f=magicPanel(b),m={albumImage:MAGIC.mosaic.canvas,guest:'memori.'};
      magicPhoto(g,m,b.wide?{x:f.x+f.w*.19,y:f.y,w:f.w*.62,h:f.h}:f,4,0,false);
    }
  }
  const cx=magicMix(center,b.wide?b.x+b.w/2:b.x,open),cy=b.y,tex=magicCoverTexture(Math.round(cw),Math.round(ch));
  g.save();
  if(!closing&&open===0){
    const entryScale=b.wide?.72:.94,k=magicMix(entryScale,1,A.started?magicP(t,0,2):0),shift=b.wide?h*.081*(1-magicP(A.started?t:0,0,2)):0;
    g.translate(w/2,h/2-shift);g.scale(k,k);g.translate(-w/2,-h/2);
  }
  if(open<.005){magicShadow(g,cx,cy,cw,ch,.85);g.fillStyle='#cdbb97';g.fillRect(cx+cw*.013,cy+ch*.012,cw*.98,ch);g.drawImage(tex,cx,cy,cw,ch);}
  else{
    const p=open<.5?open*2:(1-open)*2;
    if(open<.5)magicWarp(g,tex,cx,cy,cw,ch,p,1);
    else if(b.wide){const key=[A.epoch,w,h].join(':');if(MAGIC.coverBack?.key!==key)MAGIC.coverBack={key,texture:magicLeafTexture(null,b,w,h,false)};magicWarp(g,MAGIC.coverBack.texture,b.x+b.w/2,cy,cw,ch,p,-1);}
    if(open>.84&&open<1){g.save();g.globalAlpha=(1-open)*.18;g.fillStyle='#171412';g.fillRect(b.x,b.y,b.w,b.h);g.restore();}
  }
  g.restore();
}
function magicCoverCrop(g,im,x,y,w,h){
  const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight,k=Math.max(w/iw,h/ih);
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.drawImage(im,x+(w-iw*k)/2,y+(h-ih*k)/2,iw*k,ih*k);g.restore();
}
function magicBuildMosaic(items,target){
  const im=target,photos=items.filter(m=>m.albumImage),signature=A.epoch+':'+photos.length;
  if(MAGIC.mosaic?.signature===signature)return MAGIC.mosaic;
  if(!im||photos.length<8)return null;
  const ratio=(im.naturalWidth||im.width)/(im.naturalHeight||im.height),cols=ratio<1?36:48,rows=Math.round(cols/ratio),cell=28;
  const small=magicCanvas(cols,rows),sg=small.getContext('2d',{willReadFrequently:true});sg.drawImage(im,0,0,cols,rows);
  const rgb=sg.getImageData(0,0,cols,rows).data;
  const thumb=magicCanvas(8,8),tg=thumb.getContext('2d',{willReadFrequently:true});
  const tiles=photos.map(m=>{
    tg.clearRect(0,0,8,8);magicCoverCrop(tg,m.albumImage,0,0,8,8);const d=tg.getImageData(0,0,8,8).data;const avg=[0,0,0];for(let i=0;i<d.length;i+=4){avg[0]+=d[i]/64;avg[1]+=d[i+1]/64;avg[2]+=d[i+2]/64;}return {im:m.albumImage,avg,used:0};
  });
  const c=magicCanvas(cols*cell,rows*cell),g=c.getContext('2d'),chosen=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const j=y*cols+x,i=j*4,r=rgb[i],green=rgb[i+1],b=rgb[i+2];let best=0,score=Infinity;
    for(let k=0;k<tiles.length;k++){
      const t=tiles[k],d=(r-t.avg[0])**2+(green-t.avg[1])**2+(b-t.avg[2])**2+((x>0&&chosen[j-1]===k)||(y>0&&chosen[j-cols]===k)?3800:0)+t.used*18;
      if(d<score){score=d;best=k;}
    }
    const tile=tiles[best];tile.used++;chosen.push(best);
    magicCoverCrop(g,tile.im,x*cell,y*cell,cell,cell);
    // A local color tint brings the target into focus without replacing the tile.
    g.fillStyle='rgba('+r+','+green+','+b+',0.48)';g.fillRect(x*cell,y*cell,cell,cell);
    g.strokeStyle='#1a171517';g.lineWidth=.45;g.strokeRect(x*cell,y*cell,cell,cell);
  }
  MAGIC.mosaic={signature,canvas:c,cols,rows,unique:tiles.filter(t=>t.used>0).length};return MAGIC.mosaic;
}
function magicMosaic(g,scene,w,h,t){
  magicBackground(g,w,h);
  const target=A.cover||scene.items.find(m=>m.albumImage)?.albumImage,mos=magicBuildMosaic(scene.items,target),u=Math.min(w,h);
  if(!mos){
    const photos=scene.items.filter(m=>m.albumImage).slice(0,4),b=magicGeometry(w,h);magicOpenBook(g,b);magicContents(g,{items:photos.slice(0,3),mode:'photos'},b,t);return;
  }
  const im=mos.canvas,ratio=im.width/im.height,fw=Math.min(w*.83,h*.81*ratio),fh=fw/ratio;
  // Begin close enough to inspect individual photographs, then slowly pull away to reveal the portrait.
  const pull=magicP(t,1.5,6.8),zoom=magicMix(2.85,1,pull),dw=fw*zoom,dh=fh*zoom,cx=w/2,cy=h*.475;
  const border=u*.012*zoom,assembly=magicP(t,0,2.1);
  g.save();
  if(assembly<1){
    // Assemble the matched tile regions with staggered physical movement before the pull-back.
    const nx=6,ny=8,sw=im.width/nx,sh=im.height/ny,tw=dw/nx,th=dh/ny;
    for(let yi=0;yi<ny;yi++)for(let xi=0;xi<nx;xi++){
      const lag=((xi*11+yi*17)%9)*.075,p=magicP(t,lag,1.4+lag),aid=(xi+yi*nx);
      const dx=cx-dw/2+xi*tw+(1-p)*Math.sin(aid*2.4)*u*.16,dy=cy-dh/2+yi*th+(1-p)*Math.cos(aid*1.7)*u*.15;
      g.save();g.globalAlpha=p;g.drawImage(im,xi*sw,yi*sh,sw,sh,dx,dy,tw*(.82+.18*p),th*(.82+.18*p));g.restore();
    }
  }else{
    g.shadowColor='#0009';g.shadowBlur=u*.055;g.shadowOffsetY=u*.025;g.fillStyle='#eadcc4';g.fillRect(cx-dw/2-border,cy-dh/2-border,dw+border*2,dh+border*2);g.shadowColor='transparent';
    g.drawImage(im,cx-dw/2,cy-dh/2,dw,dh);
    // Blend just enough fine portrait detail on the final pull-back for recognizable faces.
    g.save();g.globalAlpha=.34*magicP(t,4.2,7.0);g.drawImage(target,cx-dw/2,cy-dh/2,dw,dh);g.restore();
  }
  g.restore();
  const caption=magicP(t,6.5,7.6);if(caption>0){g.save();g.globalAlpha=caption;fitTextA(g,magicWords().mosaic,w/2,h*.925,w*.90,u*.046,u*.022,'#dfc89f','Georgia');g.restore();}
}
function drawMagicAlbum(){
  const c=$('albumCanvas'),g=c.getContext('2d');if(!g||!A.scenes.length)return;
  if(MAGIC.epoch!==A.epoch){MAGIC.epoch=A.epoch;MAGIC.cache.clear();MAGIC.previous=null;MAGIC.mosaic=null;MAGIC.coverBack=null;}
  const w=c.width,h=c.height,scene=A.scenes[A.index],prev=A.scenes[A.index-1],t=A.elapsed;
  g.save();g.globalAlpha=1;
  if(scene.kind==='opening'){magicCover(g,w,h,A.started?t:0);if(A.started&&t<.6&&!reducedAlbum()){g.globalAlpha=1-magicP(t,0,.6);g.fillStyle='#0b0c0d';g.fillRect(0,0,w,h);}}
  else if(scene.kind==='mosaic'){magicMosaic(g,scene,w,h,t);}
  else if(scene.kind==='ending'){
    magicCover(g,w,h,t,true);
    const veil=magicP(t,2.5,3.5);if(veil>0){g.save();g.globalAlpha=veil;magicBackground(g,w,h);const u=Math.min(w,h);
      albumTitleA(g,magicWords().end,w/2,h*.37,w*.86,u*.064);
      albumTitleA(g,magicWords().end2,w/2,h*.51,w*.83,u*.053);
      albumLineA(g,w/2,h*.65,u*.10);textA(g,'memori.',w/2,h*.735,u*.064,'#eddfc5');g.restore();}
    if(t>scene.duration-1.1&&!reducedAlbum()){g.globalAlpha=magicP(t,scene.duration-1.1,scene.duration);g.fillStyle='#0c0d0e';g.fillRect(0,0,w,h);}
  }else if(scene.kind==='empty'){magicBackground(g,w,h);albumTitleA(g,albumWords()[36],w/2,h*.5,w*.8,Math.min(w,h)*.06);}
  else{
    magicSpread(g,scene,w,h,Math.max(0,t-(prev&&['page','tape'].includes(prev.kind)?.50:0)));
    if(prev&&['page','tape'].includes(prev.kind)&&t<1.45)magicTurn(g,w,h,prev,scene,t);
  }
  g.restore();
}
function magicMusicPulse(){
  if(!A.playing||!A.ctx)return;
  // Original, soft piano-inspired arpeggios; no copyrighted recordings.
  const progression=[[48,55,60,64,67,72,67,64],[45,52,57,60,64,69,64,60],[41,48,53,57,60,65,60,57],[43,50,55,59,62,67,62,59]];
  const notes=progression[A.musicTime++%progression.length],now=A.ctx.currentTime+.02;
  notes.forEach((m,i)=>{
    const when=now+i*.4,f=440*2**((m-69)/12),amp=i===0?.30:.20;
    [1,2,3].forEach((harm,j)=>{const o=A.ctx.createOscillator(),env=A.ctx.createGain();o.type='sine';o.frequency.value=f*harm;env.gain.setValueAtTime(.0001,when);env.gain.exponentialRampToValueAtTime(amp*[1,.19,.06][j],when+.018);env.gain.exponentialRampToValueAtTime(.0001,when+2.5-j*.52);o.connect(env);env.connect(A.music);o.start(when);o.stop(when+2.55);});
  });
}
async function magicStartVoice(scene,offset){
  stopAlbumVoice();if(scene.kind!=='tape'||!A.ctx)return;
  const m=scene.items[0],token=A.voiceToken;musicLevel(true);
  try{
    let buf=m.albumAudio;if(!buf){const res=await fetch(m.data);if(!res.ok)throw Error('Audio');buf=await A.ctx.decodeAudioData(await res.arrayBuffer());m.albumAudio=buf;}
    if(token!==A.voiceToken||!A.playing)return;
    scene.duration=Math.max(5,buf.duration+1.7);
    const src=A.ctx.createBufferSource();src.buffer=buf;src.connect(A.voice);A.voiceSource=src;
    const elapsed=A.elapsed,off=Math.max(0,elapsed-.75);
    if(off<buf.duration)src.start(A.ctx.currentTime+Math.max(0,.75-elapsed),off);
  }catch(e){if(token===A.voiceToken){albumNotice(albumWords()[35]);musicLevel(false);scene.duration=Math.min(scene.duration,6);}}
}
function activateMagicAlbum(){
  const originalLoad=loadAlbumImage;
  loadAlbumImage=function(src){
    const match=typeof src==='string'&&src.match(/^(album\/magic-sheet\.jpg)#tile=(\d+)$/);
    if(!match)return originalLoad(src);
    if(A.assets.has(src))return A.assets.get(src);
    const p=originalLoad(match[1]).then(sheet=>{
      if(!sheet)return null;const i=Number(match[2]),tw=sheet.naturalWidth/4,th=sheet.naturalHeight/3,c=magicCanvas(tw,th);
      c.getContext('2d').drawImage(sheet,(i%4)*tw,Math.floor(i/4)*th,tw,th,0,0,c.width,c.height);return c;
    });A.assets.set(src,p);return p;
  };
  sampleMemories=magicSamples;makeAlbumScenes=makeMagicScenes;drawAlbum=drawMagicAlbum;musicPulse=magicMusicPulse;startAlbumVoice=magicStartVoice;
  // A paused page skip must show the new page, not a half-completed animation.
  albumStep=function(d){if(!A.started||A.export)return;goAlbum(A.index+d);if(!A.playing){A.elapsed=Math.min(A.scenes[A.index].duration-.1,3.1);drawAlbum();updateAlbumControls();}revealControls();};
  document.body.classList.add('magic-album');
}
