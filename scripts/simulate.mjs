import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.PileheadEngine = require('../resources/pilehead/engine.js');
const { runSimulation } = require('../resources/pilehead-sim-core.js');
const [games='120',players='4',seed='20261113',reactionProfile='mixed',deckVariant='current54'] = process.argv.slice(2);
const result=runSimulation({games:Number(games),players:Number(players),seed:Number(seed),reactionProfile,deckVariant});
process.stdout.write(JSON.stringify(result,null,2)+'\n');
