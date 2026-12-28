import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const playwrightVersion = '1.65.1';
const npmCli = process.env.npm_execpath;
const npm = (...args) => npmCli
  ? [process.execPath, npmCli, ...args]
  : [process.platform === 'win32' ? 'npm.cmd' : 'npm', ...args];
const node = (...args) => [process.execPath, ...args];

const stages = {
  install: [
    npm('ci', '--no-audit', '--no-fund'),
    npm('ci', '--prefix', 'apps/web', '--no-audit', '--no-fund'),
  ],
  fast: [
    node('scripts/check-runtime-syntax.mjs'),
    npm('run', 'typecheck', '--prefix', 'apps/web'),
    npm('test'),
    npm('run', 'build:shared-assets'),
    'shared-boundaries',
  ],
  build: [npm('run', 'build'), node('tests/seo-static.cjs')],
  'full-core': [
    node('scripts/check-runtime-syntax.mjs'),
    npm('run', 'typecheck', '--prefix', 'apps/web'),
    npm('run', 'build'),
    npm('test'),
    npm('run', 'test:integrated'),
    node('tests/seo-static.cjs'),
  ],
  // PR fast checks already run syntax, types and units at the same SHA.
  'acceptance-core': [
    npm('run', 'build'),
    npm('run', 'test:integrated'),
    node('tests/seo-static.cjs'),
  ],
  'browser-setup': [
    npm('install', '--no-save', '--no-audit', '--no-fund', 'playwright@' + playwrightVersion),
    npm('exec', '--', 'playwright', 'install', '--only-shell', 'chromium'),
    'browser-dependencies',
  ],
  'browser-functional': [
    node('tests/stack-homepage-browser.cjs'),
    node('tests/stack-ga4-browser.cjs'),
    node('tests/stack-central-funnel-browser.cjs'),
    node('tests/stack-pwa-browser.cjs'),
    node('tests/stack-pwa-offline-browser.cjs'),
    node('tests/stack-launch-performance.cjs'),
    node('tests/stack-next-browser.cjs'),
    node('tests/stack-social-invite-browser.cjs'),
    node('tests/stack-player-profile-browser.cjs'),
    node('tests/stack-player-card-browser.cjs'),
    node('tests/stack-quick-tables-browser.cjs'),
    node('tests/creative-studio-browser.cjs'),
  ],
  load: [
    // High-volume ephemeral sockets run last: fixed-port browser tests must
    // not collide with loopback connections in TIME_WAIT.
    node('scripts/bench-realtime.cjs','--connections=1000','--hubs=5','--rounds=5'),
    node('scripts/bench-realtime.cjs','--connections=1000','--hubs=5','--rounds=5','--signal'),
  ],
};
stages['browser-test'] = [...stages['browser-functional'], ...stages.load];
stages.full = [...stages['full-core'], ...stages['browser-setup'], ...stages['browser-test']];

function checkSharedBoundaries() {
  for (const name of ['pilehead/playtest.html', 'pilehead/assets/stack-sheet.webp']) {
    const file = path.join(root, 'vercel-static', name);
    if (!existsSync(file) || !statSync(file).isFile()) throw new Error('Missing shared file: ' + name);
  }
  for (const name of ['pilehead/index.html', 'pilehead/app.js', 'tilt', 'engine-v5.js']) {
    if (existsSync(path.join(root, 'vercel-static', name))) throw new Error('Unexpected legacy output: ' + name);
  }
}

const args = process.argv.slice(2);
const mode = args.shift();
if (!Object.hasOwn(stages, mode) || args.some(arg => arg !== '--plan')) {
  console.error('Usage: npm run ci:' + Object.keys(stages).join(' | ci:') + ' [-- --plan]');
  process.exit(2);
}
for (const step of stages[mode]) {
  console.log('[PILEHEADS CI] ' + (typeof step === 'string' ? step : step.join(' ')));
  if (args.includes('--plan')) continue;
  if (step === 'shared-boundaries') {
    checkSharedBoundaries();
    continue;
  }
  if (step === 'browser-dependencies') {
    // Hosted runners normally include Chromium libraries. Avoid an unconditional
    // apt update (slow/unavailable mirrors), but never skip a real launch check.
    const probe = () => spawnSync(process.execPath, ['-e',
      'const {chromium}=require("playwright");(async()=>{const b=await chromium.launch({headless:true});await b.close()})().catch(e=>{console.error(e);process.exitCode=1})'
    ], {cwd:root,stdio:'inherit',timeout:30000});
    let result=probe();
    if (result.status !== 0 && process.platform === 'linux') {
      const [cmd,...argv]=npm('exec','--','playwright','install-deps','chromium');
      const install=spawnSync(cmd,argv,{cwd:root,stdio:'inherit'});
      if (install.status!==0) process.exit(install.status??1);
      result=probe();
    }
    if(result.status!==0) process.exit(result.status??1);
    continue;
  }
  const [command, ...commandArgs] = step;
  // Exercise the flagged PWA only in CI's isolated integrated build.
  // Normal npm run build (Vercel/Render) retains the default-off flag.
  const pwaTestBuild = ['build','acceptance-core','full-core','full'].includes(mode) && commandArgs.slice(-2).join(' ') === 'run build';
  const result = spawnSync(command, commandArgs, {
    cwd: root,
    stdio: ['ignore','pipe','pipe'],
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, CI: 'true', NEXT_TELEMETRY_DISABLED: '1', ...(pwaTestBuild ? {NEXT_PUBLIC_PILEHEADS_PWA:'1',NEXT_PUBLIC_PILEHEADS_OFFLINE:'1',NEXT_PUBLIC_GA4_ENABLED:'1',NEXT_PUBLIC_GA4_MEASUREMENT_ID:'G-CITEST0001'} : {}) },
    shell: process.platform === 'win32' && command === 'npm.cmd',
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  if (result.status !== 0) {
    // Surface the failing step and its output tail as a check annotation so
    // the cause is visible from the checks UI without opening raw logs.
    const tail = ((result.stdout || '') + (result.stderr || '')).slice(-3000)
      .replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A');
    console.log('::error title=CI step failed: ' + step.join(' ') + '::' + tail);
    process.exit(result.status ?? 1);
  }
}
