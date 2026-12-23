import {createClient} from "npm:@supabase/supabase-js@2.120.1";
const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const service=createClient(url,secret,opts),auth=createClient(url,anon,opts);
const origin="https://xartan10-creator.github.io";
const allowedOrigins=new Set([origin,"https://memori-events.pages.dev"]);
const buckets=["memori-media","memori-albums"];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
Deno.serve(async req=>{
 const incomingOrigin=req.headers.get("origin");
 const cors:Record<string,string>={"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-memori-event","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
 if(!incomingOrigin||allowedOrigins.has(incomingOrigin))cors["Access-Control-Allow-Origin"]=incomingOrigin||origin;
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 if(incomingOrigin&&!allowedOrigins.has(incomingOrigin))return reply({error:"Origin denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return reply({error:"Session required"},401);
 const {data:identity,error:authError}=await auth.auth.getUser(token);
 if(authError||!identity.user)return reply({error:"Session required"},401);
 if(identity.user.is_anonymous||!identity.user.email_confirmed_at)return reply({error:"Administrator access required"},403);
 const event=(req.headers.get("x-memori-event")||"").toLowerCase();
 if(!uuid.test(event)||req.headers.get("content-type")?.split(";")[0]!=="text/plain")return reply({error:"Invalid request"},400);
 // Bounded request body; no client-supplied bucket, storage key or actor ID.
 let title:string;
 try{
  const reader=req.body?.getReader();if(!reader)return reply({error:"Type the exact event name"},400);
  const decoder=new TextDecoder();let size=0;title="";
  try{while(true){const {done,value}=await reader.read();if(done)break;if(!value)continue;size+=value.byteLength;if(size>1024){await reader.cancel();return reply({error:"Invalid event name"},400);}title+=decoder.decode(value,{stream:true});}title+=decoder.decode();}finally{reader.releaseLock();}
 }catch{return reply({error:"Invalid request"},400);}
 if(!title||[...title].length>160)return reply({error:"Type the exact event name"},400);
 const args={p_event:event,p_user:identity.user.id,p_title:title};
 try{
  // Bounded batches. Each traversal rechecks current administrator access.
  for(let pass=0;pass<4;pass++){
   const result=await service.rpc("memori_event_delete_step",args);
   if(result.error)return reply({error:result.error.code==="42501"?"Administrator access required":result.error.code==="22023"?result.error.message:"Cleanup interrupted. Retry from the archived events list."},result.error.code==="42501"?403:result.error.code==="22023"?409:503);
   const state=result.data;
   if(state.status==="deleted"||state.status==="waiting")return reply(state);
   if(state.status!=="cleanup"||!Array.isArray(state.objects)||state.objects.length<1||state.objects.length>100)return reply({error:"Cleanup interrupted. Retry."},503);
   // Defense in depth: a malformed server result may not cross UUID/bucket boundaries.
   if(state.objects.some((o:{bucket:string,key:string})=>!buckets.includes(o.bucket)||typeof o.key!=="string"||!o.key.startsWith(event+"/")||o.key.split("/").some(p=>p===".."||p==="."||!p)))return reply({error:"Invalid storage reference. Cleanup stopped."},503);
   for(const bucket of buckets){
    const keys=state.objects.filter((o:{bucket:string,key:string})=>o.bucket===bucket).map((o:{key:string})=>o.key);
    if(!keys.length)continue;
    const removed=await service.storage.from(bucket).remove(keys);
    if(removed.error)return reply({error:"Storage cleanup interrupted. This event remains archived; retry deletion."},503);
   }
  }
  return reply({status:"continue"});
 }catch{return reply({error:"Cleanup interrupted. This event remains archived; retry deletion."},503);}
});
