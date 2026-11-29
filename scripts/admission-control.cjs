'use strict';
// Manual pause + per-process concurrency budget for NEW rooms only.
// This is not a distributed limiter or a cloud spending cap.
function createAdmission({env=process.env}={}){
 let inFlight=0;
 function paused(){return env.PILEHEAD_NEW_ROOMS_PAUSED==='1';}
 function limit(){const raw=env.PILEHEAD_NEW_ROOM_CONCURRENCY;if(typeof raw!=='string'||!/^\d{1,3}$/.test(raw))return Infinity;const n=Number(raw);return n>=1&&n<=200?n:Infinity;}
 function acquire(){
  if(paused()||inFlight>=limit())return null;
  inFlight++;let released=false;
  return ()=>{if(!released){released=true;inFlight--}};
 }
 async function run(task){const release=acquire();if(!release)return {admitted:false};try{return {admitted:true,value:await task()}}finally{release()}}
 return {paused,acquire,run,get inFlight(){return inFlight}};
}
const admission=createAdmission();
module.exports={createAdmission,admission};
