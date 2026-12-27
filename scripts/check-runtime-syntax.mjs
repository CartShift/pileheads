import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Fail before a production build or browser install when a source/test
// contains invalid JavaScript. Never execute scripts during this check.
function* sources(directory) {
  for (const entry of readdirSync(directory,{withFileTypes:true})) {
    if (entry.name==='node_modules'||entry.name.startsWith('.')) continue;
    const file=join(directory,entry.name);
    if(entry.isDirectory()) yield* sources(file);
    else if(entry.isFile()&&/\.(?:cjs|mjs|js)$/.test(entry.name)) yield file;
  }
}
let count=0;
for(const directory of ['api','scripts','packages','tests','apps/web/scripts']){
  for(const file of sources(directory)){
    const result=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});
    if(result.error)throw result.error;
    if(result.status!==0)process.exit(result.status??1);
    count++;
  }
}
console.log('PASS JavaScript syntax: '+count+' runtime, tooling and test files');
