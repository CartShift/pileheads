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

await import("./deck-derived-art.mjs");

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
await sharp(environment).resize({width:1120,withoutEnlargement:true}).webp({quality:79}).toFile(path.join(sceneDir,"environment-1120.webp"));
const portrait = Buffer.from((await readFile(path.resolve(base,"../artwork/pile-city-mobile-v4.webp.b64"),"utf8")).trim(),"base64");
const portraitMeta=await sharp(portrait).metadata();
if(portraitMeta.format!=="webp"||portraitMeta.width!==840||portraitMeta.height!==1260||portrait.length>450000)throw Error("Invalid Pile City portrait scenery");
await sharp(portrait).webp({quality:66,effort:6}).toFile(path.join(sceneDir,"environment-mobile.webp"));
await sharp(portrait).resize({width:600,withoutEnlargement:true}).webp({quality:68}).toFile(path.join(sceneDir,"environment-mobile-600.webp"));
// Preserve the production-approved encoding; guard against regressions to the 90,502-byte baseline.
const smallPortrait=await sharp(portrait).resize({width:420,withoutEnlargement:true}).webp({quality:68}).toBuffer();
if(smallPortrait.length>85000)throw Error("Mobile scenery exceeds 85,000-byte budget: "+smallPortrait.length);
await writeFile(path.join(sceneDir,"environment-mobile-420.webp"),smallPortrait);
const mascots=Buffer.from((await readFile(path.resolve(base,"../artwork/pile-city-mascots-v4.webp.b64"),"utf8")).trim(),"base64");
const mascotMeta=await sharp(mascots).metadata();
if(mascotMeta.width!==1600||mascotMeta.height!==900||!mascotMeta.hasAlpha||mascots.length>300000)throw Error("Invalid RC3 mascot atlas");
const tiles={dj:[0,0,307,399],chef:[400,0,289,412],skater:[800,0,350,418],hero:[1200,0,327,365],zen:[0,450,349,359],ghost:[400,450,296,192],burn:[800,450,336,256]};
for(const [name,[left,top,width,height]] of Object.entries(tiles)){
 await sharp(mascots).extract({left,top,width,height}).webp({quality:78,alphaQuality:90}).toFile(path.join(sceneDir,"mascot-"+name+".webp"));
}
console.log("Prepared responsive illustrated Pile City environment");

// Homepage-specific variants preserve the canonical source assets.
const mediaDir=path.resolve(base,"../public/stack-media");
for(const width of [160,320,480,640]){
 await sharp(path.join(mediaDir,"stack-home-logo-web.webp")).resize({width,withoutEnlargement:true}).webp({quality:80,effort:6}).toFile(path.join(mediaDir,"home-logo-"+width+".webp"));
}
for(const width of [180,360]){
 await sharp(path.resolve(base,"../public/experimental/pileheads-under-five.webp")).resize({width}).webp({quality:76,effort:6}).toFile(path.join(mediaDir,"home-under-five-"+width+".webp"));
}
