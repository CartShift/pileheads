'use strict';
const assert=require('node:assert/strict'),T=require('../scripts/table-friends.cjs'),A=require('../scripts/account-api.cjs');
const raw='a'.repeat(43),roomToken='b'.repeat(43),code='ABCDEFGH',round=1;
(async()=>{
 assert.equal(A.validAction({action:'friend-room-status',code,roomToken,round}),true);
 assert.equal(A.validAction({action:'friend-room-send',code,roomToken,round,seat:2}),true);
 assert.equal(A.validAction({action:'friend-room-send',code,roomToken,round,seat:5}),false);
 assert.equal(A.validAction({action:'friend-room-send',code,roomToken,round,seat:2,account:'forged'}),false);
 const run=T.createTableFriends(async(sql,args)=>{assert.equal(sql,T.SQL);assert.equal(args[0].length,64);assert.equal(args[3].length,64);assert.ok(!args.includes(roomToken));return [{result:{ok:true,seats:[{seat:1,state:'received',privateId:'secret'}]}}]});
 assert.deepEqual(await run(raw,{action:'friend-room-status',code,roomToken,round}),{ok:true,seats:[{seat:1,state:'received'}]});
 console.log('PASS seat-scoped friendship request validation and minimal projection');
})().catch(e=>{console.error(e);process.exitCode=1});
