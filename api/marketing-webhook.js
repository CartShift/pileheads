"use strict";
const P=require("../scripts/marketing-provider.cjs");
const H=require("../scripts/marketing-http.cjs");
const {applyWebhook}=require("../scripts/marketing-webhook.cjs");
function createHandler({env=process.env,db=H.query,read=H.rawBody,now=Date.now}={}){
 return async function(req,res){
  H.headers(res);const send=(status)=>res.status(status).json({ok:status===200});
  if(!P.schemaReady(env)||!env.PILEHEAD_MARKETING_WEBHOOK_SECRET)return send(404);
  if(req.method!=="POST")return send(405);
  let raw,event;
  try{raw=await read(req,65536);if(!P.verifyWebhook(raw,req.headers,env.PILEHEAD_MARKETING_WEBHOOK_SECRET,now()))return send(400);event=JSON.parse(raw.toString("utf8"));}catch{return send(400);}
  try{return send((await applyWebhook(db,env,event,req.headers["svix-id"])).status);}catch{return send(503);}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
module.exports.config={api:{bodyParser:false}};
