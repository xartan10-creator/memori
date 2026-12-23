import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { verify,digest,mimeFor,MAX_AUDIO,MAX_PHOTO,type Kind } from "./validation.ts";
const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const service=createClient(url,secret,opts);
const auth=createClient(url,anon,opts);
const bucket="memori-media";
const origin="https://xartan10-creator.github.io";
const allowedOrigins=new Set([origin,"https://memori-events.pages.dev"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let bucketReady=false;
async function ensureBucket(){
 if(bucketReady)return;
 let res=await service.storage.getBucket(bucket);
 if(res.error){
  await service.storage.createBucket(bucket,{public:false,fileSizeLimit:MAX_AUDIO,allowedMimeTypes:["image/jpeg","audio/wav"]});
  res=await service.storage.getBucket(bucket);
 }
 if(res.error||!res.data||res.data.public||Number(res.data.file_size_limit)>MAX_AUDIO||Number(res.data.file_size_limit)<MAX_AUDIO)throw Error("Storage unavailable");
 bucketReady=true;
}
async function readLimited(req:Request,limit:number){
 const announced=Number(req.headers.get("content-length")||0);
 if(announced>limit)throw Error("Memory too large");
 const reader=req.body?.getReader();if(!reader)throw Error("Empty memory");
 let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;if(!value)continue;size+=value.length;if(size>limit){await reader.cancel();throw Error("Memory too large");}chunks.push(value);}}
 finally{reader.releaseLock();}
 const out=new Uint8Array(size);let off=0;for(const chunk of chunks){out.set(chunk,off);off+=chunk.length;}return out;
}
Deno.serve(async req=>{
 const incomingOrigin=req.headers.get("origin");
 const cors:Record<string,string>={"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-memori-event,x-memori-client,x-memori-kind","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
 if(!incomingOrigin||allowedOrigins.has(incomingOrigin))cors["Access-Control-Allow-Origin"]=incomingOrigin||origin;
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 
 if(incomingOrigin&&!allowedOrigins.has(incomingOrigin))return reply({error:"Origin denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return reply({error:"Session required"},401);
 const {data:identity,error:authError}=await auth.auth.getUser(token);
 if(authError||!identity.user)return reply({error:"Session required"},401);
 const event=req.headers.get("x-memori-event")||"",client=req.headers.get("x-memori-client")||"",kind=req.headers.get("x-memori-kind") as Kind;
 if(!uuid.test(event)||!uuid.test(client)||!["photo","note","tape"].includes(kind)||req.headers.get("content-type")?.split(";")[0]!==mimeFor[kind])return reply({error:"Invalid request"},400);
 // Use the guest JWT / existing RLS to confirm the event membership before expensive decoding.
 const caller=createClient(url,anon,{...opts,global:{headers:{Authorization:"Bearer "+token}}});
 const member=await caller.from("guests").select("id").eq("event_id",event).eq("user_id",identity.user.id).maybeSingle();
 if(member.error||!member.data)return reply({error:"Join event first"},403);
 try{
  const b=await readLimited(req,kind==="photo"?MAX_PHOTO:kind==="tape"?MAX_AUDIO:2000);
  let validated;try{validated=verify(kind,b);}catch{return reply({error:"Invalid or unsupported memory"},400);}
  const sha=await digest(b);
  const pre=await service.rpc("memori_ingest_begin",{p_user:identity.user.id,p_event:event,p_client:client,p_kind:kind,p_text:validated.text,p_bytes:validated.bytes,p_duration:validated.duration,p_digest:sha});
  if(pre.error){const code=pre.error.code;return reply({error:code==="22023"||code==="42501"?pre.error.message:"Unable to reserve memory"},code==="22023"?409:code==="42501"?403:503);}
  if(pre.data.status==="ready")return reply({id:pre.data.id,status:"ready"});
  await ensureBucket();
  const uploaded=await service.storage.from(bucket).upload(pre.data.key,b,{contentType:mimeFor[kind],cacheControl:"0",upsert:false});
  if(uploaded.error){
   // A previous attempt may have uploaded the same immutable bytes but lost its response.
   const existing=await service.storage.from(bucket).download(pre.data.key);
   if(existing.error||!existing.data||existing.data.size!==b.length||await digest(new Uint8Array(await existing.data.arrayBuffer()))!==sha)return reply({error:"Upload interrupted; retry the same memory"},503);
  }
  const done=await service.rpc("memori_ingest_finish",{p_user:identity.user.id,p_event:event,p_id:pre.data.id,p_digest:sha});
  if(done.error)return reply({error:done.error.code==="22023"?"Memory no longer available":"Verification interrupted; retry the same memory"},done.error.code==="22023"?409:503);
  return reply(done.data);
 }catch(e){return reply({error:e instanceof Error&&e.message==="Memory too large"?"Memory too large":"Upload interrupted; retry the same memory"},e instanceof Error&&e.message==="Memory too large"?413:503);}
});
