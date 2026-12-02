import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function* sources(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.(?:cjs|mjs|js)$/.test(entry.name)) yield path;
  }
}
let count = 0;
for (const directory of ["api", "scripts", "packages/game-engine", "packages/game-protocol"]) {
  for (const file of sources(directory)) {
    const result = spawnSync(process.execPath, ["--check", file], { stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
    count++;
  }
}
console.log(`Checked syntax for ${count} runtime and tooling sources`);
