'use strict';
// Bounded process-local counters; no external collector, timer or raw SQL.
const {performance}=require('node:perf_hooks');
const NAMES=['db_query','db_error','http_response','http_error','rate_limited','snapshot_bytes','socket_open','socket_close','socket_rejected','socket_backpressure','reconcile_query','reconcile_rooms','reconcile_error','revision_delivery','reaction_delivery'];
const BUCKETS=Object.freeze([1,5,10,25,50,100,250,500,1000,2500]);
function createMetrics({enabled=false,now=()=>performance.now(),emit=record=>console.info(JSON.stringify(record)),intervalMs=60000}={}){
 const allowed=new Set(NAMES);
 let counts=Object.create(null),histograms=Object.create(null),started=now(),dirty=false;
 function flush(){
  if(!enabled||!dirty)return;
  const end=now(),record={event:'pileheads_runtime_metrics',windowMs:Math.round(Math.max(0,end-started)),counts,histograms};
  counts=Object.create(null);histograms=Object.create(null);started=end;dirty=false;
  try{emit(record)}catch{}
 }
 function record(name,amount=1,duration){
  if(!enabled||!allowed.has(name)||!Number.isFinite(amount)||amount<0)return;
  counts[name]=(counts[name]||0)+amount;dirty=true;
  if(Number.isFinite(duration)&&duration>=0){
   const h=histograms[name]||(histograms[name]=Array(BUCKETS.length+1).fill(0));
   const i=BUCKETS.findIndex(bound=>duration<=bound);h[i<0?BUCKETS.length:i]++;
  }
  if(now()-started>=intervalMs)flush();
 }
 return {enabled,record,flush};
}
const metrics=createMetrics({enabled:process.env.PILEHEAD_METRICS==='1'});
module.exports={createMetrics,metrics,BUCKETS};
