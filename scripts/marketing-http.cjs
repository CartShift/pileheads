"use strict";
let sql,lastUrl;
async function query(text,params){
 const url=process.env.PILEHEAD_GROWTH_DATABASE_URL;
 if(!sql||lastUrl!==url){sql=require("@neondatabase/serverless").neon(url);lastUrl=url;}
 return sql.query(text,params);
}
async function rawBody(req,limit){
 if(req.readableEnded||typeof req[Symbol.asyncIterator]!=="function")throw Error("raw_stream_unavailable");
 const chunks=[];let n=0;for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>limit)throw Error("too_large");chunks.push(b);}
 return Buffer.concat(chunks);
}
function headers(res){res.setHeader("Cache-Control","no-store");res.setHeader("Referrer-Policy","no-referrer");res.setHeader("X-Content-Type-Options","nosniff");}
module.exports={query,rawBody,headers};
