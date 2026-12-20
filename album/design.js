/* Memori cinematic album — shared canvas layout for screen and video.
 * All data is provided by the caller. This module makes no network/database changes. */
function sampleMemories(){
  const root='album/';
  return [
    {type:'photo',guest:'Lina',data:root+'wedding-1.jpg'},
    {type:'photo',guest:'Driton',data:root+'wedding-2.jpg'},
    {type:'note',guest:'Sara',data:'May you always find joy in the little things. Keep laughing, keep choosing each other, and never forget this beautiful night.'},
    {type:'photo',guest:'Emma',data:root+'wedding-3.jpg'},
    {type:'tape',guest:'Demo voice',data:root+'sample-voice.mp3',duration:7.74},
    {type:'photo',guest:'Daniel',data:root+'wedding-4.jpg'},
    {type:'note',guest:'Elena',data:'To a lifetime of coming home to each other. With all our love.'}
  ];
}
function makeAlbumScenes(memories){
  const out=[{kind:'opening',duration:5}],photos=[];
  function flush(){
    while(photos.length){
      const items=photos.splice(0,2);
      out.push({kind:'page',items,duration:items.length===2?8:6});
    }
  }
  for(const m of memories){
    if(m.type==='photo'){
      photos.push(m);
      if(photos.length===2)flush();
    } else if(m.type==='note'){
      flush();
      const words=String(m.data||'').trim().split(/\s+/).length;
      out.push({kind:'page',items:[m],duration:Math.max(7,Math.ceil(words/2.5)+3)});
    } else if(m.type==='tape'){
      flush();
      out.push({kind:'tape',items:[m],duration:Math.max(3,Number(m.duration)||60)+1});
    }
  }
  flush();
  if(out.length===1)out.push({kind:'empty',duration:4});
  out.push({kind:'ending',duration:6});
  return out;
}
function albumGradientA(g,w,h){
  const bg=g.createRadialGradient(w*.48,h*.38,0,w*.48,h*.38,Math.hypot(w,h)*.64);
  bg.addColorStop(0,'#2d2b29');bg.addColorStop(.55,'#171719');bg.addColorStop(1,'#0d0e10');
  g.fillStyle=bg;g.fillRect(0,0,w,h);
}
function albumLineA(g,x,y,w,color='#a78b64'){
  g.fillStyle=color;g.fillRect(x-w/2,y,w,Math.max(1,w/200));
}
function albumTitleA(g,str,x,y,w,z,color='#f4eddf',font='Georgia'){
  let lines;
  for(;z>5;z-=.5){
    g.font=z+'px '+font;
    lines=wrapA(g,str,w);
    if(lines.length<=2)break;
  }
  lines.forEach((s,i)=>textA(g,s,x,y+(i-(lines.length-1)/2)*z*1.15,z,color,font));
}
function albumPhotoSizeA(m,w,h){
  const im=m.albumImage,mw=im?.naturalWidth||im?.width||4,mh=im?.naturalHeight||im?.height||3;
  const pad=Math.min(w,h)*.035,caption=Math.max(20,Math.min(w,h)*.083);
  const k=Math.min((w-2*pad)/mw,(h-pad-caption)/mh);
  return {pw:mw*k+2*pad,ph:mh*k+pad+caption,pad,caption,iw:mw*k,ih:mh*k};
}
function drawPhotoA(g,m,x,y,w,h,seed){
  const s=albumPhotoSizeA(m,w,h);
  g.save();g.translate(x+w/2,y+h/2);
  g.rotate(reducedAlbum()?0:(seed%2?.012:-.012));
  const lx=-s.pw/2,ly=-s.ph/2;
  g.shadowColor='#08070665';g.shadowBlur=Math.min(w,h)*.055;g.shadowOffsetY=Math.min(w,h)*.022;
  fillA(g,lx,ly,s.pw,s.ph,1.5,'#fffaf0');
  g.shadowColor='transparent';
  if(m.albumImage)g.drawImage(m.albumImage,lx+s.pad,ly+s.pad,s.iw,s.ih);
  else textA(g,'—',0,-s.caption/2,Math.min(w,h)*.07,'#9b866b');
  fitTextA(g,m.guest,0,ly+s.ph-s.caption*.48,s.pw-2*s.pad,Math.min(s.caption*.62,s.pw*.075),8,'#595044','Caveat, cursive');
  g.restore();
}
function drawNoteA(g,m,x,y,w,h,seed){
  const pw=Math.min(w*.94,h*1.32),pad=pw*.104,limit=pw-2*pad;
  let z=Math.min(pw*.072,h*.095),lines;
  const font='Caveat, "Segoe Print", cursive';
  for(;z>6;z-=.5){
    g.font=z+'px '+font;lines=wrapA(g,m.data,limit);
    if(lines.length*z*1.36+pad*2+z*2.1<=h*.94)break;
  }
  const ph=Math.min(h*.96,Math.max(pw*.49,lines.length*z*1.36+pad*2+z*2.1));
  g.save();g.translate(x+w/2,y+h/2);g.rotate(reducedAlbum()?0:-.012);
  const lx=-pw/2,ly=-ph/2;
  paperA(g,lx,ly,pw,ph,seed);
  const grad=g.createLinearGradient(lx,ly,lx+pw,ly+ph);grad.addColorStop(0,'#ffffff1a');grad.addColorStop(1,'#946b3222');g.fillStyle=grad;g.fillRect(lx+3,ly+3,pw-6,ph-6);
  const lineH=z*1.36;
  const contentH=lines.length*lineH+z*1.7,firstY=ly+(ph-contentH)/2+z*.6;
  for(let i=0;i<lines.length;i++){
    const ty=firstY+i*lineH;
    g.strokeStyle='#927b5528';g.lineWidth=Math.max(.7,z*.018);g.beginPath();g.moveTo(lx+pad,ty+z*.66);g.lineTo(lx+pw-pad,ty+z*.66);g.stroke();
    textA(g,lines[i],lx+pad,ty,z,'#213e61',font,'left');
  }
  fitTextA(g,m.guest,0,firstY+lines.length*lineH+z*.58,limit,z*1.05,8,'#26436a','Marck Script, Caveat, cursive');
  g.restore();
}
function drawTapeA(g,m,x,y,w,h,t){
  g.save();const k=Math.min(w/320,h/190);g.translate(x+(w-320*k)/2,y+(h-190*k)/2);g.scale(k,k);
  g.shadowColor='#0009';g.shadowBlur=16;g.shadowOffsetY=8;
  const shell=g.createLinearGradient(0,0,0,190);shell.addColorStop(0,'#5a5b5b');shell.addColorStop(.12,'#252729');shell.addColorStop(.94,'#37393b');shell.addColorStop(1,'#1d1f21');
  fillA(g,0,0,320,190,11,shell);g.shadowColor='transparent';
  g.strokeStyle='#85817a';g.lineWidth=1;roundRectA(g,2,2,316,186,10);g.stroke();
  g.save();roundRectA(g,4,4,312,182,8);g.clip();
  for(let i=7;i<190;i+=3){g.fillStyle='#ffffff08';g.fillRect(6,i,308,.75)}g.restore();
  const label=g.createLinearGradient(0,14,0,149);label.addColorStop(0,'#fbf6e9');label.addColorStop(1,'#d7c6a9');
  fillA(g,14,14,292,135,5,label);
  textA(g,albumWords()[8],25,28,7.5,'#74664f','Manrope, system-ui','left');
  textA(g,'A',291,28,10,'#74664f','Manrope, system-ui','right');
  g.font='25px Marck Script, Caveat, cursive';let zs=25;while(zs>8&&g.measureText(m.guest).width>262){zs-=.5;g.font=zs+'px Marck Script, Caveat, cursive'}textA(g,m.guest,25,48,zs,'#203c62','Marck Script, Caveat, cursive','left');
  g.fillStyle='#b89a67';g.fillRect(14,66,292,3);g.fillStyle='#faf3e4';g.fillRect(14,69,292,2);
  fillA(g,26,77,268,53,26,'#151617');g.strokeStyle='#c0a77b';g.lineWidth=1.1;roundRectA(g,26,77,268,53,26);g.stroke();
  for(const [cx,rate] of [[72,2.3],[248,1.65]]){
    fillA(g,cx-21,82,42,42,21,'#584739');g.strokeStyle='#aaa18d';g.lineWidth=.9;roundRectA(g,cx-21,82,42,42,21);g.stroke();
    g.save();g.translate(cx,103);g.rotate(reducedAlbum()?0:t*rate);
    fillA(g,-15,-15,30,30,15,'#c8c4b7');fillA(g,-7,-7,14,14,7,'#222425');
    for(let i=0;i<6;i++){g.rotate(Math.PI/3);g.fillStyle='#252729';g.fillRect(-2.8,-15,5.6,8.3)}
    fillA(g,-2,-2,4,4,2,'#9b9689');g.restore();
  }
  fillA(g,108,84,104,37,3,'#41372d');fillA(g,111,87,98,31,2,'#191b1c');
  g.fillStyle='#a4855c';g.fillRect(116,90,88,2);g.fillRect(116,111,88,2);
  for(let i=0;i<10;i++){g.fillStyle='#b5a78b';g.fillRect(119+i*9,105,0.8,i%4===0?5:3)}
  fitTextA(g,A.name,160,139,260,12,8,'#5f4b33');
  g.beginPath();g.moveTo(75,157);g.lineTo(245,157);g.lineTo(262,186);g.lineTo(58,186);g.closePath();g.fillStyle='#3f4142';g.fill();g.strokeStyle='#747474';g.stroke();
  fillA(g,129,166,62,14,2,'#171819');g.fillStyle='#94794f';g.fillRect(139,169,42,4);
  for(const [cx,cy] of [[8,9],[312,9],[8,181],[312,181],[160,157]]){
    fillA(g,cx-3,cy-3,6,6,3,'#aaa7a1');g.strokeStyle='#393a3a';g.beginPath();g.moveTo(cx-2,cy-2);g.lineTo(cx+2,cy+2);g.moveTo(cx-2,cy+2);g.lineTo(cx+2,cy-2);g.stroke();
  }
  g.restore();
}
function drawSceneA(g,scene,w,h,t){
  const words=albumWords(),wide=w>h,u=Math.min(w,h),ivory='#f4eddf',gold='#c9ab7c';
  albumGradientA(g,w,h);
  if(!scene)return;
  if(scene.kind==='opening'){
    albumTitleA(g,A.name,w/2,h*.425,w*.86,u*.125);
    albumLineA(g,w/2,h*.525,u*.13);
    if(A.date)fitTextA(g,A.date,w/2,h*.585,w*.85,u*.031,u*.015,gold,'Manrope, system-ui');
    return;
  }
  if(scene.kind==='ending'){
    albumTitleA(g,words[9],w/2,h*.36,w*.86,u*.066);
    albumTitleA(g,words[10],w/2,h*.46,w*.86,u*.066);
    albumLineA(g,w/2,h*.57,u*.10);
    textA(g,'memori.',w/2,h*.66,u*.074,ivory);
    return;
  }
  if(scene.kind==='cover'){
    const cw=Math.min(w*.87,h*1.24),ch=Math.min(h*.82,cw*1.2),cx=(w-cw)/2,cy=(h-ch)/2;
    g.save();g.shadowColor='#0009';g.shadowBlur=u*.035;fillA(g,cx,cy,cw,ch,3,A.coverColor);g.shadowColor='transparent';
    g.strokeStyle=gold;g.lineWidth=Math.max(1,u*.0016);g.strokeRect(cx+u*.018,cy+u*.018,cw-u*.036,ch-u*.036);
    albumTitleA(g,A.name,w/2,cy+ch*.18,cw*.85,u*.077,ivory);
    if(A.cover)containImageA(g,A.cover,cx+cw*.09,cy+ch*.30,cw*.82,ch*.48);
    if(A.date)fitTextA(g,A.date,w/2,cy+ch*.87,cw*.85,u*.031,u*.015,gold,'Manrope, system-ui');
    g.restore();return;
  }
  if(scene.kind==='empty'){albumTitleA(g,words[36],w/2,h*.5,w*.84,u*.06);return}
  if(scene.kind==='tape'){
    const m=scene.items[0],duration=Math.max(1,scene.duration-1),p=clampA(t/duration,0,1);
    fitTextA(g,words[8],w/2,h*.18,w*.85,u*.027,u*.012,gold,'Manrope, system-ui');
    drawTapeA(g,m,w*.09,h*.25,w*.82,h*.48,t);
    const bar= Math.min(w*.50,u*.68),by=h*.79;
    g.fillStyle='#ffffff1e';g.fillRect((w-bar)/2,by,bar,Math.max(2,u*.0035));g.fillStyle=gold;g.fillRect((w-bar)/2,by,bar*p,Math.max(2,u*.0035));
    const sec=Math.floor(Math.min(t,duration));textA(g, Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'),w/2,h*.84,u*.026,'#c4b9a7','Manrope, system-ui');
    return;
  }
  const ms=scene.items||[];
  if(ms.length===1&&ms[0].type==='note'){
    const nw=Math.min(w*.90,h*1.23),nh=h*.84;
    drawNoteA(g,ms[0],(w-nw)/2,(h-nh)/2,nw,nh,1);
    return;
  }
  const margin=u*.045,bw=w-2*margin,bx=margin,mx=u*.045,my=u*.060,gap=u*.038,iw=bw-mx*2;
  // In portrait, fit the paper to its actual prints instead of reserving blank slots.
  let bh=h-2*margin;
  if(!wide&&ms.length){
    const maxPrintH=(bh-my*2-gap*(ms.length-1))/ms.length;
    const prints=ms.map(m=>albumPhotoSizeA(m,iw,maxPrintH));
    bh=Math.min(bh,prints.reduce((sum,p)=>sum+p.ph,0)+gap*(ms.length-1)+my*2);
  }
  const by=(h-bh)/2;
  // One physical page with restrained spine and warm paper texture.
  g.save();g.shadowColor='#0009';g.shadowBlur=u*.04;g.shadowOffsetY=u*.012;fillA(g,bx,by,bw,bh,2,'#ebe1ce');g.shadowColor='transparent';
  const bg=g.createLinearGradient(bx,by,bx+bw,by+bh);bg.addColorStop(0,'#f3ebda');bg.addColorStop(.5,'#e9dfcc');bg.addColorStop(1,'#e2d4ba');fillA(g,bx,by,bw,bh,2,bg);
  const spine=g.createLinearGradient(bx,0,bx+u*.045,0);spine.addColorStop(0,'#8c75543a');spine.addColorStop(.22,'#9c805b1d');spine.addColorStop(1,'#9c805b00');g.fillStyle=spine;g.fillRect(bx,by,u*.045,bh);
  for(let i=0;i<100;i++){g.fillStyle=i%2?'#967b5010':'#fff9ef55';g.fillRect(bx+((i*73)%997)/997*bw,by+((i*113)%991)/991*bh,Math.max(.8,u*.0014),Math.max(.8,u*.0014));}
  const ix=bx+mx,iy=by+my,ih=bh-my*2;
  if(ms.length===1){
    const m=ms[0];
    if(m.type==='note')drawNoteA(g,m,ix,iy,iw,ih,1);
    else drawPhotoA(g,m,ix,iy,iw,ih,0);
  }else if(ms.length===2){
    // Optimize two-print arrangements for orientation, preserving each image's full crop.
    if(wide){
      const sw=(iw-gap)/2;
      ms.forEach((m,i)=>drawPhotoA(g,m,ix+i*(sw+gap),iy,sw,ih,i));
    }else{
      const limit=(ih-gap)/2;
      const sizes=ms.map(m=>albumPhotoSizeA(m,iw,limit));
      let top=iy+(ih-sizes[0].ph-sizes[1].ph-gap)/2;
      ms.forEach((m,i)=>{
        drawPhotoA(g,m,ix,top+(sizes[i].ph-limit)/2,iw,limit,i);
        top+=sizes[i].ph+gap;
      });
    }
  }
  g.restore();
}
function drawAlbum(){
  const c=$('albumCanvas'),g=c.getContext('2d');if(!g||!A.scenes.length)return;
  const w=c.width,h=c.height,scene=A.scenes[A.index],t=A.elapsed;g.save();
  drawSceneA(g,scene,w,h,t);
  const trans=reducedAlbum()?0:1.05;
  if(A.started&&trans&&t<trans){
    const linear=clampA(t/trans,0,1),p=linear*linear*(3-2*linear),prev=A.scenes[A.index-1];
    if(prev&&prev.kind==='page'&&scene.kind==='page'){
      // Simulate a turning paper edge with a curved fold and moving shadow.
      const edge=w*(1-p),fold=Math.min(edge,w*.16*Math.sin(Math.PI*p)),curve=fold*.38;
      g.save();g.beginPath();g.moveTo(0,0);g.lineTo(edge,0);g.quadraticCurveTo(edge+curve,h/2,edge,h);g.lineTo(0,h);g.closePath();g.clip();drawSceneA(g,prev,w,h,prev.duration);g.restore();
      if(fold>0){
        g.save();g.beginPath();g.moveTo(edge-fold,0);g.lineTo(edge,0);g.quadraticCurveTo(edge+curve,h/2,edge,h);g.lineTo(edge-fold,h);g.closePath();g.clip();const gr=g.createLinearGradient(edge-fold,0,edge+curve,0);gr.addColorStop(0,'#cbbfa700');gr.addColorStop(.62,'#f8f0df');gr.addColorStop(1,'#776851');g.fillStyle=gr;g.fillRect(edge-fold,0,fold+curve,h);g.restore();
      }
    }else if(prev){
      g.globalAlpha=1-p;drawSceneA(g,prev,w,h,prev.duration);g.globalAlpha=1;
    }else{
      g.globalAlpha=1-p;g.fillStyle='#131416';g.fillRect(0,0,w,h);g.globalAlpha=1;
    }
  }
  if(A.started&&scene.kind==='ending'&&t>scene.duration-1.2){
    g.globalAlpha=clampA((t-scene.duration+1.2)/1.2,0,1);g.fillStyle='#131416';g.fillRect(0,0,w,h);
  }
  g.restore();
}
