// Bound both response headers and body reads, including Safari versions without AbortSignal.timeout.
// The original upload UUID is retained by the caller on timeout so retries remain idempotent.
export async function requestJSON(url,options={},timeoutMs=60000){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(url,{...options,signal:controller.signal});
  // An upstream gateway may respond with a non-JSON error page.
  let data=null;try{data=await response.json()}catch(err){if(controller.signal.aborted)throw err}
  return {response,data};
 }finally{clearTimeout(timer)}
}
