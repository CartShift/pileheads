'use strict';
// Casual card saved by explicit choice. Counts come from the browser: never use
// them for ranking, matchmaking, rewards of value or account XP.
const {digest}=require('./account-store.cjs');
const TROPHIES=['first-out','snap','slam','burn','counter','clean-win'];
const PORTRAITS=['ten','three','cool','explorer'];
const TITLES=['rookie',...TROPHIES,'student','tactician','master'];
const FIELDS=['firsts','portrait','rounds','stamps','title','trophies'];
const whole=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
function validCard(c){
 return !!c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).sort().join()===FIELDS.join()&&
  whole(c.rounds,100000)&&whole(c.firsts,c.rounds)&&whole(c.stamps,9)&&
  Array.isArray(c.trophies)&&c.trophies.length<=TROPHIES.length&&new Set(c.trophies).size===c.trophies.length&&c.trophies.every(t=>TROPHIES.includes(t))&&
  (c.portrait===null||PORTRAITS.includes(c.portrait))&&(c.title===null||TITLES.includes(c.title));
}
function validAction(b){
 const n=Object.keys(b).length;
 if(b.action==='card_status')return n===1;
 if(b.action==='card_sync')return n===2&&validCard(b.card);
 if(b.action==='card_save')return n===3&&b.confirm===true&&validCard(b.card);
 return false;
}
function configured(e=process.env){return e.PILEHEAD_PLAYER_CARD_SCHEMA_READY==='1'}
function enabled(e=process.env){return configured(e)&&e.PILEHEAD_PLAYER_CARD_ENABLED==='1'}
const COLUMNS='rounds,firsts,stamps,trophies,portrait,title';
const RETURNING=COLUMNS.split(',').map(c=>'p.'+c).join(',');
const OWNER='SELECT account_id FROM pileheads_account_sessions WHERE token_hash=$1 AND expires_at>now()';
// Counts only grow and trophies only accumulate, so repeats and races are harmless.
const grow=n=>`rounds=GREATEST(p.rounds,${n}.rounds),firsts=GREATEST(p.firsts,${n}.firsts),stamps=GREATEST(p.stamps,${n}.stamps),
 trophies=ARRAY(SELECT DISTINCT t FROM unnest(p.trophies||${n}.trophies) t ORDER BY t),portrait=${n}.portrait,title=${n}.title,updated_at=now()`;
const INPUT='$2::integer AS rounds,$3::integer AS firsts,$4::smallint AS stamps,$5::text[] AS trophies,$6::text AS portrait,$7::text AS title';
const SQL={
 status:`SELECT ${RETURNING} FROM pileheads_player_cards p JOIN (${OWNER}) s ON s.account_id=p.account_id`,
 sync:`UPDATE pileheads_player_cards p SET ${grow('i')} FROM (${OWNER}) s,(SELECT ${INPUT}) i WHERE p.account_id=s.account_id RETURNING ${RETURNING}`,
 save:`INSERT INTO pileheads_player_cards AS p(account_id,${COLUMNS}) SELECT s.account_id,i.* FROM (${OWNER}) s,(SELECT ${INPUT}) i
 ON CONFLICT(account_id) DO UPDATE SET ${grow('EXCLUDED')} RETURNING ${RETURNING}`
};
function publicCard(row){
 const card={rounds:row.rounds,firsts:row.firsts,stamps:row.stamps,trophies:row.trophies,portrait:row.portrait,title:row.title};
 if(!validCard(card))throw Error('invalid player card');
 return card;
}
function createPlayerCards(query){return async(raw,b)=>{
 const key=digest(raw);if(!key||!validAction(b))return {saved:false,card:null};
 const c=b.card,args=c?[key,c.rounds,c.firsts,c.stamps,c.trophies,c.portrait,c.title]:[key];
 const [row]=await query(SQL[b.action.slice(5)],args);
 return row?{saved:true,card:publicCard(row)}:{saved:false,card:null};
}}
module.exports={SQL,TROPHIES,PORTRAITS,TITLES,validCard,validAction,configured,enabled,createPlayerCards};
