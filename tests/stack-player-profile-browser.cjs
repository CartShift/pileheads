'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {fork}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),port=44295,base='http://127.0.0.1:'+port;
async function main(){
 const server=fork(path.join(root,'scripts/render-server.cjs'),[],{cwd:root,execArgv:['--require',path.join(root,'tests/fixtures/mock-neon-room.cjs')],env:{...process.env,PORT:String(port),PILEHEAD_DATABASE_URL:'postgresql://fake:fake@neon.invalid/profile-browser',PILEHEAD_PLAYER_DATABASE_URL:'',PILEHEAD_PLAYER_SCHEMA_READY:'0',PILEHEAD_PLAYER_ENABLED:'0',PILEHEAD_ACCOUNT_SCHEMA_READY:'0',PILEHEAD_ACCOUNT_ENABLED:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let logs='',browser;
 server.stdout.on('data',d=>logs+=d);server.stderr.on('data',d=>logs+=d);
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{if((await fetch(base+'/livez')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}
  assert.ok(ready,'profile server readiness: '+logs.slice(-1000));
  for(const route of ['/profile','/profile/','/quick-play','/quick-play/'])assert.equal((await fetch(base+route)).status,200);
  const inactive=await fetch(base+'/api/player');assert.equal(inactive.status,200);
  assert.deepEqual(await inactive.json(),{enabled:false,profile:null});assert.match(inactive.headers.get('cache-control'),/no-store/);
  const inactiveAccount=await fetch(base+'/api/account');assert.equal(inactiveAccount.status,200);assert.equal((await inactiveAccount.json()).enabled,false);
  const inactiveCallback=await fetch(base+'/api/account/callback',{redirect:'manual'});assert.equal(inactiveCallback.status,303);assert.equal(inactiveCallback.headers.get('location'),'/profile?login=unavailable');
  browser=await chromium.launch({headless:true});
  const shots=path.join(root,'artifacts/next');fs.mkdirSync(shots,{recursive:true});
  const staffContext=await browser.newContext({viewport:{width:390,height:844}});
  try{
   const page=await staffContext.newPage();let authorized=false;
   await staffContext.route('**/api/account',route=>route.fulfill({json:{enabled:true,profile:{kind:'account',name:'Staff Test',deck:'refined',expiresAt:new Date(Date.now()+3600000).toISOString()},admin:authorized}}));
   for(const route of ['/control-center','/growth','/commerce-admin']){
    await page.goto(base+route);await page.getByText('An authorized Google account is required.').waitFor();
    assert.equal(await page.getByRole('button',{name:'Load report'}).count(),0);
    assert.equal(await page.getByRole('link',{name:'Open marketing dashboard →'}).count(),0);
   }
   authorized=true;
   await page.goto(base+'/control-center');await page.getByRole('heading',{name:'Control Center',exact:true}).waitFor();
   await page.getByRole('link',{name:'Open marketing dashboard →'}).click();await page.getByRole('button',{name:'Load report'}).waitFor();
   assert.equal(await page.getByLabel('Operator token').count(),0);
   // Admin-only marketing UI contract: route mocks, no real provider calls.
   const campaigns=[],partners=[],experiments=[],marketingActions=[];
   await staffContext.route('**/api/growth',async route=>{
    const req=route.request(),b=req.postDataJSON();marketingActions.push(b.action);
    let response={ok:true};
    if(b.action==='marketing_status')response={...response,previewEnabled:true,workspaceEnabled:true,deliveryEnabled:false,deliverySchemaReady:false,planningReady:true,workflows:[]};
    else if(b.action==='marketing_list')response={...response,campaigns,jobs:[],limit:100};
    else if(b.action==='marketing_create'){assert.equal(b.workflow,'social_post');assert.equal(b.creativeFingerprint,'a'.repeat(64));campaigns.push({id:b.id,title:b.title,content:b.content,source:b.source,medium:b.medium,campaign:b.campaign,workflow:b.workflow,scheduled_for:b.scheduledFor,creative_fingerprint:b.creativeFingerprint,state:'draft',url:'https://pileheads.com/play'});}
    else if(b.action==='marketing_planning_list')response={...response,experiments,partners,limit:100};
    else if(b.action==='marketing_partner_create'){assert.equal(b.brand,'Example Studio');partners.push({id:b.id,brand:b.brand,channel:b.channel,next_action:b.nextAction,stage:'research'});}
    else if(b.action==='marketing_acquisition')response={...response,available:true,groups:[],referral:{sessions:0,started:0,completed:0,invite_joins:0,invite_entries:0,inviteJoinRate:null},limitations:[]};
    else throw Error('unexpected marketing action '+b.action);
    await route.fulfill({json:response});
   });
   await page.getByRole('button',{name:'Load automation status'}).click();
   await page.getByRole('heading',{name:'Campaign studio',exact:true}).waitFor();
   await page.getByText('Import Creative Studio handoff',{exact:true}).click();
   const handoff={schema:'pileheads-marketing-handoff-v1',workflow:'social_post',title:'Reviewed creative fixture',content:'Play free online.',source:'instagram',medium:'organic_social',campaign:'playtest',scheduledFor:new Date(Date.now()+86400000).toISOString(),creativeFingerprint:'a'.repeat(64)};
   await page.getByLabel('Handoff JSON').fill(JSON.stringify(handoff));
   await page.getByRole('button',{name:'Import copy into draft'}).click();
   assert.equal(await page.getByRole('group',{name:'Create immutable campaign draft'}).getByLabel('Title').inputValue(),handoff.title);
   assert.equal(marketingActions.filter(a=>a==='marketing_create').length,0,'import must not save or approve');
   await page.getByRole('button',{name:'Save draft',exact:true}).click();
   await page.getByText('Draft saved.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Load acquisition report'}).click();
   await page.getByText('Tagged player referrals',{exact:true}).waitFor();
   await page.getByLabel('Public brand or organization label').fill('Example Studio');
   await page.getByRole('button',{name:'Add partner',exact:true}).click();
   await page.getByText('Partner saved.',{exact:true}).waitFor();
   await page.getByText('Example Studio',{exact:true}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'marketing workspace must not overflow on mobile');
   assert.ok(!marketingActions.some(a=>a.includes('dispatch')||a.includes('buffer_draft')),'no external provider action during ordinary planning');
   await staffContext.unroute('**/api/growth');
   authorized=false;await page.reload();await page.getByText('An authorized Google account is required.').waitFor();
   console.log('PASS production admin UI: unauthorized routes, authorized Control Center and token-free Growth');
  }finally{await staffContext.close();}
  // Two real browser seats, simulated account service; the SQL test covers the actual authority.
  const tableContexts=await Promise.all([0,1].map(()=>browser.newContext({viewport:{width:360,height:844},isMobile:true,hasTouch:true})));
  try{
   const [host,guest]=await Promise.all(tableContexts.map(c=>c.newPage()));
   let offered=false,connected=false;const mutations=[];
   for(let seat=0;seat<2;seat++){
    const ctx=tableContexts[seat];
    await ctx.route('**/api/pilehead',async route=>{
     const response=await route.fetch(),value=await response.json();
     if(value.game)value.tableFriendsAvailable=true;
     await route.fulfill({response,json:value});
    });
    await ctx.route('**/api/account',async route=>{
     if(route.request().method()==='GET')return route.fulfill({json:{enabled:true,profile:{kind:'account',name:seat===0?'Table Host':'Table Guest',deck:'refined',expiresAt:new Date(Date.now()+3600000).toISOString()}}});
     const b=route.request().postDataJSON();
     assert.match(b.roomToken,/^[A-Za-z0-9_-]{43}$/);assert.equal(b.round,1);
     if(b.action==='friend-room-status')return route.fulfill({json:{ok:true,seats:[{seat:1-seat,state:connected?'connected':offered?(seat===0?'sent':'received'):'available'}]}});
     assert.equal(b.seat,1-seat);mutations.push([seat,b.action]);
     if(b.action==='friend-room-send'){assert.equal(seat,0);offered=true}
     else if(b.action==='friend-room-accept'){assert.equal(seat,1);assert.ok(offered);connected=true}
     else throw Error('unexpected friend request action');
     return route.fulfill({json:{ok:true}});
    });
   }
   await host.goto(base+'/play');
   await host.locator('.lobby-mode-switch [data-mode="friends"]').click();
   await host.getByRole('textbox',{name:'Your name'}).fill('Table Host');
   await host.getByRole('button',{name:/Create a room/}).click();
   await host.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/);
   const code=new URL(host.url()).searchParams.get('room');
   await guest.goto(base+'/play?room='+code);
   await guest.getByRole('textbox',{name:'Your name'}).fill('Table Guest');
   await guest.getByRole('button',{name:'Join table',exact:true}).click();
   await guest.getByRole('button',{name:"I'm ready"}).waitFor();
   await host.getByRole('button',{name:"I'm ready"}).click();
   await guest.getByRole('button',{name:"I'm ready"}).click();
   await host.getByRole('button',{name:'Start round'}).click();
   await host.locator('.game-table-shell[data-phase="play"]').waitFor();
   assert.equal(await host.getByRole('region',{name:'Add friends from this table'}).count(),0);
   server.send({type:'finish',code});
   const from=host.getByRole('region',{name:'Add friends from this table'}),to=guest.getByRole('region',{name:'Add friends from this table'});
   await from.getByRole('button',{name:/Add friends/}).click();
   await from.getByRole('button',{name:'Add Table Guest'}).waitFor();
   assert.deepEqual(mutations,[]);
   await from.getByRole('button',{name:'Add Table Guest'}).click();
   await from.getByText('Request sent',{exact:true}).waitFor();
   await to.getByRole('button',{name:/Add friends|Friend requests/}).click();
   await to.getByRole('button',{name:'Accept Table Host'}).waitFor();
   assert.equal(connected,false);
   await to.getByRole('button',{name:'Accept Table Host'}).click();
   await to.getByText('Friends',{exact:true}).waitFor();
   await from.getByRole('button',{name:'Refresh requests'}).click();
   await from.getByText('Friends',{exact:true}).waitFor();
   assert.deepEqual(mutations,[[0,'friend-room-send'],[1,'friend-room-accept']]);
   assert.ok(await host.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'table friend panel fits mobile');
   await host.screenshot({path:path.join(shots,'table-friends-mobile.png'),fullPage:true,animations:'disabled'});
   console.log('PASS post-round friends: targeted request, explicit recipient acceptance, no in-game prompt');
  }finally{await Promise.all(tableContexts.map(c=>c.close()))}
  for(const width of [320,360,390,768,1280]){
   const context=await browser.newContext({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600});
   try{
    const page=await context.newPage();
    await page.goto(base+'/play');
    await page.getByRole('link',{name:'Your profile',exact:true}).click();
    await page.getByText('Guest profiles are not available yet. You can still play for free.').waitFor();
    assert.equal(await page.getByRole('button',{name:'Create guest profile'}).count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'profile must not overflow');
    const device=page.getByRole('region',{name:'Device preferences'});
    await device.getByLabel('Device nickname').fill('  Local Shark  ');
    assert.equal(await device.getByLabel('Favorite deck').count(),0);
    await device.getByRole('button',{name:'Save device nickname'}).click();
    await device.getByText('Nickname saved on this device.').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('stack-next-display-name')),'Local Shark');
    await page.reload();
    await device.getByLabel('Device nickname').waitFor();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Device preferences"] input')?.value==='Local Shark');
    await device.getByRole('button',{name:'Save and play'}).click();
    await page.waitForURL('**/play');
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole('textbox',{name:'Your name'}).waitFor();
    await page.waitForFunction(expected=>document.querySelector('#private-table input[autocomplete="nickname"]')?.value===expected,'Local Shark');
    await page.getByRole('link',{name:'Your profile',exact:true}).click();
    await device.getByLabel('Device nickname').waitFor();
    if(width===360){
     await context.route('**/api/player',route=>route.fulfill({status:503,body:'unavailable'}));
     await page.reload();
     await device.getByLabel('Device nickname').waitFor();
     await device.getByLabel('Device nickname').fill('Offline Shark');
     await device.getByRole('button',{name:'Save device nickname'}).click();
     await device.getByText('Nickname saved on this device.').waitFor();
     await context.unroute('**/api/player');
    }
    // UI contract only. Mock enabled profile API while the actual server remains disabled.
    let profile=null;const actions=[];
    await context.route('**/api/player',async route=>{
     const req=route.request();
     if(req.method()==='POST'){
      const input=req.postDataJSON();actions.push(input);
      if(input.action==='create')profile={kind:'guest',name:'Player',deck:'refined',expiresAt:new Date(Date.now()+90*86400000).toISOString()};
      else if(input.action==='preferences'){assert.ok(profile);profile={...profile,name:input.name,deck:input.deck}}
      else if(input.action==='delete')profile=null;
      else throw Error('unexpected profile mutation');
     }
     await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({enabled:true,privacyUrl:base+'/privacy',profile})});
    });
    await page.reload();
    await page.getByRole('button',{name:'Create guest profile'}).waitFor();
    assert.equal(actions.length,0,'opening profile must not create data');
    await page.getByRole('button',{name:'Create guest profile'}).click();
    await page.getByLabel('Nickname').fill('Card Shark');
    assert.equal(await page.getByLabel('Favorite deck').count(),0);
    await page.getByRole('button',{name:'Save profile'}).click();
    await page.getByText('Profile saved.',{exact:true}).waitFor();
    assert.deepEqual(actions[1],{action:'preferences',name:'Card Shark',deck:'refined'});
    await page.reload();await page.getByRole('button',{name:'Edit guest profile'}).click();
    assert.equal(await page.getByLabel('Nickname').inputValue(),'Card Shark');
    await page.getByRole('region',{name:'Guest profile'}).getByRole('button',{name:'Cancel editing'}).click();
    await page.getByRole('button',{name:'Play with saved preferences'}).click();
    await page.waitForURL('**/play');
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole('textbox',{name:'Your name'}).waitFor();
    await page.waitForFunction(expected=>document.querySelector('#private-table input[autocomplete="nickname"]')?.value===expected,'Card Shark');
    assert.equal(await page.evaluate(()=>localStorage.getItem('stack-next-deck-theme-v1')),'refined');
    await page.getByRole('link',{name:'Your profile',exact:true}).click();
    await page.getByRole('button',{name:'Delete profile',exact:true}).click();
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(actions.length,2,'cancel must not delete');
    await page.getByRole('button',{name:'Delete profile',exact:true}).click();
    await page.getByRole('button',{name:'Delete profile permanently'}).click();
    await page.getByRole('button',{name:'Create guest profile'}).waitFor();
    assert.deepEqual(actions.map(x=>x.action),['create','preferences','delete']);
    console.log('PASS profile browser UI: '+width+'px, optional, preferences, reload, apply, delete');
    // Enabled account UI contract; simulated provider navigation never hits Google.
    let account=null,physicalOwner=false,claimsEnabled=true,modernFriends=false;const accountActions=[],friendActions=[];let friendConnected=false,challengeSent=false,rivalOptedIn=false,rivalMutual=false,extendedOptedIn=false,extendedMutual=false;const rivalryActions=[],extendedActions=[];const friendCode='c'.repeat(43),friendId='4c0c6815-e56b-4e6f-a6e3-000000000001';
    await context.route('**/api/account',async route=>{
     const req=route.request();
     if(req.method()==='POST'){
      const input=req.postDataJSON();
      if(input.action==='redemption_status')return route.fulfill({status:account?200:401,json:account?{available:true,physicalOwner,redemptionEnabled:claimsEnabled}:{ok:false}});
      if(input.action==='redeem_owner'){assert.ok(account&&claimsEnabled);assert.equal(input.code,'ABCD-EF01-2345-6789-ABCD-EF01-2345-6789');physicalOwner=true;return route.fulfill({json:{ok:true,physicalOwner:true}});}
      if(input.action==='progression')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({available:true,progression:{version:1,xp:50,level:1,levelXP:50,nextLevelXP:100,rewardedRounds:5,achievements:[{id:'first-stack',name:'First Stack',rounds:1,unlocked:true},{id:'regular',name:'Table Regular',rounds:5,unlocked:true},{id:'veteran',name:'Table Veteran',rounds:25,unlocked:false},{id:'century',name:'Century Club',rounds:100,unlocked:false}]}})});
      if(input.action==='history')return route.fulfill({status:account?200:401,contentType:'application/json',body:JSON.stringify(account?{available:true,rounds:[
       {playedAt:new Date(Date.now()-86400000).toISOString(),round:2,players:3,humans:2,place:1,rulesVersion:'pilehead-1.7.0',endgameRule:'classic',roundLimit:3},
       {playedAt:new Date(Date.now()-2*86400000).toISOString(),round:1,players:2,humans:2,place:2,rulesVersion:'pilehead-1.7.0',endgameRule:'classic',roundLimit:null}
      ]}:{ok:false})});
      if(input.action.startsWith('rivalry-extended-')){
        // The signed-in lobby lists rivals on entry, friends or not. Like the server, answer with none.
        if(input.action==='rivalry-extended-list'&&account&&!friendConnected)return route.fulfill({json:{ok:true,rivals:[]}});
        assert.ok(account&&friendConnected);extendedActions.push(input.action);
        const stats={games:7,higher:4,duels:3,duelWins:2,groupGames:4,groupHigher:2,streak:1,recent:['W','L','W','W','L']};
        if(input.action==='rivalry-extended-list')return route.fulfill({json:{ok:true,rivals:extendedOptedIn&&extendedMutual?[{id:friendId,name:'Table Friend',stats,challenge:modernFriends?null:'CHALLNG2',outgoing:modernFriends&&challengeSent}]:[]}});
        assert.equal(input.id,friendId);
        if(input.action==='rivalry-extended-challenge'){assert.ok(modernFriends);assert.match(input.code,/^[A-HJ-NP-Z2-9]{8}$/);assert.match(input.roomToken,/^[A-Za-z0-9_-]{43}$/);challengeSent=true;return route.fulfill({json:{ok:true}})}
        if(input.action==='rivalry-extended-enable')extendedOptedIn=true;
        else if(input.action==='rivalry-extended-disable'){extendedOptedIn=false;extendedMutual=false;return route.fulfill({json:{ok:true}})}
        else assert.equal(input.action,'rivalry-extended-status');
        const active=extendedOptedIn&&extendedMutual;
        return route.fulfill({json:{ok:true,active,optedIn:extendedOptedIn,stats:active?stats:null}});
       }
       if(input.action.startsWith('rivalry-')){
        assert.ok(account&&friendConnected);assert.equal(input.id,friendId);rivalryActions.push(input.action);
        if(input.action==='rivalry-enable')rivalOptedIn=true;
        else if(input.action==='rivalry-disable'){rivalOptedIn=false;rivalMutual=false;}
        else assert.equal(input.action,'rivalry-status');
        const active=rivalOptedIn&&rivalMutual;
        return route.fulfill({json:{ok:true,active,optedIn:rivalOptedIn,...(active?{windowDays:90,stats:{games:5,wins:3,losses:2,streak:2,recent:['W','W','L','W','L']}}:{})}});
       }
       if(input.action.startsWith('friend-')){
       assert.ok(account);friendActions.push(input.action);
       if(input.action==='friend-invite'||input.action==='friend-invite-stats')return route.fulfill({json:{ok:true,code:friendCode,expiresAt:new Date(Date.now()+86400000).toISOString()}});
       if(input.action==='friend-revoke'||input.action==='friend-revoke-stats')return route.fulfill({json:{ok:true}});
       if(input.action==='friend-accept'||input.action==='friend-accept-stats'){assert.equal(input.code,friendCode);friendConnected=true;if(modernFriends){extendedOptedIn=true;extendedMutual=true;}return route.fulfill({json:{ok:true}})}
       if(input.action==='friend-list')return route.fulfill({json:{ok:true,friends:friendConnected?[{id:friendId,name:'Table Friend',connectedAt:'2026-11-29T00:00:00Z'}]:[],next:null}});
       if(input.action==='friend-remove'){assert.equal(input.id,friendId);friendConnected=false;return route.fulfill({json:{ok:true}})}
       throw Error('unexpected friend action');
      }
      accountActions.push(input.action);
      if(input.action==='login')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({url:'https://accounts.google.com/o/oauth2/v2/auth?state=synthetic'})});
      if(input.action==='preferences'){assert.ok(account);account={...account,name:input.name,deck:input.deck}}
      else if(input.action==='import_guest')account={...account,name:'Guest Copy',deck:'characters'};
      else if(input.action==='logout'||input.action==='delete'){if(input.action==='delete')assert.equal(input.confirm,true);account=null}
      else throw Error('unexpected account mutation');
     }
     await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({enabled:true,privacyUrl:base+'/privacy',profile:account,friendsAvailable:Boolean(account),rivalriesAvailable:Boolean(account),rivalriesEnabled:Boolean(account),extendedRivalriesAvailable:Boolean(account),extendedRivalriesEnabled:Boolean(account),friendshipRivalriesEnabled:Boolean(account)&&modernFriends,ownerCollectionAvailable:Boolean(account)&&width===360})});
    });
    await context.route('https://accounts.google.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<html><body>Simulated identity provider</body></html>'}));
    await page.reload();
    const section=page.getByRole('region',{name:'Persistent account'});
    await section.getByRole('button',{name:'Continue with Google'}).waitFor();
    if(width===360||width===1280)await page.screenshot({path:path.join(shots,'player-hq-signed-out-'+width+'.png'),fullPage:true,animations:'disabled'});
    await section.getByRole('button',{name:'Continue with Google'}).click();
    await page.waitForURL('https://accounts.google.com/o/oauth2/v2/auth?state=synthetic');
    account={kind:'account',name:'Player',deck:'refined',expiresAt:new Date(Date.now()+30*86400000).toISOString()};
    await page.goto(base+'/profile');
    await section.getByRole('button',{name:'Edit profile'}).click();
    await section.getByLabel('Account nickname').fill('Pile Master');
    assert.equal(await section.getByLabel('Account deck').count(),0);
    await section.getByRole('button',{name:'Save account preferences'}).click();
    await section.getByText('Account preferences saved.',{exact:true}).waitFor();
    await page.reload();
    await section.getByRole('button',{name:'Edit profile'}).waitFor();
    assert.equal(await section.getByLabel('Account nickname').count(),0,'editor closed on reload');
    await section.getByRole('button',{name:'Edit profile'}).click();
    const progress=section.getByRole('region',{name:'Player progression'});
    await progress.getByText('50 XP',{exact:true}).waitFor();assert.equal(await progress.locator('progress').getAttribute('value'),'50');
    assert.equal(await progress.locator('.achievement-list li').getByText('Unlocked',{exact:true}).count(),2);
    await progress.getByText('20 more rewarded rounds to unlock.').waitFor();
    const collection=progress.getByRole('region',{name:'Achievement collection'});
    assert.equal(await collection.locator('li').count(),4);
    await collection.getByText('Next trophy',{exact:true}).waitFor();
    await collection.getByText('5 / 25 rewarded rounds',{exact:true}).waitFor();
    await collection.getByRole('button',{name:'Unlocked',exact:true}).click();
    assert.equal(await collection.locator('li').count(),2);
    assert.equal(await collection.getByRole('button',{name:'Unlocked',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await collection.getByText('Table Veteran',{exact:true}).count(),0);
    await collection.getByRole('button',{name:'To earn',exact:true}).click();
    assert.equal(await collection.locator('li').count(),2);
    assert.equal(await collection.getByText('First Stack',{exact:true}).count(),0);
    await collection.getByRole('button',{name:'All',exact:true}).click();
    assert.equal(await collection.locator('li').count(),4);
    const deviceCard=page.getByRole('region',{name:'Device player card'});
    await deviceCard.getByRole('button',{name:/The Ten/}).waitFor();
    assert.equal(await deviceCard.getByRole('button',{name:/The Explorer/}).isEnabled(),false);
    assert.equal(await deviceCard.getByRole('button',{name:/The Ten/}).getAttribute('aria-pressed'),'true');
    // The official edition awards a 5 DOWN stamp, not the retired UNDER stamp.
    const academy=require("../apps/web/lib/academy-core.cjs");
    const completed=["snap","slam","counter","reset","ghost","down-five","skip","burn","dump"];
    const academySave=academy.encode(completed);
    assert.equal(academy.decode(academySave).length,9,"fixture must unlock all nine current Academy stamps");
    await page.evaluate(({key,save})=>localStorage.setItem(key,save),{key:academy.KEY,save:academySave});
    await page.reload({waitUntil:"domcontentloaded"});
    await deviceCard.getByRole('button',{name:/The Explorer/}).click();
    await deviceCard.getByRole('button',{name:/Academy Master/}).click();
    assert.equal(await deviceCard.getByRole('button',{name:/The Explorer/}).getAttribute('aria-pressed'),'true');
    await page.reload({waitUntil:"domcontentloaded"});
    await deviceCard.getByRole('button',{name:/Academy Master/}).waitFor();
    await page.waitForFunction(()=>document.querySelector('[aria-label="Choose title"] button[aria-pressed="true"]')?.textContent?.includes("Academy Master"));
    await deviceCard.getByRole('button',{name:'Reset device player card'}).click();
    const localTrophies=page.getByRole('region',{name:'Bot match trophies'});
    assert.equal(await page.evaluate(()=>localStorage.getItem("pileheads-local-trophies-v1")),null);
    await localTrophies.getByRole('button',{name:'Enable local trophies'}).click();
    await localTrophies.getByText('0 / 6 collected',{exact:true}).waitFor();
    await localTrophies.getByRole('button',{name:'Clear and disable local trophies'}).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem("pileheads-local-trophies-v1")),null);
    assert.equal(await deviceCard.getByRole('button',{name:/The Ten/}).getAttribute('aria-pressed'),'true');
    const savedHistory=section.getByRole('region',{name:'Saved round history'});
    const goals=savedHistory.getByRole('region',{name:'Personal challenges'});
    await goals.getByRole('combobox').selectOption('victory');
    await goals.locator('strong').filter({hasText:'First out twice in seven days'}).waitFor();
    await goals.getByRole('combobox').selectOption('participation');
    await goals.locator('strong').filter({hasText:'Three rounds in seven days'}).waitFor();
    await savedHistory.getByText('First-out rate',{exact:true}).waitFor();
    await savedHistory.getByText('All-human rounds',{exact:true}).waitFor();
    await savedHistory.getByText('Tournament round 2/3',{exact:false}).waitFor();
    assert.equal(await savedHistory.locator('ol li').count(),2);
    assert.ok((await savedHistory.innerText()).includes('2 humans · 1 bot'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'history fits profile viewport');
    await section.getByRole('button',{name:'Edit profile'}).click();
    assert.equal(await section.getByLabel('Account nickname').inputValue(),'Pile Master');
    await section.getByRole('button',{name:'Cancel editing'}).click();
    if(width===360){
     const collection=section.getByRole('region',{name:'Physical deck collection'});
     await collection.getByText('Not unlocked yet',{exact:true}).waitFor();
     await collection.getByRole('link',{name:'Redeem owner code →'}).click();
     await page.getByLabel('Owner code from inside your deck').fill('ABCD-EF01-2345-6789-ABCD-EF01-2345-6789');
     await page.getByRole('button',{name:'Redeem code',exact:true}).click();
     await page.getByRole('heading',{name:'Original Deck Owner',exact:true}).waitFor();
     await page.getByRole('link',{name:'See my collection →'}).click();
     await collection.getByText('Verified owner',{exact:true}).waitFor();
     await progress.getByText('50 XP',{exact:true}).waitFor();
     claimsEnabled=false;await page.reload();
     await collection.getByText('Verified owner',{exact:true}).waitFor();
     console.log('PASS physical owner redemption, private badge persistence, no XP change and paused claims');
    }
    await savedHistory.getByRole('button',{name:'First out'}).click();
    assert.equal(await savedHistory.locator('ol li').count(),1);
    await savedHistory.getByRole('button',{name:'All rounds'}).click();
    assert.equal(await savedHistory.locator('ol li').count(),2);
    const crew=section.getByRole('region',{name:'Friends'});
    await crew.getByRole('button',{name:'Create friend code'}).waitFor();
    assert.deepEqual(friendActions,[],'profile opening must not create invitations or load connections automatically');
    if(width===360){
     await crew.getByRole('button',{name:'Create friend code'}).click();
     await crew.getByLabel('Private friend code').waitFor();
     assert.equal(await crew.getByLabel('Private friend code').inputValue(),friendCode);
     await crew.getByRole('button',{name:'Revoke code'}).click();
     await crew.getByText('Invite revoked.').waitFor();
     assert.equal(await crew.getByLabel('Private friend code').count(),0);
     await crew.getByLabel("Enter a friend's code").fill(friendCode);
     await crew.getByRole('button',{name:'Connect friend'}).click();
     await crew.getByText('Friend connected. Refresh your list.').waitFor();
     await crew.getByRole('button',{name:'Load friends'}).click();
     await crew.getByRole('button',{name:'Rivalry with Table Friend'}).click();
     const rivalry=crew.getByRole('region',{name:'Rivalry with Table Friend'});
     await rivalry.getByRole('button',{name:'Load rivalry'}).click();
     await rivalry.getByText('Both players need to choose to share rivalry results.').waitFor();
     await rivalry.getByRole('button',{name:'Agree to share rivalry stats'}).click();
     await rivalry.getByText('Waiting for your friend to opt in.').waitFor();
     rivalMutual=true;
     await rivalry.getByRole('button',{name:'Refresh rivalry'}).click();
     await rivalry.getByText('60% win rate · 5 rounds').waitFor();
     await rivalry.getByText('On a 2-win streak!').waitFor();
     assert.equal(await rivalry.getByRole('link',{name:'Challenge again'}).getAttribute('href'),'/play#private-table');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'rivalry panel fits viewport');
     await page.screenshot({path:path.join(shots,'player-rivalry-'+width+'.png'),fullPage:true,animations:'disabled'});
     const longTerm=rivalry.getByRole('region',{name:'Long-term rivalry'});
     await longTerm.getByRole('button',{name:'Load long-term rivalry'}).click();
     await longTerm.getByText('Both players must agree to keep long-term results.').waitFor();
     await longTerm.getByRole('button',{name:'Agree to long-term rivalry'}).click();
     await longTerm.getByText('Waiting for your rival to agree.').waitFor();
     extendedMutual=true;
     await longTerm.getByRole('button',{name:'Load long-term rivalry'}).click();
     await longTerm.getByText('57% of shared rounds ranked higher · 7 encounters').waitFor();
     await longTerm.getByText('ranked higher 2 of 4',{exact:false}).waitFor();
     const lobby=await context.newPage();
     try{
      await lobby.goto(base+'/play#private-table');
      const rivals=lobby.getByRole('region',{name:'Your rivals'});
      await rivals.getByText('Pairwise score: 4–3 · 7 shared rounds').waitFor();
      assert.equal(await rivals.getByRole('link',{name:"Join Table Friend's challenge"}).getAttribute('href'),'/play?room=CHALLNG2');
      await lobby.screenshot({path:path.join(shots,'extended-rivalries-lobby-'+width+'.png'),fullPage:true,animations:'disabled'});
      assert.ok(await lobby.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'rival lobby fits viewport');
     }finally{await lobby.close()}
     await longTerm.getByRole('button',{name:'Stop long-term sharing'}).click();
     await longTerm.getByRole('button',{name:'Confirm delete long-term record'}).click();
     await longTerm.getByText('Both players must agree to keep long-term results.').waitFor();
     assert.deepEqual(extendedActions,['rivalry-extended-status','rivalry-extended-enable','rivalry-extended-status','rivalry-extended-list','rivalry-extended-disable']);
     await rivalry.getByRole('button',{name:'Stop sharing rivalry'}).click();
     await rivalry.getByRole('button',{name:'Confirm stop sharing'}).click();
     await rivalry.getByText('Both players need to choose to share rivalry results.').waitFor();
     assert.equal(await rivalry.getByText('60% win rate · 5 rounds').count(),0);
     assert.deepEqual(rivalryActions,['rivalry-status','rivalry-enable','rivalry-status','rivalry-disable']);
     await crew.getByRole('button',{name:'Remove Table Friend'}).click();
     await crew.getByText('Friend removed.').waitFor();
     assert.deepEqual(friendActions,['friend-invite','friend-revoke','friend-accept','friend-list','friend-remove']);
    }
    if(width===360){
     modernFriends=true;friendActions.length=0;await page.reload();
     const modern=section.getByRole('region',{name:'Friends'});
     await modern.getByText('Invite your first rival and start keeping score.').waitFor();
     assert.deepEqual(friendActions,['friend-list']);
     assert.equal(await modern.getByLabel("Friend's invite link or code").isVisible(),false);
     await modern.getByRole('button',{name:'Add friend'}).click();
     await modern.getByRole('button',{name:'Create invite link'}).click();
     await modern.getByRole('button',{name:'Share invite link'}).waitFor();
     await modern.getByText('Link details',{exact:true}).click();
     const url=await modern.getByLabel('Private invitation link').inputValue();
     assert.equal(url,base+'/profile#friend='+friendCode);
     await page.goto(url);
     await modern.getByRole('heading',{name:"You've been invited!"}).waitFor();
     assert.equal(new URL(page.url()).hash,'');
     assert.equal(friendConnected,false,'opening the invite must not accept it');
     await page.reload();
     await modern.getByRole('heading',{name:"You've been invited!"}).waitFor();
     assert.equal(friendConnected,false,'reloading the invite must not accept it');
     await modern.getByRole('button',{name:'Accept friend & share stats'}).click();
     await modern.getByRole('button',{name:'Stats for Table Friend'}).waitFor();
     assert.equal(friendConnected,true);
     assert.equal(await modern.getByText('1 friend',{exact:true}).count(),1);
     assert.equal(friendActions.filter(a=>a==='friend-accept-stats').length,1);
     await page.screenshot({path:path.join(shots,'friends-hub-'+width+'.png'),fullPage:true,animations:'disabled'});
     const challengePage=await context.newPage();
     try{
      await challengePage.addInitScript(()=>{
       Object.defineProperty(AbortSignal,'any',{configurable:true,value:undefined});
       Object.defineProperty(AbortSignal,'timeout',{configurable:true,value:undefined});
      });
      await challengePage.route('**/api/pilehead',async route=>{
       const response=await route.fetch(),value=await response.json();
       if(value.game)value.extendedRivalriesAvailable=true;
       await route.fulfill({response,json:value});
      });
      await challengePage.goto(base+'/play#rival='+friendId);
      const rivals=challengePage.getByRole('region',{name:'Your rivals'});
      await rivals.getByRole('button',{name:'Challenge Table Friend'}).waitFor();
      assert.equal(new URL(challengePage.url()).hash,'#private-table');
      assert.equal(challengeSent,false,'profile link must not create a room or send an invitation');
      await rivals.getByRole('button',{name:'Challenge Table Friend'}).click();
      await challengePage.getByText('Challenge sent to Table Friend. Your friend can join from their Friends lobby.').waitFor();
      assert.equal(challengeSent,true);
      assert.match(new URL(challengePage.url()).searchParams.get('room'),/^[A-HJ-NP-Z2-9]{8}$/);
      await challengePage.screenshot({path:path.join(shots,'direct-rival-challenge.png'),fullPage:true,animations:'disabled'});
     }finally{await challengePage.close()}
     modernFriends=false;friendConnected=false;extendedOptedIn=false;extendedMutual=false;await page.reload();
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'friends panel fits viewport');
    if(width===360||width===1280)await page.screenshot({path:path.join(shots,'player-hq-signed-in-'+width+'.png'),fullPage:true,animations:'disabled'});
    await section.getByText('More profile options',{exact:true}).click();
    await section.getByRole('button',{name:'Copy guest preferences to account'}).click();
    await section.getByRole('heading',{name:'Hey, Guest Copy.'}).waitFor();
    await section.getByRole('button',{name:'Play with account preferences'}).click();
    await page.waitForURL('**/play');
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole('textbox',{name:'Your name'}).waitFor();
    await page.waitForFunction(expected=>document.querySelector('#private-table input[autocomplete="nickname"]')?.value===expected,'Guest Copy');
    assert.equal(await page.evaluate(()=>localStorage.getItem('stack-next-deck-theme-v1')),'refined');
    await page.getByRole('link',{name:'Your profile',exact:true}).click();
    await section.getByRole('button',{name:'Sign out'}).click();
    await section.getByRole('button',{name:'Continue with Google'}).waitFor();
    account={kind:'account',name:'Guest Copy',deck:'characters',expiresAt:new Date(Date.now()+30*86400000).toISOString()};
    await page.reload();
    await section.getByRole('button',{name:'Delete account',exact:true}).click();
    await section.getByRole('button',{name:'Cancel account deletion'}).click();
    assert.equal(accountActions.includes('delete'),false);
    await section.getByRole('button',{name:'Delete account',exact:true}).click();
    await section.getByRole('button',{name:'Delete account permanently'}).click();
    await section.getByRole('button',{name:'Continue with Google'}).waitFor();
    assert.deepEqual(accountActions,['login','preferences','import_guest','logout','delete']);
    console.log('PASS account browser UI: '+width+'px, simulated provider, reload, import, apply, logout and delete');
    if(width!==360&&width!==1280)continue;
    // Real mocked room server with the opt-in endpoint intercepted as a UI contract.
    // Server authorization and transaction semantics are covered by PostgreSQL CI.
    let linked=false,signedIn=true,progressionSelected=false;const consentActions=[];
    await context.route('**/api/pilehead',async route=>{
     const req=route.request(),input=req.postDataJSON();
     if(['history-status','history-link','history-unlink'].includes(input.action)){
      assert.match(req.headers().authorization||'',/^Bearer [A-Za-z0-9_-]+$/);
      assert.equal(input.round,1);
      if(input.action!=='history-status'){
       assert.equal(input.confirm,true);assert.ok(Number.isInteger(input.revision));
       consentActions.push(input.action);linked=input.action==='history-link';progressionSelected=linked&&input.progression===true;
      }
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,signedIn,linked:signedIn&&linked,progressionSelected:signedIn&&progressionSelected})});
     }
     const response=await route.fetch(),value=await response.json();
     if(value.game){value.historyAvailable=true;value.progressionAvailable=true;}
     await route.fulfill({response,json:value});
    });
    await page.goto(base+'/play');
    await page.locator('.lobby-mode-switch [data-mode="friends"]').click();
    await page.getByRole('textbox',{name:'Your name'}).fill('History player');
    await page.getByRole('button',{name:/Create a room/}).click();
    await page.waitForURL(/room=[A-HJ-NP-Z2-9]{8}/);
    await page.locator('.arena-menu summary').click();
    await page.getByRole('button',{name:'Settings',exact:true}).click();
    const modal=page.getByRole('dialog',{name:'Game settings'});
    const consent=modal.getByRole('region',{name:'Private round history'});
    await consent.getByRole('button',{name:'Save this round',exact:true}).waitFor();
    assert.deepEqual(consentActions,[],'opening settings must not opt in');
    await consent.getByRole('button',{name:'Save this round',exact:true}).click();
    await consent.getByText('This round is selected for your private history.').waitFor();
    await modal.getByRole('button',{name:'Back to table'}).click();
    await page.locator('.arena-menu summary').click();
    await page.getByRole('button',{name:'Settings',exact:true}).click();
    await consent.getByRole('button',{name:'Do not save this round'}).click();
    await consent.getByText('This round is not selected for your account.').waitFor();
    await consent.getByRole('button',{name:'Save round and earn XP'}).click();
    await consent.getByText('Also selected for account XP, if eligible when the round finishes.').waitFor();
    await consent.getByRole('button',{name:'Do not save this round'}).click();
    await consent.getByText('This round is not selected for your account.').waitFor();
    signedIn=false;await consent.getByRole('button',{name:'Refresh history status'}).click();
    await consent.getByText('Sign in on the', {exact:false}).waitFor();
    assert.equal(await consent.getByRole('button',{name:'Save this round',exact:true}).count(),0);
    assert.deepEqual(consentActions,['history-link','history-unlink','history-link','history-unlink']);
    console.log('PASS private history UI: '+width+'px, no auto-consent, explicit opt-in/revocation, signed-out state');
    // Quick Play must work on WebViews/Safari without modern AbortSignal helpers
    // and on a device with an inaccurate wall clock.
    await context.addInitScript(()=>{
     Object.defineProperty(AbortSignal,'any',{configurable:true,value:undefined});
     Object.defineProperty(AbortSignal,'timeout',{configurable:true,value:undefined});
     const now=Date.now.bind(Date);Date.now=()=>now()+3600000;
    });
    await page.goto(base+'/quick-play');
    await page.waitForURL('**/play#online-table');
    await page.getByText('Quick Play is not open yet.',{exact:false}).waitFor();
    assert.equal(await page.locator('.quick-play-panel').getAttribute('data-queue-phase'),'closed');
    assert.equal(await page.locator('.quick-play-matchup').isVisible(),true);
    assert.equal(await page.locator('.lobby-mode-switch [data-mode="solo"]').isVisible(),true);
    assert.equal(await page.locator('.lobby-mode-switch [data-mode="friends"]').isVisible(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'Quick Play must fit the viewport');
    assert.equal(await page.getByRole('button',{name:'Find opponent'}).count(),0);
    let queueState={state:'idle'},queueActions=[],failJoinOnce=true,blocked=false;
    const ticket='4c0c6815-e56b-4e6f-a6e3-000000000001',offer='5c0c6815-e56b-4e6f-a6e3-000000000001';
    const expiresAt=new Date(Date.now()+60000).toISOString();
    await context.route('**/api/matchmaking',async route=>{
     const req=route.request();
     if(req.method()==='POST'){
      const input=req.postDataJSON();queueActions.push(input.action);
      if(input.action==='join'){
       queueState={state:'waiting',ticket,expiresAt};
       if(failJoinOnce){failJoinOnce=false;return route.fulfill({status:503,body:'unknown outcome'})}
      }
      if(input.action==='status'&&queueState.state==='waiting')queueState={state:'offered',offer,expiresAt,ownReady:false,rivalReady:true};
      if(input.action==='accept')queueState={state:'assigned',offer,canRelease:false};
      if(input.action==='cancel')queueState={state:'idle'};
      if(input.action==='block'){blocked=true;return route.fulfill({json:{ok:true}})}
      if(input.action==='report'){assert.equal(input.reason,'harassment');return route.fulfill({json:{ok:true}})}
      if(input.action==='list-blocks')return route.fulfill({json:{ok:true,blocks:blocked?[{id:ticket,createdAt:new Date().toISOString()}]:[],next:null}});
      if(input.action==='unblock'){assert.equal(input.blockId,ticket);blocked=false;return route.fulfill({json:{ok:true}})}
      if(input.action==='recover')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({available:true,authorized:true,seat:{code:'ABCD2345',seat:0,session:'a'.repeat(43)}})});
     }
     await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({available:true,authorized:true,status:queueState,serverNow:Date.now(),moderationAvailable:true})});
    });
    await page.reload();await page.getByRole('button',{name:'Find opponent'}).waitFor();
    assert.equal(await page.locator('.quick-play-panel').getAttribute('data-queue-phase'),'idle');
    assert.deepEqual(queueActions,[]);
    await page.getByRole('button',{name:'Find opponent'}).click();
    await page.getByRole('alert').filter({hasText:'Could not confirm your request.'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Find opponent'}).isDisabled(),true,'unknown outcome must not permit a second mutation');
    await page.getByRole('button',{name:'Retry connection'}).click();
    await page.getByRole('button',{name:'Cancel search'}).waitFor();
    assert.deepEqual(queueActions,['join'],'retry is a read, not duplicate join');
    await page.getByRole('button',{name:'Cancel search'}).click();
    await page.getByRole('button',{name:'Find opponent'}).click();
    await page.getByRole('button',{name:'Accept match'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Accept match'}).isEnabled(),true,'ready check uses server clock even when device clock is ahead');
    await page.getByRole('button',{name:'Accept match'}).click();
    await page.waitForURL('**/play?room=ABCD2345');
    assert.equal(queueActions.filter(a=>a==='recover').length,1,'fresh acceptance automatically recovers one seat');
    await page.goto(base+'/play#online-table');
    await page.getByRole('button',{name:'Enter table'}).waitFor();
    await page.reload();await page.getByRole('button',{name:'Enter table'}).waitFor();
    assert.equal(queueActions.filter(a=>a==='recover').length,1,'existing assignments remain explicit after reload');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'queue fits viewport');
    assert.ok(queueActions.includes('cancel')&&queueActions.includes('accept'));
    const safety=page.getByRole('region',{name:'Player safety'});
    assert.ok(!queueActions.includes('block')&&!queueActions.includes('report'));
    await safety.getByText('Player safety',{exact:true}).click();
    await safety.getByRole('button',{name:'Report opponent',exact:true}).click();
    await safety.getByRole('button',{name:'Submit report'}).click();
    await safety.getByText('Report received.',{exact:false}).waitFor();
    await safety.getByRole('button',{name:'Block opponent',exact:true}).click();
    await safety.getByRole('button',{name:'Confirm block'}).click();
    await safety.getByText('Opponent blocked for future matchmaking.').waitFor();
    await safety.getByRole('button',{name:'Manage blocked opponents'}).click();
    await safety.getByRole('button',{name:/Unblock opponent/}).click();
    await safety.getByText('Block removed.').waitFor();
    assert.equal(blocked,false);
    await page.getByRole('button',{name:'Enter table'}).click();
    await page.waitForURL('**/play?room=ABCD2345');
    assert.equal(await page.evaluate(()=>localStorage.getItem('stack-next-room-ABCD2345')),'a'.repeat(43));
    assert.ok(!page.url().includes('a'.repeat(43)),'seat bearer must never enter URL');
    console.log('PASS Quick Play preview UI: '+width+'px, disabled route, explicit join, cancel, ready check, recovery after reload');



   }finally{await context.unrouteAll({behavior:'wait'});await context.close()}
  }
 }finally{if(browser)await browser.close();server.kill('SIGTERM')}
}
main().catch(e=>{console.error(e);process.exitCode=1});
