import jpeg from "npm:jpeg-js@0.4.4";
export const MAX_PHOTO=400000, MAX_AUDIO=1920044;
export const mimeFor = {photo:"image/jpeg",tape:"audio/wav",note:"text/plain"} as const;
export type Kind=keyof typeof mimeFor;
export async function digest(b:Uint8Array):Promise<string>{
 const d=await crypto.subtle.digest("SHA-256",b as BufferSource);
 return Array.from(new Uint8Array(d),v=>v.toString(16).padStart(2,"0")).join("");
}
export function verify(kind:Kind, b:Uint8Array):{text:string|null;bytes:number|null;duration:string|null}{
 if(kind==="note"){
  if(b.length>2000)throw Error("Invalid note");
  const val=new TextDecoder("utf-8",{fatal:true}).decode(b).trim();
  if(!val||[...val].length>500||val.includes("\u0000"))throw Error("Invalid note");
  return {text:val,bytes:null,duration:null};
 }
 if(kind==="photo"){
  if(b.length<4||b.length>MAX_PHOTO||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)throw Error("Invalid photograph");
  // Decode to confirm the actual JPEG structure and prevent decompression bombs.
  const pic=jpeg.decode(b,{useTArray:true,formatAsRGBA:false,tolerantDecoding:false,maxResolutionInMP:2,maxMemoryUsageInMB:24});
  if(!pic.width||!pic.height||pic.width>1600||pic.height>1600)throw Error("Invalid photograph dimensions");
  return {text:null,bytes:b.length,duration:null};
 }
 if(kind==="tape"){
  if(b.length<46||b.length>MAX_AUDIO||b.length%2)throw Error("Invalid recording");
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength), tag=(off:number,l:number)=>String.fromCharCode(...b.subarray(off,off+l));
  // Only canonical mono 16-bit, 16 kHz PCM WAV is accepted. Actual sample count determines duration.
  if(tag(0,4)!=="RIFF"||tag(8,4)!=="WAVE"||tag(12,4)!=="fmt "||tag(36,4)!=="data"||
    v.getUint32(4,true)!==b.length-8||v.getUint32(16,true)!==16||v.getUint16(20,true)!==1||
    v.getUint16(22,true)!==1||v.getUint32(24,true)!==16000||v.getUint32(28,true)!==32000||
    v.getUint16(32,true)!==2||v.getUint16(34,true)!==16||v.getUint32(40,true)!==b.length-44)throw Error("Invalid recording");
  return {text:null,bytes:b.length,duration:((b.length-44)/32000).toFixed(7)};
 }
 throw Error("Invalid memory type");
}
