'use strict';
const assert=require('node:assert/strict');
const D=require('../experiments/seat-delta.cjs');
const {gzipSync,brotliCompressSync}=require('node:zlib');
const card=(id,rank=7)=>({id,rank,kind:'number'});
function fixture(me=0){return {ok:true,code:'ABCDEFGH',revision:4,capacity:4,humanCount:4,botCount:0,status:'playing',expiresAt:'2026-12-01T00:00:00Z',me,host:me===0,members:Array.from({length:4},(_,seat)=>({seat,name:'Synthetic player '+seat,presence:'online'})),game:{phase:'play',turn:0,moves:12,stockCount:20,round:1,pile:Array.from({length:12},(_,i)=>card(i)),players:Array.from({length:4},(_,seat)=>({seat,out:false,up:[card(40+seat),card(44+seat)],handCount:3,downCount:3,pickups:0,...(seat===me?{hand:[card(50+seat),card(55+seat),card(60+seat)],blindSlots:[0,1,2]}:{})})),events:Array.from({length:12},(_,move)=>({type:'play',seat:move%4,source:'hand',rank:7,count:1,move})),legal:[{type:'play',source:'hand',ids:[50+me]}],reactions:[]}};}
function run(){
 const a=fixture(),expected={code:a.code,me:a.me},hash=D.digest(D.snapshot(a));
 const b=structuredClone(a);b.revision++;b.game.turn=1;b.game.moves++;b.game.legal=[];
 const delta=D.encode(a,b,hash);assert.equal(delta.kind,'delta');assert.deepEqual(D.apply(a,delta,expected),D.snapshot(b));
 assert.ok(D.bytes(delta)<D.bytes(D.encode(null,b)));
 assert.equal(D.encode(a,a,hash).kind,'unchanged');
 assert.deepEqual(D.apply(a,D.encode(a,a,hash),expected),D.snapshot(a));
 assert.equal(D.encode(a,b,'wrong').kind,'full');assert.equal(D.encode(fixture(1),b,D.digest(D.snapshot(fixture(1)))).kind,'full');
 assert.throws(()=>D.apply(fixture(1),delta,expected),/full_snapshot_required/);
 assert.throws(()=>D.apply(b,delta,expected),/full_snapshot_required/);
 assert.throws(()=>D.apply(null,D.encode(null,b),{code:b.code,me:1}),/full_snapshot_required/);
 const presence=structuredClone(a);presence.members[1].presence='away';
 const p=D.encode(a,presence,hash);assert.notEqual(p.kind,'unchanged');assert.deepEqual(D.apply(a,p,expected),D.snapshot(presence));
 const removal=structuredClone(b);removal.game.publicMatch=true;removal.game.deadline={at:100};
 const removed=D.encode(removal,b,D.digest(D.snapshot(removal)));assert.deepEqual(D.apply(removal,removed,expected),D.snapshot(b));
 const leaked=structuredClone(b);leaked.game.players[1].hand=[card(999)];assert.throws(()=>D.encode(a,leaked,hash),/private_projection/);
 const blind=structuredClone(b);blind.game.players[1].blindSlots=[0];assert.throws(()=>D.encode(a,blind,hash),/private_projection/);
 const other=structuredClone(b);other.code='ABCDEFGJ';assert.equal(D.encode(a,other,hash).kind,'full');
 assert.throws(()=>D.apply(a,D.encode(null,other),expected),/full_snapshot_required/);
 const tiny={ok:true,code:a.code,me:0,revision:0,game:{players:[{seat:0}]}},tinyNext={...tiny,revision:1};
 assert.equal(D.encode(tiny,tinyNext,D.digest(D.snapshot(tiny))).kind,'full','a larger patch must fall back to full');
 const raw=structuredClone(b);raw.game.stock=[card(888)];assert.throws(()=>D.encode(a,raw,hash),/unexpected_projection/);
 const tampered=structuredClone(delta);tampered.game.set.turn=3;assert.throws(()=>D.apply(a,tampered,expected),/full_snapshot_required/);
 const poisoned=structuredClone(delta);poisoned.game.set=JSON.parse('{"__proto__":{"polluted":true}}');assert.throws(()=>D.apply(a,poisoned,expected),/invalid_delta_key/);assert.equal({}.polluted,undefined);
 const changed=fixture(0);changed.revision=7;changed.game.pile=Array.from({length:40},(_,i)=>card(100+i,10));changed.game.events=[];
 let prev=a,totalFull=0,totalWire=0,counts={full:0,delta:0,unchanged:0};
 const compression={legacy:{raw:0,gzip:0,brotli:0},full:{raw:0,gzip:0,brotli:0},adaptive:{raw:0,gzip:0,brotli:0}};
 function measure(name,value){const data=Buffer.from(JSON.stringify(value));compression[name].raw+=data.length;compression[name].gzip+=gzipSync(data).length;compression[name].brotli+=brotliCompressSync(data).length;}
 for(const next of [b,{...b,members:presence.members},removal,changed,changed]){const e=D.encode(prev,next,D.digest(D.snapshot(prev)));const result=D.apply(prev,e,expected);assert.deepEqual(result,D.snapshot(next));totalFull+=D.bytes(D.encode(null,next));totalWire+=D.bytes(e);counts[e.kind]++;measure('legacy',next);measure('full',D.encode(null,next));measure('adaptive',e);prev=next;}
 console.log(JSON.stringify({kind:'synthetic seat projection experiment',fullEnvelopeBytes:totalFull,adaptiveEnvelopeBytes:totalWire,counts,compression,reductionPercent:Math.round((1-totalWire/totalFull)*1000)/10}));
 console.log('PASS seat delta round-trip, privacy, revision and digest fallback, same-revision changes, removals and unsafe keys');
}
run();
