"use strict";
const assert=require("node:assert/strict");
const {isRoomResponse}=require("../packages/game-protocol/room.cjs");
const card={id:1,kind:"number",rank:5};
const player=seat=>({seat,out:false,up:[card],handCount:1,downCount:3,pickups:0});
const room={ok:true,code:"ABCDEFGH",revision:1,status:"playing",me:0,host:true,capacity:2,members:[{seat:0,name:"Player",presence:"online"}],game:{phase:"play",turn:0,moves:1,round:1,stockCount:30,pile:[card],ashesCount:0,limit:null,pendingDump:null,loser:null,finishedOrder:[],botSeats:[1],players:[{...player(0),hand:[card],blindSlots:[0,1,2]},player(1)],events:[{type:"play",seat:0}],legal:[{type:"play",source:"hand",ids:[1]}],slam:[],followup:[],setupReady:[true,true]}};
assert.ok(isRoomResponse(room,"ABCDEFGH"));
assert.ok(isRoomResponse({...room,future:true,game:{...room.game,future:{}}}));
assert.equal(isRoomResponse(room,"BCDEFGHJ"),false);
for(const mutate of [
 r=>r.revision="1",r=>r.game=null,r=>r.game.pile=[{}],r=>r.game.pile=[{...card,rank:11}],
 r=>r.game.players[1].hand=[card],r=>r.game.players[1].down=[card],
 r=>r.game.players[1].blindSlots=[0],r=>delete r.game.players[0].hand,
 r=>r.game.legal=[{type:"unknown"}],r=>r.game.setupReady=[],r=>r.game.reactions=[{kind:"unknown"}],
 r=>r.game.turn=2,r=>r.game.events=[{type:"play",seat:2}]
]){
 const bad=structuredClone(room);mutate(bad);assert.equal(isRoomResponse(bad),false);
}
assert.equal(isRoomResponse({ok:true,code:room.code,reaction:{}}),false);
console.log("PASS public room shape, response identity, private-card boundaries and malformed DTO rejection");
