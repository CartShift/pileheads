'use strict';
// Manual offline acceptance only. Never installs packages or uses cloud credentials.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const offline=['tests/pilehead-scale-model.cjs','tests/pilehead-runtime-metrics.cjs','tests/pilehead-room-event-feed.cjs','tests/pilehead-seat-delta.cjs','tests/pilehead-admission-control.cjs'];
const transport=['tests/pilehead-realtime-latency.cjs','tests/pilehead-room-event-integration.cjs'];
const args=process.argv.slice(2);
const sizes=new Set(['100','500','1000','5000','10000']);
if(args.length&&!(args.length===2&&args[0]==='--transport'&&sizes.has(args[1]))){
 console.error('Usage: node scripts/scale-acceptance.cjs [--transport 100|500|1000|5000|10000]');process.exit(2);
}
const env={NODE_ENV:'test',TZ:'UTC'};
for(const key of ['PATH','SystemRoot','WINDIR','TEMP','TMP','TMPDIR'])if(process.env[key])env[key]=process.env[key];
function execute(file,params=[],timeout=30000){
 console.log('\n[scale-acceptance] '+[file,...params].join(' '));
 const result=spawnSync(process.execPath,[file,...params],{cwd:root,env,stdio:'inherit',timeout});
 if(result.error||result.status!==0){console.error('[scale-acceptance] FAILED: '+file+(result.error?' ('+result.error.code+')':''));process.exit(1);}
}
for(const file of offline)execute(file);
console.log('\nPASS offline acceptance ('+offline.length+' suites; no external dependencies)');
if(args.length){
 try{require.resolve('ws',{paths:[root]})}catch{console.error('BLOCKED transport acceptance: install existing locked dependencies locally first. No installation attempted.');process.exit(2)}
 for(const file of transport)execute(file);
 execute('scripts/bench-realtime-local.cjs',[args[1],'5','4'],600000);
 console.log('PASS synthetic loopback transport stage (not PostgreSQL or production acceptance)');
}else console.log('SKIPPED transport stage: opt in with --transport 100 on a local machine.');
