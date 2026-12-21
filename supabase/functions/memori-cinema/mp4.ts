// ISO BMFF validation for self-contained H.264/AAC MP4s produced by the
// desktop renderer. Validate structure, real sample tables/fragments, duration,
// dimensions and referenced media extents. This is not a full codec decoder.
export const MAX_VIDEO=45_000_000;
type Box={type:string,start:number,data:number,end:number};
type Track={id:number,type:string,scale:number,width:number,height:number,codec:string,end:number,samples:number,bytes:number,defaultDuration:number,defaultSize:number,lastDurationPos:number,lastDuration:number};
const bad=(reason="container_structure")=>{throw Error(reason)};
export function verifyMP4(bytes:Uint8Array,aspect:string,minSeconds=10){
 return inspectMP4(bytes,aspect,minSeconds,false).meta;
}
// Repair only a tiny overlap caused when the browser estimates the final sample
// duration in a fragment. The next fragment's absolute timestamp is authoritative.
// Encoded media, sample count, codec, and timestamps are never replaced; the
// corrected copy must pass the exact same non-repairing verifier as the server.
export function normalizeMP4(input:Uint8Array,aspect:string,minSeconds=10){
 try{return {bytes:input,meta:verifyMP4(input,aspect,minSeconds),repairs:0}}
 catch(error){if(!(error instanceof Error)||error.message!=="fragment_time")throw error;}
 const bytes=new Uint8Array(input);
 const {repairs}=inspectMP4(bytes,aspect,minSeconds,true);
 return {bytes,meta:verifyMP4(bytes,aspect,minSeconds),repairs};
}
function inspectMP4(bytes:Uint8Array,aspect:string,minSeconds:number,repair:boolean){
 let repairs=0;
 if(bytes.length<1024||bytes.length>MAX_VIDEO)bad("media_size");
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u=(p:number)=>{if(p<0||p+4>bytes.length)bad();return d.getUint32(p)};
 const u64=(p:number)=>{const x=u(p)*4294967296+u(p+4);if(!Number.isSafeInteger(x))bad();return x};
 const tag=(p:number)=>{if(p<0||p+4>bytes.length)bad();return String.fromCharCode(bytes[p],bytes[p+1],bytes[p+2],bytes[p+3])};
 const require=(b:Box,p:number,n:number)=>{if(p<b.data||p+n>b.end||n<0)bad()};
 let boxesSeen=0;
 const boxes=(from:number,to:number)=>{const out:Box[]=[];let p=from;while(p<to){
  if(++boxesSeen>150000||p+8>to)bad();
  let size=u(p),header=8;const type=tag(p+4);
  if(size===1){if(p+16>to)bad();size=u64(p+8);header=16;}else if(size===0)size=to-p;
  if(size<header||size>to-p)bad();out.push({type,start:p,data:p+header,end:p+size});p+=size;
 }return out};
 const find=(a:Box[],type:string)=>a.find(b=>b.type===type);
 const need=(a:Box[],type:string)=>{const b=find(a,type);if(!b)bad();return b!};
 const children=(b:Box)=>boxes(b.data,b.end);
 const root=boxes(0,bytes.length),ftyp=need(root,"ftyp"),moov=need(root,"moov"),media=root.filter(b=>b.type==="mdat");
 if(ftyp.start!==0||ftyp.end-ftyp.data<8||root.filter(b=>b.type==="moov").length!==1||!media.length)bad();
 const inMedia=(p:number,n:number)=>Number.isSafeInteger(p)&&Number.isSafeInteger(n)&&media.some(b=>p>=b.data&&p+n<=b.end);
 const payload=media.reduce((n,b)=>n+b.end-b.data,0);
 const moovChildren=children(moov),tracks=new Map<number,Track>();
 for(const trak of moovChildren.filter(b=>b.type==="trak")){
  const tr=children(trak),tkhd=need(tr,"tkhd"),mdia=need(tr,"mdia"),md=children(mdia),mdhd=need(md,"mdhd"),hdlr=need(md,"hdlr");
  require(tkhd,tkhd.data,24);require(mdhd,mdhd.data,24);require(hdlr,hdlr.data,12);
  const version=bytes[tkhd.data],mv=bytes[mdhd.data];if(version>1||mv>1)bad();
  const idPos=tkhd.data+(version?20:12),scalePos=mdhd.data+(mv?20:12);
  require(tkhd,idPos,4);require(mdhd,scalePos,8);
  const id=u(idPos),scale=u(scalePos),type=tag(hdlr.data+8);
  if(!id||!scale||tracks.has(id)||!["vide","soun"].includes(type))bad();
  const minf=need(md,"minf"),stbl=need(children(minf),"stbl"),st=children(stbl),stsd=need(st,"stsd");
  require(stsd,stsd.data,8);if(u(stsd.data+4)!==1)bad();
  const entry=boxes(stsd.data+8,stsd.end)[0];if(!entry)bad();
  const codec=entry.type;let width=0,height=0;
  if(type==="vide"){if(!["avc1","avc3"].includes(codec))bad("video_codec");require(entry,entry.data,28);width=d.getUint16(entry.data+24);height=d.getUint16(entry.data+26);
    if(width<360||height<360||width>1920||height>1920|| (aspect==="portrait"?height<=width:width<=height))bad("dimensions");
  }else if(codec!=="mp4a")bad("audio_codec");
  const t:Track={id,type,scale,width,height,codec,end:0,samples:0,bytes:0,defaultDuration:0,defaultSize:0,lastDurationPos:-1,lastDuration:0};
  const stts=find(st,"stts"),stsz=find(st,"stsz"),offsets=find(st,"stco")||find(st,"co64"),stsc=find(st,"stsc");
  if(stts){require(stts,stts.data,8);const n=u(stts.data+4);if(n>200000)bad();require(stts,stts.data+8,n*8);
   for(let i=0;i<n;i++){const p=stts.data+8+8*i,count=u(p),delta=u(p+4);if(!count||!delta)bad();t.samples+=count;t.end+=count*delta;}
  }
  if(t.samples){
    if(t.samples>300000||!stsz||!offsets||!stsc)bad();require(stsz!,stsz!.data,12);const size=u(stsz!.data+4),count=u(stsz!.data+8);if(count!==t.samples)bad();
    if(!size)require(stsz!,stsz!.data+12,count*4);
    require(offsets!,offsets!.data,8);const n=u(offsets!.data+4),stride=offsets!.type==="co64"?8:4;
    if(!n||n>count)bad();require(offsets!,offsets!.data+8,n*stride);
    require(stsc!,stsc!.data,8);const mapCount=u(stsc!.data+4);if(!mapCount||mapCount>n)bad();require(stsc!,stsc!.data+8,mapCount*12);
    let sample=0,mi=0;
    for(let chunk=1;chunk<=n;chunk++){
      while(mi+1<mapCount&&u(stsc!.data+8+(mi+1)*12)<=chunk)mi++;
      const mp=stsc!.data+8+mi*12,first=u(mp),per=u(mp+4);if(first>chunk||!per||sample+per>count||u(mp+8)!==1)bad();
      let chunkBytes=0;for(let k=0;k<per;k++){const sz=size||u(stsz!.data+12+sample*4);if(!sz)bad();chunkBytes+=sz;sample++;}
      const pos=offsets!.data+8+(chunk-1)*stride,off=stride===8?u64(pos):u(pos);
      if(!inMedia(off,chunkBytes))bad();t.bytes+=chunkBytes;
    }
    if(sample!==count)bad();
  }
  tracks.set(id,t);
 }
 if(tracks.size!==2||[...tracks.values()].filter(t=>t.type==="vide").length!==1||[...tracks.values()].filter(t=>t.type==="soun").length!==1)bad();
 const mvex=find(moovChildren,"mvex");
 if(mvex)for(const trex of children(mvex).filter(b=>b.type==="trex")){
   require(trex,trex.data,24);const t=tracks.get(u(trex.data+4));if(!t)bad();t!.defaultDuration=u(trex.data+12);t!.defaultSize=u(trex.data+16);
 }
 for(let i=0;i<root.length;i++){
  const moof=root[i];if(moof.type!=="moof")continue;
  const following=root[i+1];if(!following||following.type!=="mdat")bad("fragment_layout");let implicit=following.data;
  let populated=0;const usedTracks=new Set<number>();
  for(const traf of children(moof).filter(b=>b.type==="traf")){
   const tr=children(traf),tfhd=need(tr,"tfhd"),tfdt=find(tr,"tfdt");require(tfhd,tfhd.data,8);
   const flags=u(tfhd.data)&0xffffff,t=tracks.get(u(tfhd.data+4));if(!t||usedTracks.has(t.id))bad("fragment_header");usedTracks.add(t!.id);let p=tfhd.data+8;
   let base=moof.start,defDuration=t!.defaultDuration,defSize=t!.defaultSize;
   if(flags&1){require(tfhd,p,8);base=u64(p);p+=8;}
   if(flags&2){require(tfhd,p,4);if(u(p)!==1)bad("fragment_header");p+=4;}
   if(flags&8){require(tfhd,p,4);defDuration=u(p);p+=4;}
   if(flags&16){require(tfhd,p,4);defSize=u(p);p+=4;}
   if(flags&32){require(tfhd,p,4);p+=4;}
   const runs=tr.filter(b=>b.type==="trun");
   // A two-track browser muxer can emit an empty audio or video run at a
   // fragment boundary. It owns no samples and cannot reset a track clock.
   for(const run of runs)require(run,run.data,8);
   const hasSamples=runs.some(run=>u(run.data+4)>0);
   if(!hasSamples)continue;
   if(flags&0x10000)bad("fragment_header");
   let time=t!.end;
   if(tfdt){
    require(tfdt,tfdt.data,8);const v=bytes[tfdt.data];if(v>1)bad("fragment_header");require(tfdt,tfdt.data+4,v?8:4);
    time=v?u64(tfdt.data+4):u(tfdt.data+4);
    if(time<t!.end){
     const overlap=t!.end-time;
     if(!repair||t!.lastDurationPos<0||overlap>=t!.lastDuration||overlap>t!.scale*.10)bad("fragment_time");
     // Only correct the previously declared final sample's explicit duration.
     d.setUint32(t!.lastDurationPos,t!.lastDuration-overlap);
     t!.lastDuration-=overlap;t!.end=time;repairs++;
    }
   }
   for(const run of runs){
    const f=u(run.data)&0xffffff,count=u(run.data+4);let p=run.data+8,pos=implicit,size=0,span=0;
    if(t!.samples+count>300000)bad("fragment_run");
    if(f&1){require(run,p,4);pos=base+d.getInt32(p);p+=4;}
    if(f&4){require(run,p,4);p+=4;}
    if(!count)continue;
    for(let n=0;n<count;n++){
      let dur=defDuration,sz=defSize,durationPos=-1;
      if(f&0x100){require(run,p,4);durationPos=p;dur=u(p);p+=4;}
      if(f&0x200){require(run,p,4);sz=u(p);p+=4;}
      if(f&0x400){require(run,p,4);p+=4;}
      if(f&0x800){require(run,p,4);p+=4;}
      if(!dur)bad("sample_duration");if(!sz)bad("fragment_run");span+=dur;size+=sz;
      t!.lastDurationPos=durationPos;t!.lastDuration=dur;
    }
    if(pos<following.data||pos+size>following.end||!inMedia(pos,size))bad("fragment_payload");
    implicit=pos+size;t!.samples+=count;t!.bytes+=size;time+=span;populated+=count;
   }
   t!.end=Math.max(t!.end,time);
  }
  if(!populated)bad("fragment_run");
 }
 const video=[...tracks.values()].find(t=>t.type==="vide")!,audio=[...tracks.values()].find(t=>t.type==="soun")!;
 const seconds=video.end/video.scale,voiceSeconds=audio.end/audio.scale;
 if(!Number.isFinite(seconds)||seconds<minSeconds||seconds>545)bad("duration");
 if(voiceSeconds<seconds-3||voiceSeconds>seconds+3)bad("audio_timing");
 if(video.samples/seconds<12)bad("frame_rate");
 if(video.bytes<1024||audio.bytes<1024||video.bytes+audio.bytes>payload)bad("media_payload");
 return {meta:{seconds:Math.round(seconds*1000)/1000,width:video.width,height:video.height,frames:video.samples,audioSeconds:voiceSeconds},repairs};
}

