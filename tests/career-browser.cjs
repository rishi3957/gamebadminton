/* Optional real-browser regression. Run with Playwright installed and CHROMIUM_PATH
 * pointing to a Chromium executable, or with CHROMIUM_PACKAGE pointing to a
 * compatible @sparticuz/chromium module. No network account or live rooms used. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const out=process.env.CAREER_SCREENSHOTS||'/tmp/arena-career-browser';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(err,data)=>err?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/?lite=1';
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  await page.goto(url);await page.waitForSelector('#arena-career');
  const state=()=>page.evaluate(()=>ArenaCareer.getState());
  const stats=()=>page.evaluate(()=>Arena.getStats());
  const nav=id=>page.locator('.ac-nav [data-view="'+id+'"]').tap();
  const action=id=>page.locator('#arena-career [data-action="'+id+'"]').tap();
  const pref=(id,val)=>page.locator('[data-pref="'+id+'"]').selectOption(val);
  await pref('mode','doubles');await pref('target','15');await page.reload();
  await page.waitForSelector('[data-pref="mode"]');
  assert.equal(await page.locator('[data-pref="mode"]').inputValue(),'doubles');
  assert.equal(await page.locator('[data-pref="target"]').inputValue(),'15');
  await page.screenshot({path:out+'/01-mobile-quick.png'});
  await nav('cup');await pref('cupVenue','tokyo');await pref('cupClass','world');
  await action('cup-new');const cup=(await state()).cup;
  assert.equal(cup.venue,'tokyo');assert.equal(cup.class,'world');assert.equal(cup.target,21);assert.equal(cup.games,3);
  await action('cup-match');await page.waitForFunction(()=>Arena.getStats().phase==='ready');
  const court=await stats();assert.equal(court.mode,'singles');assert.equal(court.target,21);assert.equal(court.games,3);assert.equal(court.difficulty,2);
  await page.locator('#pause').tap();await page.locator('#quit').tap();
  assert.deepEqual((await state()).cup,cup);assert.equal((await state()).history.length,0);
  await action('cup-reset');await page.screenshot({path:out+'/02-withdraw-confirm.png'});
  assert.deepEqual((await state()).cup,cup);await action('cup-cancel');assert.deepEqual((await state()).cup,cup);
  await page.reload();await page.waitForSelector('.ac-nav');await nav('cup');
  assert.deepEqual((await state()).cup,cup);await action('cup-reset');await action('cup-confirm');
  assert.equal((await state()).cup.status,'out');assert.equal((await state()).cupHistory.length,1);
  await page.reload();await page.waitForSelector('.ac-nav');await nav('cup');
  assert.equal((await state()).cupHistory[0].abandoned,true);assert.deepEqual((await state()).cupHistory[0].rounds,cup.rounds);
  await page.screenshot({path:out+'/03-withdraw-history.png'});
  await nav('locker');await page.locator('[data-locker-section=gear]').tap();await page.locator('[data-item="shirt-blue"]').tap();assert.equal((await state()).coins,0);assert.equal((await state()).cosmetics.shirtColor,'#befa68');
  await action('claim');assert.equal((await state()).coins,30);
  await page.screenshot({path:out+'/04-locker.png'});
  await nav('practice');await pref('trainingFootwork','manual');await page.locator('[data-drill="net"]').tap();
  await page.waitForFunction(()=>Arena.getStats().mode==='practice'&&Arena.getStats().practiceFeeds>=1);
  const first=await stats();assert.equal(first.drill,'net');
  await page.locator('#pause').tap();await page.locator('#restart').tap();const restarted=await stats();
  assert.notEqual(restarted.matchId,first.matchId);assert.equal(restarted.practiceReturns,0);assert.equal(restarted.drillFaults,0);
  await page.waitForFunction(()=>Arena.getStats().drillFaults>=1,{},{timeout:30000});
  const real=await stats();await page.locator('#pause').tap();await page.locator('#quit').tap();
  await page.waitForSelector('#arena-career');
  const saved=await state();assert.equal(saved.history[0].drill,'net');assert.equal(saved.history[0].matchId,restarted.matchId);assert.equal(saved.history[0].returns,real.practiceReturns);assert.equal(saved.history[0].xp,0);
  assert.equal(saved.practice,1);await page.screenshot({path:out+'/05-training-record.png'});
  await page.reload();await page.waitForSelector('.ac-nav');await nav('practice');
  assert.equal((await state()).history[0].matchId,restarted.matchId);assert.match(await page.locator('[data-drill="net"]').innerText(),/1 session.*0 returns/s);
  await nav('home');await pref('mode','singles');await pref('target','7');await pref('difficulty','0');
  await action('start');await page.waitForFunction(()=>Arena.getStats().phase==='ready');
  await page.locator('#pause').tap();await page.locator('#quit').tap();
  assert.equal((await state()).history.length,1,'abandoned match must not receive reward');
  // Play real 7-point matches against easy CPU. Intentionally miss returns:
  // this validates reward accounting without injecting artificial engine results.
  async function loseMatch(){
   const until=Date.now()+120000;
   while(Date.now()<until){
    const s=await stats();if(s.phase==='result')return s;
    if(s.phase==='ready'&&await page.evaluate(()=>Arena.getSnapshot().serverSlot===0))await page.locator('[data-mobile-shot="forehand"]').tap();
    await page.waitForTimeout(150);
   }
   throw Error('Match did not finish naturally');
  }
  await action('start');const finished=await loseMatch();const one=await state();
  assert.equal(one.history[0].matchId,finished.matchId);assert.equal(one.history.length,2);
  await page.screenshot({path:out+'/06-quick-result.png'});
  await page.locator('#retry').tap();const rematch=await stats();assert.notEqual(rematch.matchId,finished.matchId);
  const second=await loseMatch();const two=await state();
  assert.equal(two.history.length,3);assert.equal(two.history[0].matchId,second.matchId);
  assert.equal(two.history[1].matchId,finished.matchId);
  console.log('Actual completed scores (original and rematch):',finished.points,second.points);
  await page.screenshot({path:out+'/07-rematch-result.png'});
  await page.locator('#menu').tap();await nav('profile');await page.getByText('Recent sessions').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/09-profile-history.png'});
  // A separate isolated synthetic wallet tests the shop without fabricating match rewards.
  const gear=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await gear.goto(url);await gear.waitForSelector('#arena-career');
  await gear.evaluate(()=>{const d=ArenaCareerEngine.fresh();d.coins=250;localStorage.setItem(ArenaCareerEngine.KEY,JSON.stringify(d));});
  await gear.reload();await gear.waitForSelector('.ac-nav');
  await gear.locator('.ac-nav [data-view="locker"]').tap();await gear.locator('[data-locker-section=gear]').tap();
  await gear.locator('[data-item="shirt-blue"]').tap();
  const equipped=await gear.evaluate(()=>ArenaCareer.getState());assert.equal(equipped.coins,150);assert.equal(equipped.cosmetics.shirtColor,'#4599ff');
  await gear.locator('[data-item="shirt-lime"]').tap();await gear.locator('[data-item="shirt-blue"]').tap();
  assert.equal((await gear.evaluate(()=>ArenaCareer.getState())).coins,150);
  await gear.reload();await gear.waitForSelector('.ac-nav');await gear.locator('.ac-nav [data-view="locker"]').tap();await gear.locator('[data-locker-section=gear]').tap();
  assert.equal(await gear.locator('[data-item="shirt-blue"]').getAttribute('aria-pressed'),'true');
  await gear.locator('[data-item="shirt-blue"]').scrollIntoViewIfNeeded();await gear.screenshot({path:out+'/08-landscape-equipped.png'});await gear.close();
  assert.deepEqual(pageErrors,[]);
  console.log('REAL BROWSER PASS: 390×844 touch; persisted prefs, Tokyo/world cup cancel/withdraw/history, locker lock/claim, real net drill restart and zero-return result, uncredited abandoned match.');
  console.log('Actual drill stats:',JSON.stringify(real));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
