import sharp from 'sharp';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const media=path.resolve(here,'../public/stack-media');
const assets=path.resolve(here,'../public/pilehead/assets');
const sheet=path.join(assets,'stack-characters-v2.webp');
const backFile=path.join(assets,'stack-back-v2.webp');
const meta=await sharp(sheet).metadata();
if(!meta.width||!meta.height||meta.width%4||meta.height%4)throw Error('Invalid canonical card grid');
const cw=meta.width/4,ch=meta.height/4;
async function card(index,width){
 const height=Math.round(width*88/63);
 const source=index<0?sharp(backFile):sharp(sheet).extract({left:index%4*cw,top:Math.floor(index/4)*ch,width:cw,height:ch});
 const pixels=await source.resize(width,height,{fit:'contain',background:'#ffffff'}).ensureAlpha().png().toBuffer();
 const mask=Buffer.from(`<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${Math.round(width*.065)}" fill="white"/></svg>`);
 return sharp(pixels).composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
}
await mkdir(path.join(media,'universe'),{recursive:true});
// Actual current cards, not a screenshot or simulated game UI. Keep the existing
// responsive artwork footprint; the website labels it as a tabletop illustration.
for(const [name,w,h] of [['desktop',731,491],['wide',507,605],['mobile',321,695]]){
 const mobile=name==='mobile', wide=name==='wide';
 const unit=Math.round(w*(mobile?.225:wide?.182:.146));
 const center=w/2;
 const positions=[[-1,center-unit*.98,h*.105],[-1,center-unit*.38,h*.105],[-1,center+unit*.22,h*.105],[-1,w*.15,h*.37],[10,center-unit*.5,h*.36],[11,center-unit*1.65,h*.66],[6,center-unit*.5,h*.66],[14,center+unit*.65,h*.66]];
 const surface=Buffer.from(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="g"><stop stop-color="#237569"/><stop offset="1" stop-color="#103d42"/></radialGradient><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".65" fill="#d5e0b0" opacity=".1"/></pattern></defs><rect width="${w}" height="${h}" fill="#112d34"/><rect x="9" y="9" width="${w-18}" height="${h-18}" rx="${Math.round(w*.045)}" fill="url(#g)" stroke="#e9cc83" stroke-width="2"/><rect x="11" y="11" width="${w-22}" height="${h-22}" rx="${Math.round(w*.045)}" fill="url(#dots)"/><ellipse cx="${center}" cy="${h*.49}" rx="${w*.43}" ry="${h*.21}" fill="none" stroke="#e9cc83" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="5 5"/><g fill="#d6b77c" opacity=".6"><path d="M${w*.76} ${h*.39}l${w*.08} ${h*.08}m0 -${h*.08}l-${w*.08} ${h*.08}" stroke="#d6b77c" stroke-width="3" stroke-linecap="round"/></g></svg>`);
 const composites=[];
 for(const [index,x,y] of positions){
  const top=Math.round(y),left=Math.round(x);const input=await card(index,unit);const info=await sharp(input).metadata();
  if(left<0||top<0||left+info.width>w||top+info.height>h)throw Error('Deck preview overflow');
  composites.push({input,top,left});
 }
 await sharp(surface).composite(composites).webp({quality:89}).toFile(path.join(media,`pileheads-deck-table-${name}.webp`));
}
// Rule illustration: the actual numbered cards 5 and 7 from the current sheet.
const canvas=Buffer.from(`<svg width="520" height="232" xmlns="http://www.w3.org/2000/svg"><path d="M165 115H264V99L300 116L264 133V117H165Z" fill="#f6c32c" stroke="#172421" stroke-width="3" stroke-linejoin="round"/><path d="M480 3l7 17 20-6-10 18 17 10-20 1-3 20-11-16-18 10 5-18-17-10 20-3z" fill="#f6c32c" stroke="#172421" stroke-width="2"/></svg>`);
const five=await card(4,133);const seven=await sharp(await card(6,140)).rotate(11,{background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
const images=[{input:five,left:10,top:35},{input:five,left:8,top:30},{input:five,left:6,top:25},{input:seven,left:320,top:4}];
await sharp(canvas).composite(images).webp({quality:89}).toFile(path.join(media,'universe/rule-play-higher.webp'));
console.log('Generated current-deck tabletop illustrations and numbered-card rule diagram');
