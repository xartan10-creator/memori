import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyMP4,normalizeMP4} from '../supabase/functions/memori-cinema/mp4.ts';
import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'memori-fragments-'));
function boxes(b,from=0,to=b.length){
 const out=[];for(let p=from;p<to;){const size=b.readUInt32BE(p);assert.ok(size>=8&&p+size<=to);out.push({start:p,data:p+8,end:p+size,type:b.toString('ascii',p+4,p+8)});p+=size;}return out;
}
function kids(b,x){return boxes(b,x.data,x.end)}
function one(b,x,type){return kids(b,x).find(k=>k.type===type)}
try{
 const raw=join(dir,'vfr.mp4');
 // Actual coded H.264/AAC data. Use VFR so the first trun has explicit sample durations.
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=360x640:rate=24','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','12','-vf',"setpts='PTS+0.2*mod(N,2)'",'-fps_mode','vfr','-c:v','libx264','-preset','ultrafast','-g','24','-c:a','aac','-movflags','+frag_keyframe+empty_moov+default_base_moof','-frag_duration','1000000','-y',raw]);
 const b=readFileSync(raw),meta=verifyMP4(b,'portrait');
 const moof=boxes(b).find(x=>x.type==='moof'),traf=kids(b,moof).find(x=>x.type==='traf'),run=one(b,traf,'trun'),f=b.readUInt32BE(run.data)&0xffffff;
 assert.ok(f&0x100);const count=b.readUInt32BE(run.data+4),stride=[0x100,0x200,0x400,0x800].filter(x=>f&x).length*4;
 const last=run.data+8+((f&1)?4:0)+((f&4)?4:0)+(count-1)*stride,original=b.readUInt32BE(last);
 const overlap=Buffer.from(b);overlap.writeUInt32BE(original+16,last);
 assert.throws(()=>verifyMP4(overlap,'portrait'),/fragment_time/);
 const repaired=normalizeMP4(overlap,'portrait');
 assert.equal(repaired.repairs,1);assert.deepEqual(Buffer.from(repaired.bytes),b,'Only the malformed sample-duration field should change');
 assert.deepEqual(verifyMP4(repaired.bytes,'portrait'),meta);
 writeFileSync(join(dir,'fixed.mp4'),repaired.bytes);
 execFileSync('ffmpeg',['-v','error','-xerror','-i',join(dir,'fixed.mp4'),'-f','null','-']);
 const excessive=Buffer.from(b);excessive.writeUInt32BE(original+100000,last);
 assert.throws(()=>normalizeMP4(excessive,'portrait'),/fragment_time/);
 assert.throws(()=>normalizeMP4(b.subarray(0,b.length-500),'portrait'));
 console.log('Multi-fragment timing repair, byte identity, full video/audio decoding, and malformed-media rejection passed.');
 // Insert a legitimate empty trun at the first track's end. No new media
 // samples are added. Move the explicit offsets by the inserted box size.
 const empty=Buffer.alloc(16);empty.writeUInt32BE(16,0);empty.write('trun',4);empty.writeUInt32BE(0,12);
 const extended=Buffer.concat([b.subarray(0,traf.end),empty,b.subarray(traf.end)]);
 extended.writeUInt32BE(traf.end-traf.start+empty.length,traf.start);
 extended.writeUInt32BE(moof.end-moof.start+empty.length,moof.start);
 const moof2=boxes(extended).find(x=>x.type==='moof');
 for(const track of kids(extended,moof2).filter(x=>x.type==='traf')){
  for(const r of kids(extended,track).filter(x=>x.type==='trun')){
   if(extended.readUInt32BE(r.data)&1){const p=r.data+8;extended.writeInt32BE(extended.readInt32BE(p)+empty.length,p);}
  }
 }
 assert.deepEqual(verifyMP4(extended,'portrait'),meta);
 console.log('Empty fragment runs accepted without counting fictitious audio/video samples.');
}finally{rmSync(dir,{recursive:true,force:true});}
