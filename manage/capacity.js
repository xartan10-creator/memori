// Planning estimates, not a provider usage meter. Keep constants aligned with server limits.
export const MEDIA_BUDGET=800_000_000, VIDEO_MAX=45_000_000, PHOTO_MAX=400_000;
export const MONTHLY_UNCACHED=5_000_000_000;
export function capacityEstimate(settings,guests,phoneBytes=VIDEO_MAX){
 const n=Number(guests);if(!Number.isSafeInteger(n)||n<0||n>100000)return null;
 const photo=settings.photo_limit,tape=settings.tape_limit;
 const valid=v=>Number.isSafeInteger(v)&&v>=0;
 if((photo!==null&&!valid(photo))||(tape!==null&&!valid(tape)))return null;
 const seconds=Number(settings.tape_max_seconds);
 if(!Number.isFinite(seconds)||seconds<1||seconds>60)return null;
 const perGuest=photo===null||tape===null?null:photo*PHOTO_MAX+tape*(44+32000*seconds);
 const total=perGuest===null?null:n*perGuest+VIDEO_MAX*2;
 const video=Number.isFinite(phoneBytes)&&phoneBytes>0?phoneBytes:VIDEO_MAX;
 return {perGuest,total,filmTraffic:n*video,playAndDownload:n*video*2,
  exceedsStorage:total===null||total>MEDIA_BUDGET,
  exceedsTransfer:n*video*2>MONTHLY_UNCACHED,
  maxGuests:perGuest===null?null:perGuest===0?Infinity:Math.floor((MEDIA_BUDGET-VIDEO_MAX*2)/perGuest)};
}
