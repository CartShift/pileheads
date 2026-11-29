'use strict';
// Offline analytical model, not a measured capacity or bill. No I/O to any service.
function estimate({players=1000,seats=4,secondsPerMove=10,hoursPerDay=4,activeFraction=1,replicas=1,heartbeatSeconds=8,snapshotBytes=4096,fastMs=750,idleMs=2500,connectionCap=200,batchSize=100}={}){
 for(const [k,v] of Object.entries({players,seats,secondsPerMove,hoursPerDay,activeFraction,replicas,heartbeatSeconds,snapshotBytes,fastMs,idleMs,connectionCap,batchSize}))if(!Number.isFinite(v)||v<0)throw Error('Invalid '+k);
 if(!Number.isSafeInteger(players)||players<1||!Number.isInteger(seats)||seats<2||seats>5||!Number.isInteger(replicas)||replicas<1||replicas>seats||activeFraction>1||hoursPerDay>24||[secondsPerMove,heartbeatSeconds,fastMs,idleMs,connectionCap,batchSize].some(x=>x<=0)||!Number.isInteger(connectionCap)||!Number.isInteger(batchSize))throw Error('Invalid scenario');
 const rooms=Math.ceil(players/seats), instances=Math.ceil(players/connectionCap), roomCopies=rooms*replicas;
 const active=roomCopies*activeFraction, idle=roomCopies-active;
 const roomChecksPerSecond=1000*(active/fastMs+idle/idleMs);
 const movesPerSecond=rooms*activeFraction/secondsPerMove;
 // Conservative upper envelope: all connected human seats refresh after every move.
 const snapshotsPerSecond=players*activeFraction/secondsPerMove;
 const heartbeatsPerSecond=players/heartbeatSeconds;
 const hours=hoursPerDay*30, seconds=hours*3600;
 return {players,rooms,minimumInstances:instances,roomCopies,roomChecksPerSecond,batchedSqlLowerBoundPerSecond:roomChecksPerSecond/batchSize,unbatchedSqlUpperBoundPerSecond:roomChecksPerSecond,movesPerSecond,snapshotsPerSecond,heartbeatsPerSecond,monthly:{playerHours:players*hours,roomChecks:roomChecksPerSecond*seconds,moves:movesPerSecond*seconds,snapshots:snapshotsPerSecond*seconds,heartbeats:heartbeatsPerSecond*seconds,snapshotGiB:snapshotsPerSecond*seconds*snapshotBytes/2**30}};
}
module.exports={estimate};
if(require.main===module){
 const args=process.argv.slice(2);if(args.length>1)throw Error('Usage: node scripts/scale-model.cjs [JSON scenario]');
 const scenarios=args.length?[JSON.parse(args[0])]:[100,500,1000,5000,10000].map(players=>({players}));
 console.log(JSON.stringify(scenarios.map(estimate),null,2));
}
