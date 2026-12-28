type Policy={banner:"prompt"|"quiet";ga4:"opt-in";aggregate:boolean};
type Metric=string;
const {validMetric}=require("./aggregate-metrics.cjs") as {validMetric:(metric:string)=>boolean};
const {internalDevice}=require("./capture-core.cjs") as {internalDevice:(storage:Storage,search:string)=>boolean};
// Closed arrival-channel categories only (capture-core.cjs); never raw UTM/URL values.
export type AggregateChannel="instagram"|"facebook"|"reddit"|"tiktok"|"youtube"|"itch"|"direct"|"referral_room"|"other";
export const ANALYTICS_PREFERENCE="pileheads-ga4-consent-v1";
const fallback:Policy={banner:"prompt",ga4:"opt-in",aggregate:false};
let pending:Promise<Policy>|undefined;
let fetchedAt=0;
export function analyticsPolicy():Promise<Policy>{
  if(typeof window==="undefined"||!["pileheads.com","www.pileheads.com"].includes(location.hostname))return Promise.resolve(fallback);
  if(pending&&Date.now()-fetchedAt>30000)pending=undefined;
  if(!pending)fetchedAt=Date.now();
  return pending??=(async()=>{
    // Retry only the read-only policy check, never an ambiguous event POST.
    // Cold starts and mobile network jitter must not drop an entire visit.
    for(let attempt=0;attempt<2;attempt++){
      try{
        const response=await fetch("/api/growth?analytics_policy=1",{credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8000)});
        if(response.ok){
          const data=await response.json();
          if(data.ga4==="opt-in"&&["prompt","quiet"].includes(data.banner))
            return {banner:data.banner,ga4:"opt-in" as const,aggregate:data.aggregate===true};
        }
        if(response.status<500&&response.status!==429)break;
      }catch{/* retry policy read once */}
    }
    // A transient failure must not pin the disabled fallback for 30s.
    fetchedAt=0;
    return fallback;
  })();
}
export function analyticsRejected():boolean{
  // Internal team devices (?internal=1 once, stored locally) are never
  // counted, so aggregate and GA numbers stay organic.
  try{return internalDevice(localStorage,location.search)||(navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl===true||localStorage.getItem(ANALYTICS_PREFERENCE)==="denied";}catch{return true;}
}
export async function recordAggregate(metric:Metric,channel?:AggregateChannel){
  if(!validMetric(metric)||typeof window==="undefined"||analyticsRejected()||navigator.onLine===false)return;
  if(!(await analyticsPolicy()).aggregate||analyticsRejected())return;
  try{
    await fetch("/api/growth",{method:"POST",keepalive:true,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},body:JSON.stringify(channel?{action:"aggregate_event",metric,channel}:{action:"aggregate_event",metric}),signal:AbortSignal.timeout(12000)});
  }catch{/* Measurement must never block play or retry. */}
}
export function pageMetric(path:string):Metric|null{
  switch(path.replace(/\/+$/,"")||"/"){
    case "/":return "home_view";case "/play":return "play_view";case "/deck":return "deck_view";case "/how-to-play":return "rules_view";default:return null;
  }
}
