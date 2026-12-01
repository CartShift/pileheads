import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const tests = fs.readdirSync('tests').filter(name =>
  /^pilehead-.*\.cjs$/.test(name) ||
  ['stack-next-cors.cjs','stack-next-simulator-stress.cjs','stack-unified-design-system.cjs','stack-render-production-smoke.cjs'].includes(name)
).sort();
if (!tests.length) throw new Error('No PILEHEADS tests discovered');
const failures = [];
for (const name of tests) {
  console.log('\n> ' + name);
  const result = spawnSync(process.execPath, ['tests/' + name], { stdio: 'inherit' });
  if (result.error) console.error(result.error);
  if (result.error || result.status !== 0) failures.push(name);
}
if (failures.length) {
  console.error('\nFailed ' + failures.length + '/' + tests.length + ' test files:\n' + failures.join('\n'));
  process.exitCode = 1;
} else console.log('\nAll ' + tests.length + ' PILEHEADS test files passed.');
