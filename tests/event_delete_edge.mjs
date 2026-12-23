import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
const source=readFileSync(new URL('../supabase/functions/memori-event-delete/index.ts',import.meta.url),'utf8').replace(/^import .*;\s*$/gm,'');
const event='22222222-2222-4222-8222-222222222222',actor='11111111-1111-4111-8111-111111111111',foreign='33333333-3333-4333-8333-333333333333';
let handler,states=[],calls=[],removals=[],role='admin',storageError=false;
const service={rpc:async(name,args)=>{calls.push(args);assert.equal(name,'memori_event_delete_step');assert.equal(args.p_event,event);assert.equal(args.p_user,actor);assert.equal(args.p_title,'Synthetic event');if(role==='organizer')return {error:{code:'42501'}};return states.shift()||{data:{status:'deleted'}};},storage:{from:bucket=>({remove:async keys=>{removals.push({bucket,keys:Array.from(keys)});return storageError?{error:{message:'mock interrupted'}}:{data:[]};}})}};
const auth={auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:role==='guest',email_confirmed_at:'2026-12-01'}}})}};
vm.runInNewContext(stripTypeScriptTypes(source),{Deno:{env:{get:key=>key},serve:fn=>handler=fn},createClient:(_url,key)=>key==='SUPABASE_SERVICE_ROLE_KEY'?service:auth,Response,Request,Set,TextDecoder,console});
const request=(opts={})=>handler(new Request('https://example.invalid',{method:'POST',headers:{origin:'https://memori-events.pages.dev',authorization:'Bearer test','x-memori-event':event,'content-type':'text/plain',...opts.headers},body:'Synthetic event',...Object.fromEntries(Object.entries(opts).filter(([key])=>key!=='headers'))}));
for(const origin of ['https://memori-events.pages.dev','https://xartan10-creator.github.io']){
 const r=await handler(new Request('https://example.invalid',{method:'OPTIONS',headers:{origin}}));assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),origin);
}
assert.equal((await request({headers:{origin:'https://bad.invalid'}})).status,403);
assert.equal((await request({headers:{authorization:''}})).status,401);
role='guest';assert.equal((await request()).status,403);assert.equal(calls.length,0);
role='organizer';assert.equal((await request()).status,403);assert.equal(removals.length,0);
role='admin';
states=[{data:{status:'waiting',retryAfter:300}}];assert.equal((await (await request()).json()).status,'waiting');assert.equal(removals.length,0);
const media={bucket:'memori-media',key:event+'/contributions/photo'},album={bucket:'memori-albums',key:event+'/albums/video.mp4'};
states=[{data:{status:'cleanup',objects:[media,album]}},{data:{status:'deleted'}}];assert.equal((await (await request()).json()).status,'deleted');assert.deepEqual(removals,[{bucket:media.bucket,keys:[media.key]},{bucket:album.bucket,keys:[album.key]}]);
removals=[];states=[{data:{status:'cleanup',objects:[{bucket:'memori-media',key:foreign+'/other'}]}}];assert.equal((await request()).status,503);assert.equal(removals.length,0);
states=[{data:{status:'cleanup',objects:[{bucket:'other-bucket',key:event+'/other'}]}}];assert.equal((await request()).status,503);assert.equal(removals.length,0);
states=[{data:{status:'cleanup',objects:[media]}},{data:{status:'deleted'}}];storageError=true;assert.equal((await request()).status,503);assert.equal(states.length,1,'must not call finalize after failed storage removal');
storageError=false;states=Array.from({length:5},()=>({data:{status:'cleanup',objects:[media]}}));assert.equal((await (await request()).json()).status,'continue');assert.equal(states.length,1);
console.log('Event delete Edge Function: CORS, authentication, admin-only access, scoped storage, wait, failure/retry and bounded cleanup passed.');
