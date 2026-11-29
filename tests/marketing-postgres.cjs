"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto"),{spawn}=require("node:child_process");
const {RUN_SQL}=require("../scripts/marketing-operations.cjs");
const {QUEUE_SQL,CLAIM_SQL,PREPARE_SQL,SETTLE_SQL,CANCEL_SQL}=require("../scripts/marketing-dispatch.cjs");
const {SQL:REPORT_SQL}=require("../scripts/marketing-report.cjs");
const {SQL:ACQUISITION_SQL}=require("../scripts/marketing-acquisition.cjs");
const {COMPARE_SQL}=require("../scripts/marketing-planning.cjs");
const {applyWebhook}=require("../scripts/marketing-webhook.cjs");
const container=process.env.PG_TEST_CONTAINER;
assert.match(container||"",/^[a-f0-9]{12,64}$/,"disposable CI PostgreSQL required");
const role="pileheads_marketing_test_runtime";
const q=v=>v===null?"NULL":"'"+String(v).replaceAll("'","''")+"'";
const uuid=()=>crypto.randomUUID();
const bind=(sql,args)=>sql.replace(/\$(\d+)/g,(_,n)=>q(args[Number(n)-1]));
function psql(sql,asRuntime=false){
 return new Promise((resolve,reject)=>{
  const p=spawn("docker",["exec","-i",container,"psql","-X","-qAt","-F","\t","-v","ON_ERROR_STOP=1","-U","postgres","-d","postgres"]);
  let out="",err="";p.stdout.on("data",d=>out+=d);p.stderr.on("data",d=>err+=d);
  p.on("error",reject);p.on("close",c=>c===0?resolve(out.trim()):reject(Error(err||"PostgreSQL failed")));
  p.stdin.end((asRuntime?"SET ROLE "+role+";\n":"")+sql+";\n");
 });
}
const run=(sql,args=[])=>psql(bind(sql,args),true);
async function main(){
 for(const path of ["db/growth-v1.sql","db/growth-v2-funnel.sql","db/marketing-preview-v1.sql","db/marketing-delivery-v1.sql","db/marketing-planning-v1.sql"])await psql(fs.readFileSync(path,"utf8"));
 await psql("CREATE ROLE "+role+" NOLOGIN; GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA public TO "+role+"; GRANT DELETE ON pileheads_waitlist TO "+role);
 const emails=["a@example.invalid","b@example.invalid","old@example.invalid","pending@example.invalid","suppressed@example.invalid"];
 for(let i=0;i<emails.length;i++)await psql("INSERT INTO pileheads_waitlist(email,unsubscribe_hash,notice_version,expires_at,confirmed_at) VALUES("+[emails[i],crypto.randomBytes(32).toString("hex"),i===2?"old":"v1"].map(q).join(",")+",now()+interval '1 day',"+(i===3?"NULL":"now()")+")");
 await psql("INSERT INTO pileheads_marketing_suppression(email,reason) VALUES("+q(emails[4])+",'email.complained')");
 const a=uuid(),b=uuid(),old=uuid(),draft=uuid();
 for(const [id,state,notice] of [[a,"approved","v1"],[b,"approved","v1"],[old,"approved","old"],[draft,"draft","v1"]]){
  await psql("INSERT INTO pileheads_marketing_campaigns(id,workflow,title,content,source,medium,campaign,scheduled_for,state,approved_at) VALUES("+q(id)+",'deck_update','News','Prototype update','deck_updates','email','deck_update',now()-interval '1 minute',"+q(state)+","+(state==="approved"?"now()":"NULL")+")");
  await psql("INSERT INTO pileheads_marketing_preview_jobs(id,campaign_revision,workflow,notice_version,due_at) VALUES("+q(uuid())+","+q(id)+",'deck_update',"+q(notice)+",now()-interval '1 minute')");
 }
 const preview=await run(RUN_SQL,["v1"]);
 assert.equal(preview.split("\n").filter(x=>x.endsWith("\tcompleted")).length,2);
 assert.equal(preview.split("\n").filter(x=>x.endsWith("\tcancelled")).length,1);
 assert.equal(await run(QUEUE_SQL,[draft,"v1"]),"0");assert.equal(await run(QUEUE_SQL,[old,"v1"]),"0");
 const enqueued=await Promise.all([run(QUEUE_SQL,[a,"v1"]),run(QUEUE_SQL,[a,"v1"])]);
 assert.deepEqual(enqueued.sort(),["0","2"]);assert.equal(await run(QUEUE_SQL,[b,"v1"]),"2");
 const first=await Promise.all([run(CLAIM_SQL,["v1"]),run(CLAIM_SQL,["v1"])]);
 const claimed=first.filter(Boolean);
 for(let i=0;i<3;i++){const next=await run(CLAIM_SQL,["v1"]);if(next)claimed.push(next);}
 assert.equal(claimed.length,2);
 assert.equal(new Set(claimed).size,2);
 assert.equal(await run("SELECT count(DISTINCT email) FROM pileheads_marketing_deliveries WHERE state='sending'"),"2");
 assert.equal(await run(CLAIM_SQL,["v1"]),"");
 const hash=crypto.randomBytes(32).toString("hex"),accepted=uuid();
 const prepared=await run(PREPARE_SQL,[claimed[0],hash,"v1"]);
 assert.ok(prepared.includes("Prototype update"));
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_unsubscribe_tokens WHERE token_hash=$1",[hash]),"1");
 const email=prepared.split("\t")[1];assert.ok(emails.includes(email));
 assert.equal(await run(SETTLE_SQL,[claimed[0],"accepted",accepted]),claimed[0]);
 assert.equal(await run(SETTLE_SQL,[claimed[0],"accepted",uuid()]),"");
 const event={type:"email.complained",data:{from:"updates@pileheads.com",to:[email],email_id:accepted}};
 const webhookDb=async(sql,params)=>{
  const out=await run(sql,params);
  if(sql.includes("WITH matched")){const [m,s]=out.split("\t");return [{matched:m==="t",already_seen:s==="t"}];}
  return out?[{}]:[];
 };
 assert.equal((await applyWebhook(webhookDb,{PILEHEAD_MARKETING_FROM:"updates@pileheads.com"},event,"evt_fixture")).status,200);
 assert.equal((await applyWebhook(webhookDb,{PILEHEAD_MARKETING_FROM:"updates@pileheads.com"},event,"evt_fixture")).status,200);
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_suppression WHERE email=$1",[email]),"1");
 assert.equal(await run("SELECT count(*) FROM pileheads_waitlist WHERE email=$1",[email]),"0");
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_deliveries WHERE email=$1",[email]),"0");
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_unsubscribe_tokens WHERE email=$1",[email]),"0");
 const secondHash=crypto.randomBytes(32).toString("hex");
 const secondCampaign=await run("SELECT campaign_revision FROM pileheads_marketing_deliveries WHERE id=$1",[claimed[1]]);
 const secondPrepared=await run(PREPARE_SQL,[claimed[1],secondHash,"v1"]);
 assert.ok(secondPrepared.includes("Prototype update"));
 const secondEmail=secondPrepared.split("\t")[1];
 await run("UPDATE pileheads_marketing_campaigns SET state='archived' WHERE id=$1",[b]);
 await run(CANCEL_SQL,["v1"]);
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_deliveries WHERE campaign_revision=$1 AND state='queued'",[b]),"0");
 assert.equal((await run(REPORT_SQL,["v1"])).split("\n").length,2);
 const session=uuid();
 await run("INSERT INTO pileheads_funnel_sessions(id,token_hash,notice_version,source,medium,campaign,entry,play_opened,first_started,first_completed,room_joined) VALUES($1,$2,'v1','player_share','referral','playtest','invite',true,true,true,true)",[session,crypto.randomBytes(32).toString("hex")]);
 assert.equal((await run(ACQUISITION_SQL,["v1"])).split("\t").slice(0,3).join("/"),"player_share/referral/playtest");
 const today=await run("SELECT (now() AT TIME ZONE 'UTC')::date");
 const tomorrow=await run("SELECT (now() AT TIME ZONE 'UTC')::date+1");
 const experiment=uuid(),partner=uuid();
 await run("INSERT INTO pileheads_marketing_experiments(id,title,hypothesis,metric,source_a,source_b,starts_on,ends_on) VALUES($1,'Comparison','Test sources','completion_rate','player_share','community',$2,$3)",[experiment,today,tomorrow]);
 assert.equal((await run(COMPARE_SQL,["v1","player_share","community",today,tomorrow])).split("\t").slice(0,4).join("/"),"player_share/1/1/1");
 await assert.rejects(run("UPDATE pileheads_marketing_experiments SET source_b=source_a WHERE id=$1",[experiment]),/check constraint/i);
 await run("INSERT INTO pileheads_marketing_partners(id,brand,channel,next_action) VALUES($1,'Example brand','community','Review public content')",[partner]);
 assert.equal(await run("UPDATE pileheads_marketing_partners SET stage='reviewed' WHERE id=$1 AND stage='research' RETURNING stage",[partner]),"reviewed");
 assert.equal(await run("UPDATE pileheads_marketing_partners SET stage='active' WHERE id=$1 AND stage='research' RETURNING stage",[partner]),"");
 await psql("DELETE FROM pileheads_marketing_campaigns WHERE id="+q(secondCampaign));
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_unsubscribe_tokens WHERE token_hash=$1",[secondHash]),"1");
 await run("DELETE FROM pileheads_waitlist w USING pileheads_marketing_unsubscribe_tokens t WHERE t.token_hash=$1 AND t.email=w.email",[secondHash]);
 assert.equal(await run("SELECT count(*) FROM pileheads_waitlist WHERE email=$1",[secondEmail]),"0");
 assert.equal(await run("SELECT count(*) FROM pileheads_marketing_unsubscribe_tokens WHERE token_hash=$1",[secondHash]),"0");
 await assert.rejects(run("DELETE FROM pileheads_marketing_provider_events"),/permission denied/i);
 console.log("PASS isolated PostgreSQL marketing: preview, notice, duplicate queue, concurrent claim, frequency, webhook suppression, withdrawal and reporting");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
