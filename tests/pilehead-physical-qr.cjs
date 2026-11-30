"use strict";
const assert=require("node:assert/strict");
const qr=require("../apps/web/lib/qr-links.cjs");
const ga=require("../apps/web/lib/ga4-core.cjs");
const growth=require("../apps/web/lib/growth-attribution.cjs");
const owner=require("../scripts/owner-redemption.cjs");
const {validAction}=require("../scripts/account-api.cjs");
for(const [key,item] of Object.entries(qr.QR)){
 assert.equal(qr.publicUrl(key),"https://pileheads.com"+item.path);
 assert.equal(ga.pageFor(item.path,"?code=SECRET&utm_source=private").page_location,"https://pileheads.com"+item.path+"?utm_source="+item.source+"&utm_medium=qr&utm_campaign=physical_launch");
 const u=new URL(qr.playLink(key),"https://pileheads.com");assert.equal(u.pathname,"/play");
 const a=growth.attributionFromSearch(u.search);assert.deepEqual(a,{source:item.source,medium:'qr',campaign:'physical_launch'});assert.equal(growth.legacyAttribution(a).source,item.legacy);
}
assert.equal(ga.pageFor("/redeem","?code=SECRET"),null);
assert.deepEqual(growth.attribution({source:"packaging_qr",medium:"email",campaign:"launch"}),{source:null,medium:null,campaign:"launch"});
assert.ok(!require("../scripts/marketing-attribution.cjs").validCampaignAttribution({workflow:"social_post",source:"packaging_qr",medium:"qr",campaign:"physical_launch"}));
assert.throws(()=>qr.playLink("constructor"));
const code=owner.generate();assert.match(code,/^[A-F0-9]{4}(?:-[A-F0-9]{4}){7}$/);
assert.equal(owner.hashCode(code),owner.hashCode(code.replace(/-/g,"").toLowerCase()));
assert.equal(owner.hashCode("bad"),null);
assert.ok(validAction({action:"redeem_owner",code}));
assert.ok(!validAction({action:"redeem_owner",code,accountId:"fake"}));
assert.ok(validAction({action:"redemption_status"}));
assert.ok(!validAction({action:"redemption_status",code}));
(async()=>{
 const calls=[];const service=owner.createRedemption(async(sql,args)=>{calls.push({sql,args});return sql===owner.SQL.status?[{owned:true}]:[{claimed_at:"today"}]});
 const raw=require("node:crypto").randomBytes(32).toString("base64url");
 assert.equal(await service.claim(raw,code),true);
 assert.equal(await service.status(raw),true);
 assert.equal(await service.claim(raw,"bad"),false);
 assert.equal(calls.length,2);
 assert.ok(!JSON.stringify(calls).includes(code));
 assert.ok(!JSON.stringify(calls).includes(raw));
 assert.match(owner.SQL.claim,/claimed_at IS NULL OR c.claimed_by=s.account_id/);
 console.log("Physical QR routes, sanitized attribution and owner-code contracts passed");
})().catch(e=>{console.error(e);process.exitCode=1});
