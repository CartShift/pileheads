'use strict';
const assert=require('node:assert/strict');
const {createAdmission}=require('../scripts/admission-control.cjs');
async function run(){
 const env={PILEHEAD_NEW_ROOM_CONCURRENCY:'2'},gate=createAdmission({env});
 let finish;const pending=new Promise(resolve=>{finish=resolve});
 const a=gate.run(()=>pending),b=gate.run(()=>pending);
 assert.equal(gate.inFlight,2);
 assert.deepEqual(await gate.run(()=>assert.fail('rejected work ran')),{admitted:false});
 env.PILEHEAD_NEW_ROOMS_PAUSED='1';finish('committed');
 assert.deepEqual(await a,{admitted:true,value:'committed'});await b;
 assert.equal(gate.inFlight,0);assert.equal(gate.acquire(),null);
 delete env.PILEHEAD_NEW_ROOMS_PAUSED;
 await assert.rejects(gate.run(()=>{throw Error('failure')}),/failure/);
 assert.equal(gate.inFlight,0);
 const release=gate.acquire();release();release();assert.equal(gate.inFlight,0);
 const defaultGate=createAdmission({env:{}});const releases=Array.from({length:250},()=>defaultGate.acquire());assert.ok(releases.every(Boolean));releases.forEach(fn=>fn());
 assert.equal(defaultGate.inFlight,0);
 console.log('PASS new-room concurrency, manual pause, in-flight preservation and failure release');
}
run().catch(e=>{console.error(e);process.exitCode=1});
