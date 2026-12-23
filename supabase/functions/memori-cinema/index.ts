import {createClient} from "npm:@supabase/supabase-js@2.120.1";
import {verify,digest,MAX_PHOTO} from "./validation.ts";
import {verifyMP4,MAX_VIDEO,explainVideoError} from "./mp4.ts";
const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const service=createClient(url,secret,opts),auth=createClient(url,anon,opts);
const origin="https://xartan10-creator.github.io";
const allowedOrigins=new Set([origin,"https://memori-events.pages.dev"]);
const bucket="memori-albums";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let bucketReady=false;
async function ensureBucket(){
 if(bucketReady)return;let r=await service.storage.getBucket(bucket);
 if(r.error){await service.storage.createBucket(bucket,{public:false,fileSizeLimit:MAX_VIDEO,allowedMimeTypes:["video/mp4"]});r=await service.storage.getBucket(bucket);}
 if(r.error||!r.data||r.data.public||Number(r.data.file_size_limit)!==MAX_VIDEO||!r.data.allowed_mime_types?.includes("video/mp4"))throw Error("Private film storage unavailable");
 bucketReady=true;
}
async function readLimited(req:Request,limit:number){
 if(Number(req.headers.get("content-length")||0)>limit)throw Error("too_large");
 const r=req.body?.getReader();if(!r)throw Error("empty");const parts:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await r.read();if(done)break;if(!value)continue;size+=value.byteLength;if(size>limit){await r.cancel();throw Error("too_large");}parts.push(value);}}finally{r.releaseLock();}
 const out=new Uint8Array(size);let off=0;for(const part of parts){out.set(part,off);off+=part.length;}return out;
}
Deno.serve(async req=>{
 const incomingOrigin=req.headers.get("origin");
 const cors:Record<string,string>={"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-memori-action,x-memori-event,x-memori-album,x-memori-aspect,x-memori-download,x-memori-duration","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
 if(!incomingOrigin||allowedOrigins.has(incomingOrigin))cors["Access-Control-Allow-Origin"]=incomingOrigin||origin;
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 const rpcError=(e:{code?:string,message?:string})=>reply({error:e.code==="22023"||e.code==="42501"?e.message:"The request could not be completed. Please retry."},e.code==="42501"?403:e.code==="22023"?409:503);
 if(incomingOrigin&&!allowedOrigins.has(incomingOrigin))return reply({error:"Origin denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const jwt=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];if(!jwt)return reply({error:"Session required"},401);
 const {data:identity,error}=await auth.auth.getUser(jwt);if(error||!identity.user)return reply({error:"Session required"},401);
 const actor=identity.user,caller=createClient(url,anon,{...opts,global:{headers:{Authorization:"Bearer "+jwt}}});
 const event=req.headers.get("x-memori-event")||"",album=req.headers.get("x-memori-album")||"",action=req.headers.get("x-memori-action")||"";
 if(!uuid.test(event)||!["portrait","begin","verify","url"].includes(action)||(["verify","url"].includes(action)&&!uuid.test(album)))return reply({error:"Invalid request"},400);
 try{
  if(action==="url"){
   // RLS is the authorization boundary: guests can read a ready album only
   // while registered for this revealed event and before the expiry.
   const a=await caller.from("albums").select("id,event_id,aspect,media_key,status,media_bytes,duration_seconds,content_sha256").eq("id",album).eq("event_id",event).eq("status","ready").maybeSingle();
   if(a.error||!a.data||!a.data.media_key||!a.data.content_sha256)return reply({error:"Album is not available"},403);
   const e=await caller.from("events").select("title,status,guest_access_until").eq("id",event).maybeSingle();
   if(e.error||!e.data)return reply({error:"Album is not available"},403);
   const remain=Math.floor((Date.parse(e.data.guest_access_until||"")-Date.now())/1000);
   const open=e.data.status==="revealed"&&remain>0;
   if(!open){const manager=await caller.rpc("memori_manage_stats",{p_event:event});if(manager.error)return reply({error:"Album access has ended"},403);}
   const ttl=open?Math.min(900,remain):900;
   const title=String(e.data.title).replace(/[^\p{L}\p{N}-]+/gu,"-").slice(0,80)||"Event";
   const download=req.headers.get("x-memori-download")==="1";
   const signed=await service.storage.from(bucket).createSignedUrl(a.data.media_key,ttl,download?{download:`Memori-${title}-${a.data.aspect}.mp4`}:undefined);
   if(signed.error||!signed.data?.signedUrl)return reply({error:"Video temporarily unavailable"},503);
   return reply({url:signed.data.signedUrl,expiresIn:ttl});
  }
  if(actor.is_anonymous||!actor.email_confirmed_at)return reply({error:"Verified manager required"},403);
  const manager=await caller.rpc("memori_manage_stats",{p_event:event});if(manager.error)return reply({error:"Event manager required"},403);
  if(action==="portrait"){
   if(req.headers.get("content-type")?.split(";")[0]!=="image/jpeg")return reply({error:"Choose a JPEG photograph"},400);
   let b:Uint8Array;try{b=await readLimited(req,MAX_PHOTO);verify("photo",b);}catch{return reply({error:"Invalid or oversized photograph"},400);}
   // Refuse archived/deleting events before any physical upload.
   const currentEvent=await caller.from("events").select("status").eq("id",event).maybeSingle();
   if(currentEvent.error||!currentEvent.data||!["upcoming","collecting","preparing"].includes(currentEvent.data.status))return reply({error:"Finale settings are locked"},409);
   const sha=await digest(b),upload=crypto.randomUUID(),key=event+"/portrait/"+upload+".jpg";
   const uploaded=await service.storage.from("memori-media").upload(key,b,{contentType:"image/jpeg",cacheControl:"0",upsert:false});
   if(uploaded.error)return reply({error:"Portrait upload interrupted"},503);
   const saved=await service.rpc("memori_set_verified_portrait",{p_event:event,p_user:actor.id,p_sha:sha,p_bytes:b.length,p_upload:upload});
   if(saved.error){
    // A lost RPC response may have committed: read the actual state first,
    // and only remove a file that is definitely not the current portrait.
    const current=await service.from("event_cinema_settings").select("portrait_key").eq("event_id",event).maybeSingle();
    if(!current.error&&current.data?.portrait_key===key)return reply({status:"saved"});
    if(!current.error)await service.storage.from("memori-media").remove([key]);
    return rpcError(saved.error);
   }
   // The previous portrait has a unique upload id and can never be selected again.
   if(saved.data&&saved.data!==key)await service.storage.from("memori-media").remove([saved.data]);
   return reply({status:"saved"});
  }
  if(action==="begin"){
   const aspect=req.headers.get("x-memori-aspect");if(!["portrait","landscape"].includes(aspect||""))return reply({error:"Invalid video aspect"},400);
   await ensureBucket();const r=await caller.rpc("memori_begin_video",{p_event:event,p_aspect:aspect});if(r.error)return rpcError(r.error);
   return reply(r.data);
  }
  const started=await service.rpc("memori_video_verify_begin",{p_event:event,p_album:album,p_user:actor.id});
  if(started.error)return rpcError(started.error);
  const job=started.data;if(job.status!=="verify")return reply(job);
  const finish=async(outcome:string,sha:string|null=null,size:number|null=null,seconds:number|null=null)=>await service.rpc("memori_video_verify_end",{p_event:event,p_album:album,p_user:actor.id,p_token:job.token,p_sha:sha,p_bytes:size,p_seconds:seconds,p_outcome:outcome});
  const raw=await service.storage.from(bucket).download(job.key);
  if(raw.error||!raw.data){await finish("retry");return reply({error:"Video verification interrupted. Retry verification."},503);}
  let b:Uint8Array,meta;
  try{
   if(raw.data.size>MAX_VIDEO)throw Error("size");
   b=new Uint8Array(await raw.data.arrayBuffer());meta=verifyMP4(b,job.aspect);
   const expected=Number(req.headers.get("x-memori-duration")||0);
   if(expected>0&&Math.abs(meta.seconds-expected)>Math.max(3,expected*.035))throw Error("duration_mismatch");
  }catch(error){
   const diagnostic=explainVideoError(error);
   console.warn("Memori video rejected: "+diagnostic.code);
   const removed=await service.storage.from(bucket).remove([job.key]);
   if(removed.error){await finish("retry");return reply({error:"Invalid video; cleanup could not finish. Retry verification."},503);}
   const failed=await finish("invalid");if(failed.error)return rpcError(failed.error);
   return reply({error:diagnostic.message,code:diagnostic.code,status:"failed"},422);
  }
  const sha=await digest(b!);
  const done=await finish("ready",sha,b!.length,meta!.seconds);
  if(done.error){await finish("retry");return rpcError(done.error);}
  return reply({status:"ready",bytes:b!.length,duration:meta!.seconds,width:meta!.width,height:meta!.height});
 }catch{return reply({error:"The cinema service is temporarily unavailable. Please retry."},503);}
});
