import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const entries = git('ls-files', '--stage', '-z').split('\0').filter(Boolean).map(line => {
  const tab = line.indexOf('\t');
  const [mode, sha, stage] = line.slice(0, tab).split(' ');
  return { mode, sha, stage, path: line.slice(tab + 1) };
}).filter(entry => entry.stage === '0');
const groups = new Map(), blobs = new Map();
for (const entry of entries) {
  const name = entry.path.includes('/') ? entry.path.split('/')[0] + '/' : '(root)';
  groups.set(name, (groups.get(name) || 0) + 1);
  if (!entry.mode.startsWith('100')) continue;
  const paths = blobs.get(entry.sha) || [];
  paths.push(entry.path);
  blobs.set(entry.sha, paths);
}
const generated = entries.filter(({path}) =>
  /^(?:vercel-static|test-results|playwright-report|apps\/web\/(?:out|\.next|vendor|public\/(?:pilehead|pwa|stack-media\/cards)))\//.test(path) ||
  /^apps\/web\/public\/stack-media\/(?:pileheads-social\.png|pile-city\/(?:environment(?:-1120|-mobile|-mobile-600)?|mascot-[^/]+)\.webp)$/.test(path)
);
const duplicates = [...blobs.entries()].filter(([,paths]) => paths.length > 1);
console.log('PILEHEADS repository audit (Git index; read only)');
console.log('Tracked entries:', entries.length);
for (const [name, count] of [...groups.entries()].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]))) console.log(count.toString().padStart(5), name);
console.log('\nIdentical blob groups:', duplicates.length);
for (const [sha, paths] of duplicates) console.log(sha.slice(0,12) + '\n  ' + paths.join('\n  '));
console.log('\nTracked generated-output candidates:', generated.length);
for (const entry of generated) console.log('  ' + entry.path);
console.log('\nReview candidates and compatibility consumers before deleting. No files or refs were changed.');
