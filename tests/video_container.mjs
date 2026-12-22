// Requires ffmpeg (tests create only synthetic local media).
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyMP4} from '../supabase/functions/memori-cinema/mp4.ts';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const dir=mkdtempSync(join(tmpdir(),'memori-mp4-'));
try {
 for(const [aspect,size] of [['landscape','640x360'],['portrait','360x640']]){
 const flat=join(dir,aspect+'.mp4'),fragment=join(dir,aspect+'-fragment.mp4');
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size='+size+':rate=24','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','12','-c:v','libx264','-preset','ultrafast','-b:v','400k','-c:a','aac','-b:a','64k','-pix_fmt','yuv420p','-movflags','+faststart','-y',flat]);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-i',flat,'-c','copy','-movflags','+frag_keyframe+empty_moov+default_base_moof','-frag_duration','1000000','-y',fragment]);
 for(const file of [flat,fragment]){const data=readFileSync(file),m=verifyMP4(data,aspect);assert.ok(m.seconds>=11.9&&m.seconds<12.2);assert.ok(m.frames>=288);assert.throws(()=>verifyMP4(data,aspect==='portrait'?'landscape':'portrait'));assert.throws(()=>verifyMP4(data.subarray(0,data.length-500),aspect));console.log(aspect,file===flat?'flat':'fragmented',m);}
 }
 const short=join(dir,'short.mp4');
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=360x640:rate=24','-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','2','-c:v','libx264','-preset','ultrafast','-c:a','aac','-movflags','+frag_keyframe+empty_moov+default_base_moof','-y',short]);
 const probe=readFileSync(short);
 assert.ok(verifyMP4(probe,'portrait',1).seconds>=1.9);
 assert.throws(()=>verifyMP4(probe,'portrait'),/duration/);
 const wrong=join(dir,'wrong-codec.mp4');
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-i',short,'-c:v','libvpx-vp9','-deadline','realtime','-c:a','libopus','-y',wrong]);
 assert.throws(()=>verifyMP4(readFileSync(wrong),'portrait',1),/video_codec/);
 assert.throws(()=>verifyMP4(new Uint8Array(10240),'landscape'));
 // Test real 30 FPS versus low-motion-quality MP4s through the frontend
 // quality check with metadata obtained from the same production verifier.
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const context=vm.createContext({Math,Number,Error});
 vm.runInContext(html.slice(html.indexOf('function cinemaCheckQuality('),html.indexOf('function cinemaLowerResolution(')),context);
 for(const fps of [24,30]){
  const file=join(dir,'quality-'+fps+'.mp4');
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=640x360:rate='+fps,'-f','lavfi','-i','sine=frequency=440:sample_rate=44100','-t','12','-c:v','libx264','-preset','ultrafast','-b:v','700k','-c:a','aac','-b:a','96k','-pix_fmt','yuv420p','-movflags','+frag_keyframe+empty_moov+default_base_moof','-y',file]);
  const meta=verifyMP4(readFileSync(file),'landscape'),report={w:640,h:360,drawn:360,missed:0,maxGap:35};
  if(fps===30)assert.doesNotThrow(()=>context.cinemaCheckQuality(meta,report));
  else assert.throws(()=>context.cinemaCheckQuality(meta,report),/smoothness/);
 }
 console.log('Actual encoded 30 FPS MP4 passes the new quality gate; 24 FPS MP4 is rejected.');
 console.log('Real MP4 container fixtures and negative validation passed.');
}finally{rmSync(dir,{recursive:true,force:true});}
