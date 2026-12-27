'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {fork}=require('node:child_process');const {chromium}=require('playwright');
const base='http://127.0.0.1:44302';
(async()=>{const server=fork(path.resolve('scripts/render-server.cjs'),[],{execArgv:['--require',path.resolve('tests/fixtures/mock-neon-room.cjs')],env:{...process.env,NODE_ENV:'test',PORT:'44302',PILEHEAD_DATABASE_URL:'postgresql://fake:fake@neon.invalid/stack'},stdio:'ignore'});let browser;try{
 let ready=false;for(let i=0;i<200&&!ready;i++){try{ready=(await fetch(base+'/livez')).ok}catch{}if(!ready)await new Promise(r=>setTimeout(r,150))}assert.ok(ready,'room server answered /livez within 30 seconds');
 browser=await chromium.launch();fs.mkdirSync('artifacts/social',{recursive:true});
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:800},reducedMotion:'reduce'});const page=await context.newPage();
  await page.addInitScript(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:undefined});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text}}})});
  await page.goto(base+'/play#private-table');await page.locator('.lobby-mode-switch [data-mode="friends"]').click();await page.getByRole('textbox',{name:'Your name'}).fill('Host');await page.getByRole('button',{name:/Create a room/}).click();await page.waitForURL(/room=[A-Z0-9]{8}/);
  await page.locator('.arena-menu summary').click();await page.getByRole('button',{name:'Share room invitation'}).click();const dialog=page.getByRole('dialog',{name:'Think you can beat me?'});await dialog.getByRole('link',{name:'Facebook'}).waitFor();await dialog.locator('img').evaluate(img=>img.decode());
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));await page.screenshot({path:`artifacts/social/dialog-${width}.png`});
  await dialog.getByRole('button',{name:'Copy link'}).click();const link=await page.evaluate(()=>window.__copied);assert.match(link,/\/challenge\?room=[A-Z0-9]{8}$/);
  await dialog.getByRole('button',{name:'Close invitation'}).click();await dialog.waitFor({state:'hidden'});
  const guestContext=await browser.newContext({viewport:{width,height:width===390?844:800},reducedMotion:'reduce'});const guest=await guestContext.newPage();await guest.goto(link);await guest.getByRole('link',{name:/Accept challenge/}).waitFor();await guest.locator('main img').evaluate(img=>img.decode());await guest.screenshot({path:`artifacts/social/challenge-${width}.png`});
  assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await guest.getByRole('link',{name:/Accept challenge/}).click();assert.match(guest.url(),/utm_source=player_share/);await guest.getByRole('textbox',{name:'Your name'}).fill('Guest');await guest.getByRole('button',{name:'Join table',exact:true}).click();await guest.getByRole('button',{name:"I'm ready"}).waitFor();
  await guestContext.close();await context.close();console.log('PASS '+width+'px invite modal, copy fallback, branded preview, guest join');
 }
 const page=await browser.newPage();await page.goto(base+'/challenge?room=bad');await page.getByRole('link',{name:/Find a table/}).waitFor();assert.equal(await page.getByRole('link',{name:/Accept challenge/}).count(),0);await page.close();console.log('PASS invalid invitation fallback');
}finally{await browser?.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
