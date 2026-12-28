"use strict";
const assert=require("node:assert/strict"),{Readable}=require("node:stream");
const C=require("../apps/web/lib/player-card-core.cjs"),S=require("../scripts/player-card.cjs"),R=require("../scripts/runtime-config.cjs");
const {createHandlers,SESSION}=require("../scripts/account-api.cjs");
const empty=C.decode(null);
assert.ok(C.isEmpty(empty));assert.deepEqual(C.decode("broken"),empty);
assert.deepEqual(C.decode('{"version":1,"rounds":-4,"firsts":9,"trophies":["burn","burn","fake"],"portrait":"x"}'),{...empty,trophies:["burn"]});
assert.deepEqual([0,29,30,79,80,149,150].map(C.levelFor),[1,1,2,2,3,3,4]);
for(let p=0;p<20000;p+=10){const l=C.levelFor(p);assert.ok(C.levelStart(l)<=p&&p<C.levelStart(l+1))}
// A first win: one round, one trophy, level 2 with its character and title.
const previous={phase:"play",seed:7,moves:3},won={phase:"over",seed:7,moves:4,events:[{move:4,type:"play",seat:1}],finishedOrder:[0],people:[{pickups:2}]};
const first=C.advanceLocal(empty,previous,won);
assert.equal(first.finished,true);assert.deepEqual(first.unlocked,["first-out"]);assert.equal(first.card.rounds,1);assert.equal(first.card.firsts,1);
assert.equal(C.view(first.card).level,2);assert.equal(C.view(first.card).portrait.id,"three");assert.equal(C.view(first.card).title.name,"First Out");
assert.equal(C.advanceLocal(first.card,previous,won).finished,false,"same round counts once");
const lost=C.advanceLocal(empty,previous,{...won,finishedOrder:[1]});assert.equal(lost.card.rounds,1);assert.equal(lost.card.firsts,0);
// Trophies arrive mid-round without counting a round.
const burn=C.advanceLocal(empty,previous,{...won,phase:"play",finishedOrder:[],events:[{move:4,type:"play",seat:0,action:"burn"}]});
assert.deepEqual([burn.finished,burn.unlocked,burn.card.rounds],[false,["burn"],0]);
const online=C.record(empty,{key:"online:ABCDEFGH:1",first:false});assert.equal(online.card.rounds,1);
assert.equal(C.record(online.card,{key:"online:ABCDEFGH:1",first:false}).finished,false);
const off={...empty,off:true};assert.equal(C.advanceLocal(off,previous,won).card,off);
// Locked choices never show; Academy stamps still open what they opened before.
assert.equal(C.view({...empty,portrait:"explorer",title:"master"}).portrait.id,"ten");
assert.equal(C.view({...empty,stamps:9,portrait:"explorer",title:"master",styled:true}).title.name,"Academy Master");
const merged=C.merge({...first.card,portrait:"ten",styled:false},{rounds:5,firsts:0,stamps:2,trophies:["burn"],portrait:"three",title:null});
assert.deepEqual(C.payload(merged),{rounds:5,firsts:1,stamps:2,trophies:["first-out","burn"],portrait:"three",title:null});
// Browser and server must agree on the closed vocabularies and the shape.
assert.deepEqual(S.TROPHIES,C.TROPHY_IDS);assert.deepEqual(S.PORTRAITS,C.PORTRAITS.map(p=>p.id));assert.deepEqual([...S.TITLES].sort(),C.TITLES.map(t=>t.id).sort());
const card=C.payload(first.card);
assert.ok(S.validAction({action:"card_save",confirm:true,card}));assert.ok(!S.validAction({action:"card_save",card}));assert.ok(S.validAction({action:"card_sync",card}));
for(const bad of [{...card,rounds:1.5},{...card,firsts:2},{...card,trophies:["burn","burn"]},{...card,trophies:["x"]},{...card,title:"King"},{...card,extra:1},null,[]])assert.ok(!S.validCard(bad),JSON.stringify(bad));
const biggest={rounds:100000,firsts:100000,stamps:9,trophies:S.TROPHIES,portrait:"explorer",title:"tactician"};
assert.ok(S.validCard(biggest)&&JSON.stringify({action:"card_save",confirm:true,card:biggest}).length<1024);
// Production needs the table, the switch, accounts and the reviewed notice.
const id="3c0c6815-e56b-4e6f-a6e3-1b3345c9b986",env={VERCEL_ENV:"production",PILEHEAD_DATABASE_URL:"r",PILEHEAD_PLAYER_DATABASE_URL:"p",PILEHEAD_GOOGLE_CLIENT_ID:"c",PILEHEAD_GOOGLE_CLIENT_SECRET:"s",PILEHEAD_ACCOUNT_FLOW_SECRET:"x".repeat(43)};
const row={database_id:id,privacy_reviewed:true,accounts:true,player_ready:true,account_ready:true,player_cards:true,player_cards_ready:true};
assert.ok(S.enabled(R.effective(env,row,row)));
for(const k of ["privacy_reviewed","accounts","player_cards","player_cards_ready"])assert.ok(!S.enabled(R.effective(env,row,{...row,[k]:false})),k);
(async()=>{
 const origin="https://pileheads.test",token="a".repeat(43),calls=[];
 const make=on=>createHandlers({config:{configured:true,enabled:true,origin,privacyUrl:origin+"/privacy"},store:{find:async raw=>raw===token?{display_name:"A",preferred_deck:"refined",expires_at:"2027-01-01T00:00:00Z"}:null},playerCards:async(raw,b)=>{calls.push(b.action);return {saved:true,card}},playerCardsEnabled:on}).api;
 const call=async(api,input,cookie)=>{const req=Object.assign(Readable.from([]),{method:input?"POST":"GET",url:"/api/account",headers:{origin,"content-type":"application/json",cookie},body:input});const res={setHeader(){},getHeader(){},end(v){this.body=JSON.parse(v)}};await api(req,res);return res};
 const cookie=SESSION+"="+token;
 assert.equal((await call(make(true))).body.playerCardAvailable,true);assert.equal((await call(make(false))).body.playerCardAvailable,undefined);
 assert.equal((await call(make(true),{action:"card_status"})).statusCode,401);
 assert.equal((await call(make(true),{action:"card_status"},SESSION+"="+"b".repeat(43))).statusCode,401);
 assert.equal((await call(make(false),{action:"card_status"},cookie)).statusCode,503);
 assert.equal((await call(make(true),{action:"card_save",card},cookie)).statusCode,400);assert.deepEqual(calls,[]);
 assert.deepEqual((await call(make(true),{action:"card_save",confirm:true,card},cookie)).body,{ok:true,saved:true,card});
 console.log("PASS player card: first-round progress, dedupe, merge, validation, gates and authorization");
})().catch(e=>{console.error(e);process.exitCode=1});
