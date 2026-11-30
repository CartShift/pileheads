'use strict';
const crypto=require('node:crypto');
function normalize(value){
 if(typeof value!=='string')return null;
 const v=value.trim().toUpperCase();
 if(!/^(?:[0-9A-F]{32}|[0-9A-F]{4}(?:-[0-9A-F]{4}){7})$/.test(v))return null;
 return v.replace(/-/g,'');
}
function hashCode(value){const normalized=normalize(value);return normalized?crypto.createHash('sha256').update(normalized,'ascii').digest('hex'):null}
function generate(){return crypto.randomBytes(16).toString('hex').toUpperCase().match(/.{4}/g).join('-')}
const SQL={
 status:`SELECT EXISTS(SELECT 1 FROM public.pileheads_owner_codes c JOIN public.pileheads_account_sessions s ON s.account_id=c.claimed_by WHERE s.token_hash=$1 AND s.expires_at>now() AND c.claimed_at IS NOT NULL AND c.revoked_at IS NULL) AS owned`,
 claim:`UPDATE public.pileheads_owner_codes c SET claimed_by=s.account_id,claimed_at=COALESCE(c.claimed_at,now()) FROM public.pileheads_account_sessions s WHERE s.token_hash=$1 AND s.expires_at>now() AND c.code_hash=$2 AND c.revoked_at IS NULL AND (c.claimed_at IS NULL OR c.claimed_by=s.account_id) RETURNING c.claimed_at`
};
function createRedemption(query){
 const digest=require('./account-store.cjs').digest;
 return {
  async status(raw){const key=digest(raw);return key?Boolean((await query(SQL.status,[key]))[0]?.owned):false},
  async claim(raw,code){const key=digest(raw),hash=hashCode(code);return Boolean(key&&hash&&(await query(SQL.claim,[key,hash])).length)}
 }
}
module.exports={normalize,hashCode,generate,SQL,createRedemption};
