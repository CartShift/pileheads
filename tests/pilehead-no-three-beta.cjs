'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const removed = [
  "resources/pilehead/3d-beta.html",
  "resources/pilehead/3d-beta.css",
  "resources/pilehead/3d-beta.js",
  "resources/pilehead/3d-beta-v2.css",
  "resources/pilehead/3d-beta-v2.js",
  "resources/pilehead/3d-beta-mobile.css",
  "resources/pilehead/tabletop-studio.html",
  "resources/pilehead/tabletop-v3.css",
  "resources/pilehead/tabletop-v3.js",
  "resources/pilehead/tabletop-v4.css",
  "tests/pilehead-three-beta.cjs",
  "tests/pilehead-three-cinematic.cjs",
  "tests/pilehead-three-mobile.cjs",
  "tests/pilehead-tabletop-v3.cjs",
  "tests/stack-three-mobile-browser.cjs",
  "tests/tabletop-studio-browser.cjs",
  "docs/stack-3d-beta.md"
];
for (const relative of removed) {
  assert.equal(fs.existsSync(path.join(root, relative)), false, 'Retired Three.js file still tracked: ' + relative);
  if (relative.startsWith('resources/')) assert.equal(fs.existsSync(path.join(root, relative.replace('resources/', 'dist/'))), false);
}
for (const relative of ['apps/web/components/game-table.tsx', 'README.md', 'scripts/build-vercel.mjs']) {
  assert.doesNotMatch(file(relative), /3d-beta|tabletop-studio|tabletop-v3|tabletop-v4|three\.js/i, relative + ' still links the retired beta');
}
console.log('PASS: Three.js experiments remain removed');
