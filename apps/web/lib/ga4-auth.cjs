"use strict";
// Only an opted-in initiation followed by the verified callback and an active
// account can generate a client-observed auth event. No identity data is stored.
const marker="pileheads-auth-analytics-v1";
const expiry=10*60*1000;
function outcome(status,startedAt,hasProfile,active,now=Date.now()){
  if(!active||!hasProfile||typeof startedAt!=="string"||!/^\d{13}$/.test(startedAt))return null;
  const age=now-Number(startedAt);
  if(!Number.isFinite(age)||age<0||age>expiry)return null;
  return status==="registered"?"sign_up":status==="success"?"login":null;
}
module.exports={marker,outcome};
