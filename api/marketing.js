"use strict";
// A single Vercel function keeps the project within the Hobby function cap.
// Preserve raw request bodies for signature verification and RFC 8058.
const H=require("../scripts/marketing-http.cjs");
const webhook=require("../scripts/marketing-webhook-handler.cjs");
const unsubscribe=require("../scripts/marketing-unsubscribe-handler.cjs");
const worker=require("../scripts/marketing-worker-handler.cjs");
function createHandler(handlers={webhook,unsubscribe,worker}){
 return async function(req,res){
  H.headers(res);
  let p;try{p=new URL(req.url,"https://pileheads.com").searchParams;}catch{return res.status(400).json({ok:false,error:"invalid_url"});}
  const actions=p.getAll("action"),action=actions[0];
  if(actions.length!==1||!["webhook","unsubscribe","worker"].includes(action))return res.status(404).json({ok:false,error:"unknown_action"});
  if(action==="unsubscribe"?p.size!==2||p.getAll("token").length!==1:p.size!==1)return res.status(400).json({ok:false,error:"invalid_query"});
  return handlers[action](req,res);
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
module.exports.config={api:{bodyParser:false}};
