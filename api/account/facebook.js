'use strict';
const Runtime=require('../../scripts/runtime-config.cjs');
const Account=require('../../scripts/account-api.cjs');
const Facebook=require('../../scripts/facebook-connect.cjs');
let db;
const allow=require('../player.js').limiter(90);
module.exports=async(req,res)=>{
 if(!allow()){res.statusCode=429;return res.end()}
 const account=Account.configuration(await Runtime.load());
 return Facebook.handler({c:Facebook.config(process.env,account),query:(sql,args)=>{db??=require('@neondatabase/serverless').neon(process.env.PILEHEAD_PLAYER_DATABASE_URL);return db.query(sql,args)}})(req,res);
};
