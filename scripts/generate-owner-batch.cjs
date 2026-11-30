'use strict';
// Offline only. Raw codes must never enter source control, telemetry, email or shared logs.
const fs=require('node:fs'),path=require('node:path');
const {generate,hashCode}=require('./owner-redemption.cjs');
const [batch,countArg,directory]=process.argv.slice(2);
const count=Number(countArg);
if(!/^[A-Za-z0-9_-]{1,48}$/.test(batch||'')||!Number.isInteger(count)||count<1||count>10000||!directory)throw Error('Usage: node scripts/generate-owner-batch.cjs BATCH COUNT NEW_PRIVATE_DIRECTORY');
const target=path.resolve(directory),cwd=process.cwd();
if(target===cwd||target.startsWith(cwd+path.sep))throw Error('Use a new private directory outside the repository');
fs.mkdirSync(target,{mode:0o700});
const rows=Array.from({length:count},()=>{const code=generate();return {code,code_hash:hashCode(code),batch}});
if(new Set(rows.map(r=>r.code_hash)).size!==count)throw Error('Code collision');
fs.writeFileSync(path.join(target,'PRINT-PRIVATE.csv'),'batch,code\n'+rows.map(r=>r.batch+','+r.code).join('\n')+'\n',{mode:0o600,flag:'wx'});
fs.writeFileSync(path.join(target,'IMPORT-HASHES.json'),JSON.stringify(rows.map(({code_hash,batch})=>({code_hash,batch})),null,2)+'\n',{mode:0o600,flag:'wx'});
console.log('Generated '+count+' codes in a new private directory. No database changes made.');
