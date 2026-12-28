'use strict';
const crypto=require('node:crypto');
const ORIGIN='https://pileheads.com',PRIVACY=ORIGIN+'/privacy',VERSION='v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SQL=`SELECT database_id,privacy_reviewed,guest_profiles,accounts,round_history,private_history,progression,quick_play,pilot_accounts,
 COALESCE(to_jsonb(pileheads_product_settings)->'admin_email_hashes','[]'::jsonb) AS admin_email_hashes,
 COALESCE(to_jsonb(pileheads_product_settings)->>'owner_redemption'='true',false) AS owner_redemption,
 (to_regclass('public.pileheads_owner_codes') IS NOT NULL) AS owner_redemption_ready,
 COALESCE(to_jsonb(pileheads_product_settings)->>'player_cards'='true',false) AS player_cards,
 (to_regclass('public.pileheads_player_cards') IS NOT NULL) AS player_cards_ready,
 COALESCE(to_jsonb(pileheads_product_settings)->>'smart_tables'='true',false) AS smart_tables,
 (to_regclass('public.pileheads_table_daily') IS NOT NULL AND to_regprocedure('public.pileheads_open_table(text,smallint,jsonb,smallint,text,text,uuid,text,smallint,boolean)') IS NOT NULL AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pilehead_rooms') AND attname='smart_open' AND NOT attisdropped) AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pilehead_members') AND attname='quick_account_id' AND NOT attisdropped)) AS smart_tables_ready,
 COALESCE(to_jsonb(pileheads_product_settings)->>'clubs'='true',false) AS clubs,
 (to_regprocedure('public.pileheads_club_action(text,text,uuid,text)') IS NOT NULL AND to_regclass('public.pileheads_clubs') IS NOT NULL AND to_regclass('public.pileheads_club_members') IS NOT NULL AND to_regclass('public.pileheads_match_blocks') IS NOT NULL) AS clubs_ready,
 COALESCE(to_jsonb(pileheads_product_settings)->>'friends'='true',false) AS friends,
 COALESCE(to_jsonb(pileheads_product_settings)->>'rivalries'='true',false) AS rivalries,
 COALESCE(to_jsonb(pileheads_product_settings)->>'rivalry_extended'='true',false) AS rivalry_extended,
 COALESCE(to_jsonb(pileheads_product_settings)->>'friendship_rivalries'='true',false) AS friendship_rivalries,
 (to_regclass('public.pileheads_table_friend_requests') IS NOT NULL AND to_regprocedure('public.pileheads_table_friend_action(text,text,text,text,integer,integer)') IS NOT NULL) AS table_friends_ready,
 EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_table_friend_requests') AND attname='declined' AND NOT attisdropped) AS public_table_friends_ready,
 (to_regclass('public.pileheads_friend_stats_invites') IS NOT NULL AND to_regprocedure('public.pileheads_friend_stats_action(text,text,text)') IS NOT NULL AND to_regprocedure('public.pileheads_friend_stats_account(text)') IS NOT NULL AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.pileheads_round_receipts') AND tgname='pileheads_capture_friendship_round' AND tgenabled='O') AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.pileheads_match_blocks') AND tgname='pileheads_remove_blocked_friendship' AND tgenabled='O') AND (SELECT count(*) FROM pg_attribute WHERE attrelid=to_regclass('public.pilehead_members') AND attname IN ('rivalry_account_id','rivalry_room_instance_id','rivalry_bound_at') AND NOT attisdropped)=3 AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_friendships') AND attname='stats_since' AND NOT attisdropped)) AS friendship_rivalries_ready,
 (to_regprocedure('public.pileheads_rivalry_extended_action(text,text,uuid,text,text,integer)') IS NOT NULL AND to_regclass('public.pileheads_rivalry_extended_consent') IS NOT NULL AND to_regclass('public.pileheads_rivalry_encounters') IS NOT NULL AND to_regclass('public.pileheads_rivalry_challenges') IS NOT NULL AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.pileheads_player_rounds') AND tgname='pileheads_capture_rivalry' AND tgenabled='O') AND EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public.pileheads_match_blocks') AND tgname='pileheads_revoke_blocked_rivalry' AND tgenabled='O')) AS rivalry_extended_ready,
 (to_regprocedure('public.pileheads_rivalry_action(text,text,uuid)') IS NOT NULL AND to_regclass('public.pileheads_rivalry_consents') IS NOT NULL AND to_regclass('public.pileheads_match_blocks') IS NOT NULL) AS rivalries_ready,
 (to_regclass('public.pileheads_friendships') IS NOT NULL AND to_regclass('public.pileheads_friend_invites') IS NOT NULL) AS friends_ready,
 COALESCE(to_jsonb(pileheads_product_settings)->>'public_quick_play'='true',false) AS public_quick_play,
 COALESCE(to_jsonb(pileheads_product_settings)->>'moderation'='true',false) AS moderation,
 (to_regclass('public.pileheads_match_reports') IS NOT NULL AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_match_blocks') AND attname='block_id' AND NOT attisdropped) AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_match_blocks') AND attname='created_at' AND NOT attisdropped)) AS moderation_ready,
 (to_regclass('public.pileheads_guest_profiles') IS NOT NULL AND to_regclass('public.pileheads_profile_quota') IS NOT NULL) AS player_ready,
 (to_regclass('public.pileheads_accounts') IS NOT NULL AND to_regclass('public.pileheads_account_sessions') IS NOT NULL) AS account_ready,
 (to_regclass('public.pileheads_round_receipts') IS NOT NULL) AS receipts_ready,
 (to_regclass('public.pileheads_round_consents') IS NOT NULL AND to_regclass('public.pileheads_player_rounds') IS NOT NULL) AS history_ready,
 (to_regclass('public.pileheads_player_progression') IS NOT NULL AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_round_consents') AND attname='progression_opt_in' AND NOT attisdropped)) AS progression_ready,
 (to_regclass('public.pileheads_queue_tickets') IS NOT NULL AND to_regclass('public.pileheads_match_blocks') IS NOT NULL AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_match_offers') AND attname='room_code' AND NOT attisdropped) AND EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('public.pileheads_match_offers') AND attname='seat_key_version' AND NOT attisdropped)) AS matchmaking_ready
 FROM public.pileheads_product_settings WHERE singleton=true`;
const managed=e=>e.VERCEL_ENV==='production';
function emailHash(email){return typeof email==='string'?crypto.createHash('sha256').update(email.trim().toLowerCase(),'utf8').digest('hex'):null}
function deriveSeatKey(secret){if(typeof secret!=='string'||secret.length<32)return null;return Buffer.from(crypto.hkdfSync('sha256',Buffer.from(secret),Buffer.from('pileheads-runtime-v1'),Buffer.from('quick-play-seat-signing-v1'),32)).toString('base64url')}
function disabledEnv(e){
 // Deliberately reconstruct, never inherit stale operational flags in production.
 return {VERCEL_ENV:e.VERCEL_ENV,PILEHEAD_DATABASE_URL:e.PILEHEAD_DATABASE_URL,PILEHEAD_PLAYER_DATABASE_URL:e.PILEHEAD_PLAYER_DATABASE_URL,PILEHEAD_GOOGLE_CLIENT_ID:e.PILEHEAD_GOOGLE_CLIENT_ID,PILEHEAD_GOOGLE_CLIENT_SECRET:e.PILEHEAD_GOOGLE_CLIENT_SECRET,PILEHEAD_ACCOUNT_FLOW_SECRET:e.PILEHEAD_ACCOUNT_FLOW_SECRET,PILEHEAD_PLAYER_ORIGIN:ORIGIN};
}
function effective(e,room,player){
 const out=disabledEnv(e),flag=(k,on)=>{if(on)out[k]='1'};
 if(!room||!player||!UUID.test(room.database_id||'')||room.database_id!==player.database_id)return out;
 // Both separately authenticated runtime connections must observe the same schema.
 const ready=k=>room[k]===true&&player[k]===true;
 const on=k=>room[k]===true&&player[k]===true;
 const privacy=on('privacy_reviewed');
 if(privacy)out.PILEHEAD_PLAYER_PRIVACY_URL=PRIVACY;
 const profile=ready('player_ready'),account=profile&&ready('account_ready');
 const receipts=ready('receipts_ready'),history=account&&receipts&&ready('history_ready'),progress=history&&ready('progression_ready');
 const allow=Array.isArray(room.pilot_accounts)&&Array.isArray(player.pilot_accounts)&&room.pilot_accounts.length<=50&&room.pilot_accounts.every(x=>typeof x==='string'&&UUID.test(x))&&JSON.stringify(room.pilot_accounts)===JSON.stringify(player.pilot_accounts)?room.pilot_accounts:[];
 const oauth=Boolean(out.PILEHEAD_GOOGLE_CLIENT_ID&&out.PILEHEAD_GOOGLE_CLIENT_SECRET&&deriveSeatKey(out.PILEHEAD_ACCOUNT_FLOW_SECRET));
 const accountOn=account&&privacy&&on('accounts')&&oauth;
 const hashes=room.admin_email_hashes;
 if(accountOn&&Array.isArray(hashes)&&hashes.length<=20&&hashes.every(h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h))&&JSON.stringify(hashes)===JSON.stringify(player.admin_email_hashes))out.PILEHEAD_ADMIN_EMAIL_HASHES=hashes;
 flag('PILEHEAD_PLAYER_SCHEMA_READY',profile);flag('PILEHEAD_ACCOUNT_SCHEMA_READY',account);
 flag('PILEHEAD_HISTORY_SHARED_DATABASE_READY',history||ready('matchmaking_ready'));
 flag('PILEHEAD_ROUND_HISTORY_SCHEMA_READY',receipts);flag('PILEHEAD_PRIVATE_HISTORY_SCHEMA_READY',history);flag('PILEHEAD_PROGRESSION_SCHEMA_READY',progress);
 flag('PILEHEAD_PLAYER_ENABLED',profile&&privacy&&on('guest_profiles'));
 flag('PILEHEAD_OWNER_REDEMPTION_SCHEMA_READY',ready('owner_redemption_ready'));
 flag('PILEHEAD_OWNER_REDEMPTION_ENABLED',accountOn&&ready('owner_redemption_ready')&&on('owner_redemption'));
 flag('PILEHEAD_PLAYER_CARD_SCHEMA_READY',ready('player_cards_ready'));
 flag('PILEHEAD_PLAYER_CARD_ENABLED',accountOn&&ready('player_cards_ready')&&on('player_cards'));
 // Guests may play, exactly like private rooms; no account feature is implied.
 flag('PILEHEAD_SMART_TABLES_SCHEMA_READY',ready('smart_tables_ready'));
 flag('PILEHEAD_SMART_TABLES_ENABLED',ready('smart_tables_ready')&&on('smart_tables'));
 flag('PILEHEAD_CLUBS_SCHEMA_READY',ready('clubs_ready'));
 flag('PILEHEAD_CLUBS_ENABLED',accountOn&&ready('clubs_ready')&&on('clubs'));
 flag('PILEHEAD_FRIENDS_SCHEMA_READY',ready('friends_ready'));
 flag('PILEHEAD_FRIENDS_ENABLED',accountOn&&ready('friends_ready')&&on('friends'));
 flag('PILEHEAD_ACCOUNT_ENABLED',accountOn);flag('PILEHEAD_ACCOUNT_OPEN_REGISTRATION',accountOn);
 const receiptOn=receipts&&privacy&&on('round_history'),historyOn=history&&accountOn&&receiptOn&&on('private_history');
 flag('PILEHEAD_RIVALRIES_SCHEMA_READY',history&&ready('friends_ready')&&ready('rivalries_ready'));
 flag('PILEHEAD_RIVALRIES_ENABLED',historyOn&&ready('friends_ready')&&on('friends')&&ready('rivalries_ready')&&on('rivalries'));
 const extendedReady=history&&ready('friends_ready')&&ready('rivalries_ready')&&ready('rivalry_extended_ready');
 flag('PILEHEAD_RIVALRY_EXTENDED_SCHEMA_READY',extendedReady);
 flag('PILEHEAD_RIVALRY_EXTENDED_ENABLED',extendedReady&&historyOn&&on('friends')&&on('rivalries')&&on('rivalry_extended'));
 const friendshipReady=extendedReady&&ready('friendship_rivalries_ready');
 flag('PILEHEAD_FRIENDSHIP_RIVALRIES_SCHEMA_READY',friendshipReady);
 flag('PILEHEAD_FRIENDSHIP_RIVALRIES_ENABLED',friendshipReady&&historyOn&&on('friends')&&on('rivalries')&&on('rivalry_extended')&&on('friendship_rivalries'));
 flag('PILEHEAD_TABLE_FRIENDS_SCHEMA_READY',friendshipReady&&ready('table_friends_ready'));
 flag('PILEHEAD_TABLE_FRIENDS_ENABLED',friendshipReady&&historyOn&&on('friends')&&on('rivalries')&&on('rivalry_extended')&&on('friendship_rivalries')&&ready('table_friends_ready'));
 flag('PILEHEAD_ROUND_HISTORY_ENABLED',receiptOn);flag('PILEHEAD_PRIVATE_HISTORY_ENABLED',historyOn);flag('PILEHEAD_PROGRESSION_ENABLED',progress&&historyOn&&on('progression'));
 flag('PILEHEAD_PUBLIC_TABLE_FRIENDS_ENABLED',friendshipReady&&historyOn&&on('friends')&&on('rivalries')&&on('rivalry_extended')&&on('friendship_rivalries')&&ready('table_friends_ready')&&ready('public_table_friends_ready')&&ready('matchmaking_ready'));
 flag('PILEHEAD_MATCHMAKING_SCHEMA_READY',ready('matchmaking_ready'));
 const publicQueue=on('public_quick_play')&&ready('moderation_ready')&&on('moderation');
 const pilotQueue=on('quick_play')&&allow.length>0;
 if(accountOn&&ready('matchmaking_ready')&&(publicQueue||pilotQueue)){
  flag('PILEHEAD_MATCHMAKING_PUBLIC_ENABLED',publicQueue);
  out.PILEHEAD_MATCHMAKING_LIVE_PILOT_ENABLED='1';
  flag('PILEHEAD_MATCHMAKING_MODERATION_SCHEMA_READY',ready('moderation_ready'));
  flag('PILEHEAD_MATCHMAKING_MODERATION_ENABLED',ready('moderation_ready')&&on('moderation'));
  out.PILEHEAD_MATCHMAKING_PREVIEW_ORIGIN=ORIGIN;out.PILEHEAD_MATCHMAKING_PREVIEW_ACCOUNTS=allow.join(',');
  out.PILEHEAD_MATCHMAKING_SEAT_KEYS=JSON.stringify({[VERSION]:deriveSeatKey(out.PILEHEAD_ACCOUNT_FLOW_SECRET)});out.PILEHEAD_MATCHMAKING_SEAT_KEY_VERSION=VERSION;
 }
 return out;
}
// Diagnostics are restricted to fixed categories. Never log a URL, exception
// message, stack, database identifier, credential, email or request header.
function errorCategory(error){
 const code=error?.code||error?.sourceError?.code||error?.cause?.code;
 if(code==='PILEHEAD_INVALID_DB_URL')return 'invalid_connection_string';
 if(['ENOTFOUND','EAI_AGAIN'].includes(code))return 'dns';
 if(['ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT','ABORT_ERR'].includes(code)||error?.name==='TimeoutError')return 'timeout';
 if(['ECONNREFUSED','ECONNRESET','EHOSTUNREACH','ENETUNREACH'].includes(code))return 'network';
 if(code==='28P01'||code==='28000')return 'authentication';
 if(code==='42501')return 'permission';
 if(code==='42P01'||code==='42703')return 'schema';
 if(code==='3D000')return 'database';
 if(code==='57014')return 'timeout';
 // Inspect messages internally, returning fixed categories only; never log raw errors.
 const message=typeof error?.message==='string'?error.message:'';
 if(/password authentication failed|invalid password|authentication failed/i.test(message))return 'authentication';
 if(/invalid connection string|invalid url|connection string.*postgres/i.test(message))return 'invalid_connection_string';
 if(/endpoint.*(disabled|not found|does not exist)|project.*(disabled|not found)/i.test(message))return 'endpoint_unavailable';
 if(/fetch failed|error connecting to database/i.test(message))return 'http_transport';
 return 'connection_or_query';
}
function createLoader({env=process.env,roomQuery,playerQuery,now=Date.now,ttl=3000,report=()=>{}}={}){
 let cached=null,expires=0,pending=null,lastReport=null;
 function note(reason){
  if(reason===lastReport)return;
  lastReport=reason;
  try{report(reason)}catch{} // Diagnostics cannot affect gameplay.
 }
 return async function load(){
  if(!managed(env)){
   if(env.NODE_ENV==='production'&&!env.VERCEL_ENV)note('deployment_environment_missing');
   return env;
  }
  if(!env.PILEHEAD_DATABASE_URL||!env.PILEHEAD_PLAYER_DATABASE_URL){
   note(!env.PILEHEAD_DATABASE_URL?'room_url_missing':'player_url_missing');
   return disabledEnv(env);
  }
  if(cached&&now()<expires)return cached;
  if(pending)return pending;
  pending=(async()=>{
   try{
    const [r,p]=await Promise.allSettled([Promise.resolve().then(()=>roomQuery(SQL,[])),Promise.resolve().then(()=>playerQuery(SQL,[]))]);
    if(r.status==='rejected'||p.status==='rejected'){
     note(r.status==='rejected'?'room_'+errorCategory(r.reason):'player_'+errorCategory(p.reason));
     cached=disabledEnv(env);
    }else{
     const room=r.value[0],player=p.value[0];
     if(!room||!player)note('settings_row_missing');
     else if(!UUID.test(room.database_id||'')||room.database_id!==player.database_id)note('database_mismatch');
     cached=effective(env,room,player);
     if(room&&player&&room.database_id===player.database_id){
      if(cached.PILEHEAD_ACCOUNT_SCHEMA_READY!=='1')note('account_schema_not_ready');
      else if(!env.PILEHEAD_GOOGLE_CLIENT_ID||!env.PILEHEAD_GOOGLE_CLIENT_SECRET||!deriveSeatKey(env.PILEHEAD_ACCOUNT_FLOW_SECRET))note('oauth_credentials_missing');
      else note('ready');
     }
    }
   }catch{note('unexpected_configuration_failure');cached=disabledEnv(env)}
   expires=now()+ttl;return cached;
  })();
  try{return await pending}finally{pending=null}
 };
}

let roomDb,playerDb;
function connectionString(value){
 try{
  if(typeof value!=='string'||value!==value.trim()||/[\r\n]/.test(value))throw Error();
  const parsed=new URL(value);
  if(!['postgres:','postgresql:'].includes(parsed.protocol)||!parsed.hostname||!parsed.username||!parsed.password||parsed.pathname.length<2||parsed.hash)throw Error();
  return value;
 }catch{throw Object.assign(Error('Invalid database connection string'),{code:'PILEHEAD_INVALID_DB_URL'})}
}
const query=(kind,sql,args)=>{
 const neon=require('@neondatabase/serverless').neon;
 if(kind==='room'){roomDb??=neon(connectionString(process.env.PILEHEAD_DATABASE_URL));return roomDb.query(sql,args)}
 playerDb??=neon(connectionString(process.env.PILEHEAD_PLAYER_DATABASE_URL));return playerDb.query(sql,args);
};
const load=createLoader({roomQuery:(s,a)=>query('room',s,a),playerQuery:(s,a)=>query('player',s,a),report:reason=>{
 const message=JSON.stringify({event:'pileheads_runtime_readiness',reason});
 if(reason==='ready')console.info(message);else console.warn(message);
}});
module.exports={SQL,ORIGIN,PRIVACY,managed,emailHash,deriveSeatKey,effective,createLoader,connectionString,load};