export const videoErrorMessages:Record<string,string>={
 video_codec:"The browser encoded an incompatible video codec. Use H.264 (AVC).",
 audio_codec:"The browser encoded incompatible audio. Use AAC audio.",
 dimensions:"Video dimensions do not match the chosen format.",
 duration:"The video duration is incomplete or exceeds the limit.",
 duration_mismatch:"The video did not contain the full film at its expected duration.",
 audio_timing:"Audio and video durations did not match.",
 frame_rate:"The recording ran too slowly. Close other applications and retry.",
 media_size:"The video is empty or exceeds the storage limit.",
 size:"The video exceeds the storage limit.",
 media_payload:"The MP4 did not contain complete audio and video samples.",
 fragment_time:"Two recording segments have overlapping timestamps.",
 fragment_layout:"The recording has an unsupported fragment layout.",
 fragment_header:"A recording segment has an invalid track header.",
 fragment_run:"A recording segment contains invalid samples.",
 sample_duration:"A recording sample has an invalid duration.",
 fragment_payload:"A recording segment references missing media.",
 container_structure:"The MP4 structure is incomplete or unsupported."
};
export function explainVideoError(error:unknown){
 const code=error instanceof Error?error.message:"";
 return Object.prototype.hasOwnProperty.call(videoErrorMessages,code)?{code,message:videoErrorMessages[code]}:{code:"container_structure",message:videoErrorMessages.container_structure};
}
