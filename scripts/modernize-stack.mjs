import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = path.join(root, 'apps/web');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const plans = {
  patches: [
    [root, ['ws@8.23.1', 'jose@6.2.19', '@neondatabase/serverless@1.2.2']],
  ],
  motion: [
    [web, ['motion@14.14.0', 'react@19.3.1', 'react-dom@19.3.1']],
  ],
  typescript: [
    [web, ['--save-dev', 'typescript@7.0.2']],
  ],
};
const [group, ...options] = process.argv.slice(2);
if (!Object.hasOwn(plans, group) || options.length > 1 ||
    options.some(option => option !== '--apply')) {
  console.error('Usage: node scripts/modernize-stack.mjs <patches|motion|typescript> [--apply]');
  process.exit(2);
}
const apply = options.includes('--apply');
const commands = plans[group].map(([cwd, args]) => [
  cwd, ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund', '--save-exact', ...args],
]);
for (const [cwd, args] of commands) console.log(path.relative(root, cwd) || '.', 'npm', ...args);
if (!apply) process.exit(0);
if (![24, 26].includes(Number(process.versions.node.split('.')[0]))) {
  throw new Error('Use Node 24 or 26 LTS for candidate lockfile generation.');
}
// Never generate a candidate on a dirty worktree or on the production branch.
function git(...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || 'Git command failed');
  return result.stdout.trim();
}
const branch = git('branch', '--show-current');
if (!branch || ['main', 'master'].includes(branch) || git('status', '--porcelain')) {
  throw new Error('Use a clean, dedicated modernization branch.');
}
const files = [...new Set(commands.flatMap(([cwd]) =>
  ['package.json', 'package-lock.json'].map(name => path.join(cwd, name))))];
const backup = files.map(file => [file, readFileSync(file)]);
try {
  for (const [cwd, args] of commands) {
    const result = spawnSync(npm, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
    if (result.error || result.status !== 0) throw result.error || new Error('npm candidate resolution failed');
  }
  console.log('Candidate manifests and lockfiles generated. Review the diff and run locked install and acceptance before committing.');
} catch (error) {
  for (const [file, data] of backup) writeFileSync(file, data);
  throw error;
}
