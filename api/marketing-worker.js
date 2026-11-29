"use strict";
const crypto=require("node:crypto");
const P=require("../scripts/marketing-provider.cjs");
const H=require("../scripts/marketing-http.cjs");
const {dispatchOne}=require("../scripts/marketing-dispatch.cjs");
function authorized(header,secret){
 if(typeof header!=="string"||typeof secret!=="string"||secret.length<32)return false;
 return crypto.timingSafeEqual(Buffer.from(P.hash(header)),Buffer.from(P.hash("Bearer "+secret)));
}
function createHandler({env=process.env,db=H.query,worker=dispatchOne}={}){
 return async function(req,res){
  H.headers(res);const send=(s,b)=>res.status(s).json(b);
  if(env.PILEHEAD_MARKETING_SCHEDULER_ENABLED!=="1"||!P.emailConfigured(env))return send(404,{ok:false,error:"disabled"});
  if(req.method!=="GET")return send(405,{ok:false,error:"method"});
  if(!authorized(req.headers.authorization,env.CRON_SECRET))return send(401,{ok:false,error:"unauthorized"});
  try{const r=await worker(db,env);return send(r.status,r.body);}catch{return send(503,{ok:false,error:"unavailable"});}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
