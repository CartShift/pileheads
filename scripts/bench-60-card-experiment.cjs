'use strict';
// Offline balance experiment only. Does not modify production engine, rules,
// card IDs, physical print files, room protocol, or player-facing UI.
// Usage: node scripts/bench-60-card-experiment.cjs
// Each variant: 1,000 + 2,000 games per player count, identical paired settings.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'packages/game-engine/src/rules.js'), 'utf8');
const benchmark = fs.readFileSync(path.join(root, 'scripts/bench-simulator.cjs'), 'utf8');
const dependencies = {
  './bots': require('../packages/game-engine/src/bots'),
  './snapshot': require('../packages/game-engine/src/snapshot')
};
function replaceOnce(source, from, to) {
  assert.equal(source.split(from).length, 2, 'Source changed: ' + from);
  return source.replace(from, to);
}
function load(source, resolve) {
  const m = {exports: {}};
  new Function('module', 'exports', 'require', source)(m, m.exports, resolve);
  return m.exports;
}
let experimental = replaceOnce(src,
  'DECK_SIZE=54,ACTIONS={reset:2,ghost:2,under:2,skip:2,burn:4,dump:2}',
  'DECK_SIZE=60,ACTIONS={reset:4,ghost:4,under:2,skip:4,burn:4,dump:2}');
experimental = replaceOnce(experimental, "(action==='burn'?2:n)", '2');
experimental = replaceOnce(experimental, ' return a;\n}\n// The two-player',
  " if(version===VERSION)for(const action of ['reset','ghost','skip'])for(let k=2;k<ACTIONS[action];k++)a.push({id:id++,kind:'action',action});\n return a;\n}\n// The two-player");
const results = [];
for (const [variant, source, full, two] of [
  ['baseline', src, 54, 52], ['experimental', experimental, 60, 56]
]) {
  const createEngine = load(source, n => { assert.ok(dependencies[n]); return dependencies[n]; });
  const E = createEngine({now: () => 0});
  assert.equal(E.deck().length, full);
  assert.equal(E.effectiveDeck(E.create({players: 2})).length, two);
  assert.deepEqual(E.deck().slice(0, 54), load(src, n => dependencies[n])({now: () => 0}).deck());
  for (const [action, copies] of Object.entries(E.ACTIONS))
    assert.equal(E.deck().filter(c => c.action === action).length, copies);
  const bench = load(replaceOnce(benchmark, 'module.exports={run,play};', 'module.exports={run,play,cohort};'),
    n => { assert.equal(n, '../packages/game-engine'); return {createEngine}; });
  for (const players of [2,3,4,5]) {
    for (const [games, offset] of [[1000,0],[2000,1000]]) {
      const firstSeed = (20261128 + Math.imul(offset, 2654435761)) >>> 0;
      const r = bench.cohort({players,endgameRule:'classic',games,maxSteps:1800,firstSeed});
      results.push({variant,firstSeed,...r});
    }
  }
}
console.log(JSON.stringify({note:'Offline synthetic bots; classic only; 1800-step observation cap; no human or live network evidence. Cohort starter/policy rotation resets between batches for both variants.',results}, null, 2));
