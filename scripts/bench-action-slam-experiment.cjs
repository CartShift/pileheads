'use strict';
// Offline experimental deck + action SLAM. Production engine untouched.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const rules=fs.readFileSync(path.join(root,'packages/game-engine/src/rules.js'),'utf8');
const bench=fs.readFileSync(path.join(root,'scripts/bench-simulator.cjs'),'utf8');
const deps={'./bots':require('../packages/game-engine/src/bots'),'./snapshot':require('../packages/game-engine/src/snapshot')};
function replace(s,a,b){assert.equal(s.split(a).length,2,'Source changed: '+a);return s.replace(a,b)}
function load(src,req){const m={exports:{}};new Function('module','exports','require',src)(m,m.exports,req);return m.exports}
function experiment(actions=[],slam=true,rank=0,skipStack=false){
 let p=replace(rules,'DECK_SIZE=54,ACTIONS={reset:2,ghost:2,under:2,skip:2,burn:4,dump:2}',`DECK_SIZE=${54+2*actions.length},ACTIONS={reset:${actions.includes('reset')?4:2},ghost:${actions.includes('ghost')?4:2},under:${actions.includes('under')?4:2},skip:${actions.includes('skip')?4:2},burn:4,dump:2}`);
 p=replace(p,"(action==='burn'?2:n)",'2');
 p=replace(p,' return a;\n}\n// The two-player',` if(version===VERSION)for(const action of ${JSON.stringify(actions)})for(let k=2;k<ACTIONS[action];k++)a.push({id:id++,kind:'action',action});\n return a;\n}\n// The two-player`);
 if(slam){
 const top=p.match(/function topRun\(g\)\{[\s\S]*?\n\}/)[0];
 p=replace(p,top,`function sameFace(a,b){return !!a&&!!b&&a.kind===b.kind&&(a.kind==='number'?a.rank===b.rank:a.action===b.action)}
function topRun(g){const top=g.pile.at(-1);let count=0;for(let i=g.pile.length-1;i>=0&&sameFace(g.pile[i],top);i--)count++;return {rank:top?.rank??null,action:top?.action??null,count}}
`);
 for(const [a,b] of [
 ["c.kind==='number'&&held.filter(x=>x.kind==='number'&&x.rank===c.rank).length===4","held.filter(x=>sameFace(x,c)).length===4"],
 ["c.kind==='number'&&c.rank===four.rank","sameFace(c,four)"],
 ["bridge?.kind==='number'&&bridge.hand.length+bridge.up.length>=4","bridge&&bridge.hand.length+bridge.up.length>=4"],
 ["c.kind==='number'&&c.rank===top.rank","sameFace(c,g.pile.at(-1))"],
 ["bridge?.kind==='number'&&bridge.rank===top.rank","bridge&&sameFace(bridge.hand[0],g.pile.at(-1))"],
 ["if(card.action==='reset')g.limit=null;","if(topRun(g).count>=4){burned=true;reason='four'}else if(!dump&&card.action!=='burn')g.slamOpen=true;\n   if(card.action==='reset')g.limit=null;"],
 ["if(card.action==='skip')forcedTarget=next(g,seat);","if(card.action==='skip'&&!burned)forcedTarget=next(g,seat);"]
 ])p=replace(p,a,b);
 }
 if(rank){if(rank>0){p=replace(p,'return c.rank<=4;',`return c.rank<=${rank};`);p=replace(p,"g.limit={type:'min',value:card.rank};",`g.limit=card.rank===${rank}?{type:'under'}:{type:'min',value:card.rank};`);}p=replace(p,' return a;\n}\n// The two-player',' return a.filter(c=>c.action!==\'under\');\n}\n// The two-player');p=p.replace(`DECK_SIZE=${54+2*actions.length}`,`DECK_SIZE=${52+2*actions.length}`);p=replace(p,'under:2,skip:', 'under:0,skip:')}
 if(skipStack)p=replace(p,"card.action==='skip'?next(g,next(g,seat)):next(g,seat)","card.action==='skip'?Array.from({length:cards.length+1}).reduce(a=>next(g,a),seat):next(g,seat)");
 const engine=load(p,n=>{assert.ok(deps[n]);return deps[n]});
 const E=engine({now:()=>0});assert.equal(E.deck().length,54+2*actions.length-(rank?2:0));
 return engine;
}
function targeted(){
 const E=experiment(['reset','ghost','skip','under'])({now:()=>0});
 function fixture(action,n,bridge=false){
 const g=E.create({players:3}),all=E.deck(),f=all.filter(c=>c.action===action),rest=all.filter(c=>c.action!==action),top=rest.shift();
 g.phase='play';g.turn=0;g.stock=[];g.pile=[top,...f.slice(0,n)];g.slamOpen=!!n;g.limit={type:'min',value:10};g.ashes=[];
 for(const p of g.people){p.hand=[];p.up=[];p.down=[];p.out=false}
 g.people[0].hand=f.slice(n,bridge?n+2:undefined);
 g.people[0].up=bridge?f.slice(n+2):[rest.shift()];
 g.people[1].hand=[rest.shift()];g.people[2].hand=[rest.shift()];g.ashes=rest;E.invariant(g);return g;
 }
 let tested=0;
 for(const action of ['reset','ghost','skip','under','burn']){
 for(const [n,bridge] of [[0,false],[2,false],[0,true]]){
 if(action==='burn'&&n)continue;const g=fixture(action,n,bridge),move=E.slamOptions(g,0)[0];assert.ok(move);
 const ev=E.move(g,0,move);assert.ok(ev.burned&&g.pile.length===0&&g.limit===null&&g.turn===(bridge?1:0));E.invariant(g);tested++;
 }
 if(action!=='burn'){const g=fixture(action,3),ev=E.move(g,0,{type:'play',source:'hand',ids:g.people[0].hand.map(c=>c.id)});assert.ok(ev.burned&&ev.reason==='four'&&!g.pile.length&&g.turn===0&&ev.target===null);E.invariant(g);tested++}
 }
 return tested;
}
function run(games,variants,firstSeed=20261128){
 const results=[];
 for(const [name,actions,slam] of variants){
 const engine=experiment(actions,slam);
 const b=load(replace(bench,'module.exports={run,play};','module.exports={run,play,cohort};'),()=>({createEngine:engine}));
 for(const players of [2,3,4,5])results.push({name,...b.cohort({players,endgameRule:'classic',games,maxSteps:1800,firstSeed})});
 }
 return results;
}
const variants=[['base',[],false],['reset',['reset'],true],['ghost',['ghost'],true],['skip',['skip'],true],['reset+ghost',['reset','ghost'],true],['all',['reset','ghost','skip'],true]];
if(require.main===module)console.log(JSON.stringify({targetedPassed:targeted(),screen:run(400,variants),confirm:run(1000,[['base-corrected',[],true],...variants.slice(-2)])},null,2));
module.exports={experiment,targeted,run};
