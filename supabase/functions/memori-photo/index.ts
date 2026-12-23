import {createClient} from "npm:@supabase/supabase-js@2.120.1";
const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const auth=createClient(url,anon,options),service=createClient(url,secret,options);
const origin="https://xartan10-creator.github.io";
const allowedOrigins=new Set([origin,"https://memori-events.pages.dev"]);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req=>{
 const incomingOrigin=req.headers.get("origin");
 const cors:Record<string,string>={"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-memori-event,x-memori-photo","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
 if(!incomingOrigin||allowedOrigins.has(incomingOrigin))cors["Access-Control-Allow-Origin"]=incomingOrigin||origin;
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
 
 if(incomingOrigin&&!allowedOrigins.has(incomingOrigin))return reply({error:"Origin denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return reply({error:"Session required"},401);
 const {data:identity,error:authError}=await auth.auth.getUser(token);
 if(authError||!identity.user)return reply({error:"Session required"},401);
 const event=req.headers.get("x-memori-event")||"",photo=req.headers.get("x-memori-photo")||"";
 if(!uuid.test(event)||!uuid.test(photo))return reply({error:"Invalid request"},400);
 const params={p_user:identity.user.id,p_event:event,p_photo:photo};
 try{
  const result=await service.rpc("memori_guest_remove_photo",params);
  if(result.error)return reply({error:"Photo could not be removed"},result.error.code==="42501"?403:result.error.code==="22023"?409:503);
  const key=result.data.key;
  if(key){
   if(key!==event+"/contributions/"+photo)return reply({error:"Invalid media reference"},503);
   // Storage removal is retriable; the database tombstone hides the asset immediately.
   let removed=await service.storage.from("memori-media").remove([key]);
   if(removed.error)removed=await service.storage.from("memori-media").remove([key]);
   if(removed.error)return reply({status:"removed",cleanup:"pending"},503);
   const purged=await service.rpc("memori_guest_photo_purged",params);
   if(purged.error)return reply({status:"removed",cleanup:"pending"},503);
  }
  return reply({status:"removed",cleanup:"complete"});
 }catch{return reply({error:"Removal interrupted"},503);}
});
