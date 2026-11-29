import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const base = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(base, "../../../");
const target = path.resolve(base, "../public/pilehead/assets");
await mkdir(target, { recursive: true });
const vendor = path.resolve(base, "../vendor");
await mkdir(vendor, { recursive: true });
const {renderBrowserBundle} = (await import("../../../scripts/sync-game-engine.cjs")).default;
await writeFile(path.join(vendor, "pilehead-engine.cjs"), renderBrowserBundle());
for (const name of ["stack-characters.webp", "stack-sheet.webp", "stack-back.webp", "stack-characters-v2.webp", "stack-back-v2.webp"]) {
  await copyFile(path.join(repo, "dist/pilehead/assets", name), path.join(target, name));
}
console.log("PILEHEADS engine and card artwork synchronized from canonical sources");

const sounds = ["play", "burn", "snap", "dump", "reset", "ghost", "under", "skip", "victory"];
await mkdir(path.join(target, "sound-v2"), { recursive: true });
for (const name of sounds) await copyFile(path.join(repo, "dist/pilehead/assets/sound-v2", name + ".mp3"), path.join(target, "sound-v2", name + ".mp3"));

await import("./social-card.mjs");

await import("./public-card-assets.mjs");

await import("./pwa-icons.mjs");

await import("./sync-seo.mjs");

// Purpose-made environment art, independent of all game UI.
const sceneDir = path.resolve(base, "../public/stack-media/pile-city");
await mkdir(sceneDir, {recursive:true});
const {readFile} = await import("node:fs/promises");
const sharp = (await import("sharp")).default;
const environment = Buffer.from((await readFile(path.resolve(base,"../artwork/pile-city-environment-v3.webp.b64"),"utf8")).trim(),"base64");
const meta=await sharp(environment).metadata();
if(meta.format!=="webp"||!meta.width||!meta.height||meta.width<1400||environment.length>650000)throw Error("Invalid Pile City scenery asset");
await writeFile(path.join(sceneDir,"environment.webp"),environment);
await sharp(environment).resize({width:840,withoutEnlargement:true}).webp({quality:79}).toFile(path.join(sceneDir,"environment-mobile.webp"));
console.log("Prepared responsive illustrated Pile City environment");
