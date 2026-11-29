"use strict";
const P=require("../scripts/marketing-provider.cjs");
const H=require("../scripts/marketing-http.cjs");
const {removeByToken}=require("../scripts/marketing-dispatch.cjs");
function createHandler({env=process.env,db=H.query,read=H.rawBody}={}){
 return async function(req,res){
  H.headers(res);const send=(status)=>res.status(status).json({ok:status===200});
  // Independent of live-send flags. GET never mutates; RFC 8058 one-click
  // clients send the form POST without a same-origin browser requirement.
  if(req.method!=="POST")return send(405);
  if(!P.schemaReady(env))return send(503);
  let token;
  try{
   const url=new URL(req.url,P.ORIGIN);
   const values=url.searchParams.getAll("token");
   if(values.length!==1||[...url.searchParams.keys()].length!==1||!P.token(values[0]))return send(400);token=values[0];
   if(String(req.headers["content-type"]||"").split(";")[0].trim()!=="application/x-www-form-urlencoded")return send(415);
   const form=new URLSearchParams((await read(req,512)).toString("utf8"));
   if(form.size!==1||form.get("List-Unsubscribe")!=="One-Click")return send(400);
  }catch{return send(400);}
  try{await removeByToken(db,token);return send(200);}catch{return send(503);}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
module.exports.config={api:{bodyParser:false}};
