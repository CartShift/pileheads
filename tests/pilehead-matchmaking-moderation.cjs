'use strict';
const assert=require('node:assert/strict');
const M=require('../scripts/matchmaking-moderation.cjs');
const offer='5c0c6815-e56b-4e6f-a6e3-000000000001',raw='a'.repeat(43);
(async()=>{
 const calls=[];let accepted=1;
 const m=M.createModeration(async(sql,args)=>{calls.push({sql,args});return [{accepted}]});
 assert.equal(await m.block('invalid',offer),false);
 assert.equal(await m.block(raw,'invalid'),false);
 assert.equal(await m.report(raw,offer,'free text'),false);
 assert.equal(calls.length,0);
 assert.equal(await m.block(raw,offer),true);
 assert.equal(await m.report(raw,offer,'harassment'),true);
 assert.deepEqual(calls.map(c=>c.sql),[M.SQL.block,M.SQL.report]);
 assert.equal(calls[0].args[0].length,64);assert.ok(!calls[0].args.includes(raw));
 assert.deepEqual(calls[1].args.slice(1),[offer,'harassment']);
 accepted=0;assert.equal(await m.block(raw,offer),false);
 for(const sql of [M.SQL.block,M.SQL.report]){
  assert.ok(sql.includes('FOR UPDATE OF q'));assert.ok(sql.includes('o.room_code IS NOT NULL'));
  assert.ok(sql.includes('s.token_hash=$1 AND s.expires_at>now()'));
  assert.ok(sql.includes('ON CONFLICT DO NOTHING'));
 }
 assert.ok(M.SQL.expireReports.includes('LIMIT 500'));
 const opaque='6c0c6815-e56b-4e6f-a6e3-000000000001';
 const managing=M.createModeration(async(sql,args)=>{
  if(sql===M.SQL.listBlocks){assert.equal(args[1],null);return Array.from({length:51},()=>({block_id:opaque,created_at:'2026-11-29T00:00:00Z',blocked_account_id:'private'}))}
  assert.equal(sql,M.SQL.unblock);return [{block_id:opaque}];
 });
 const page=await managing.listBlocks(raw);assert.equal(page.blocks.length,50);assert.equal(page.next,opaque);assert.deepEqual(Object.keys(page.blocks[0]).sort(),['createdAt','id']);
 assert.equal(await managing.unblock(raw,opaque),true);
 assert.equal(await managing.unblock(raw,'invalid'),false);
 console.log('PASS moderation foundation: current assignment only, derived rival, fixed reasons, no raw session token and bounded retention');
})().catch(e=>{console.error(e);process.exitCode=1});
