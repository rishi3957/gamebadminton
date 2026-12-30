/* Explicit live QA using two isolated browser contexts and the checked-in
   public client config; this creates ONE temporary private room and leaves
   it in finally. Not part of offline npm test or a load test. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
if(process.env.ARENA_LIVE_TEST!=='1')throw Error('Set ARENA_LIVE_TEST=1 to run live Supabase room QA.');
(async()=>{
 let srv=null,url=process.env.ARENA_URL;
 if(!url){
  srv=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));url='http://127.0.0.1:'+srv.address().port+'/';
 }
 const opts={headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']};
 if(process.env.HTTPS_PROXY)opts.proxy={server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'};
 const browser=await chromium.launch(opts),contexts=[],pages=[],errors=[];
 const locator=(p,q)=>p.locator('.arena-online '+q),status=p=>locator(p,'.arena-online-status').textContent();
 const wait=(p,fn,arg=null,timeout=35000)=>p.waitForFunction(fn,arg,{timeout});
 async function peer(name,href){
  const context=await browser.newContext({viewport:{width:900,height:650},ignoreHTTPSErrors:!!process.env.HTTPS_PROXY});contexts.push(context);
  await context.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
  const page=await context.newPage();pages.push(page);
  page.on('pageerror',e=>errors.push(name+': '+e.message));page.on('console',m=>{if(['error','warning'].includes(m.type())&&/arena online|realtime/i.test(m.text()))console.log(name+' transport:',m.text().slice(0,150));});
  const dest=new URL(href);dest.searchParams.set('lite','1');await page.goto(dest.href,{timeout:45000});
  await wait(page,()=>window.Arena&&window.ArenaMultiplayer,null,45000);
  return page;
 }
 try{
  const host=await peer('Host',url);await host.evaluate(()=>ArenaMultiplayer.open({mode:'singles',target:7,games:1,difficulty:0,footwork:'auto'}));
  await locator(host,'[name=displayName]').fill('Arena QA Host');await locator(host,'[data-action=create]').click();
  await wait(host,()=>ArenaMultiplayer.network?.readyTransport||document.querySelector('.arena-online-status')?.dataset.state==='error');
  assert.ok(await host.evaluate(()=>ArenaMultiplayer.network?.readyTransport),await status(host));
  const invite=await locator(host,'.arena-online-invite-link').inputValue(),code=new URL(invite).searchParams.get('room');assert.match(code,/^\d{6}$/);assert.equal(new URL(invite).searchParams.has('lite'),false);
  await locator(host,'[data-invite-action=copy-link]').click();await wait(host,()=>document.querySelector('.arena-online-share-feedback').textContent.length>0);
  const copied=await host.evaluate(async()=>{try{return await navigator.clipboard.readText();}catch{return null;}});if(copied!==null)assert.equal(copied,invite);
  const guest=await peer('Guest',invite);await guest.locator('.arena-online').waitFor({state:'visible'});assert.equal(await locator(guest,'[name=code]').inputValue(),code);
  assert.equal(await guest.evaluate(()=>ArenaMultiplayer.network),null,'invite never signs in or joins until requested');
  await locator(guest,'[name=displayName]').fill('Arena QA Guest');await locator(guest,'[data-action=join]').click();
  await wait(guest,()=>ArenaMultiplayer.network?.readyTransport||document.querySelector('.arena-online-status')?.dataset.state==='error');
  assert.ok(await guest.evaluate(()=>ArenaMultiplayer.network?.readyTransport),await status(guest));
  const ids=await Promise.all([host,guest].map(p=>p.evaluate(()=>ArenaMultiplayer.network.user.id)));assert.notEqual(ids[0],ids[1],'distinct guest sessions');
  await wait(host,()=>ArenaMultiplayer.network.room.members.length===2);
  assert.match(await locator(host,'.arena-online-occupancy').textContent(),/2 \/ 2 connected/);
  console.log('LIVE private room created and joined via invite; both independent authenticated transport channels subscribed');
  await locator(host,'[data-action=ready]').click();await locator(guest,'[data-action=ready]').click();
  await wait(host,()=>!document.querySelector('.arena-online [data-action=start]').disabled);
  await locator(host,'[data-action=start]').click();
  await Promise.all([host,guest].map(p=>wait(p,()=>ArenaMultiplayer.network?.active&&Arena.getStats().phase==='ready')));
  await wait(guest,()=>Arena.getSnapshot().actors[0].visible);
  const initial=await host.evaluate(()=>Arena.getSnapshot().actors[1].x);
  await guest.keyboard.down('ArrowLeft');await guest.waitForTimeout(600);await guest.keyboard.up('ArrowLeft');
  await wait(host,x=>Math.abs(Arena.getSnapshot().actors[1].x-x)>.1,initial,10000);
  const moved=await host.evaluate(()=>Arena.getSnapshot().actors[1].x);console.log('LIVE guest movement applied on host',Math.abs(moved-initial).toFixed(2)+'m');
  await guest.waitForTimeout(600);await host.keyboard.press('Space');await wait(host,()=>Arena.getStats().phase==='flight',null,10000);
  await wait(guest,()=>Arena.getStats().phase==='flight',null,10000);
  await guest.keyboard.press('4'); // real guest return input queued by host
  await wait(host,()=>Arena.getSnapshot().actors[1].hits>0||Arena.getStats().points.some(n=>n>0),null,20000);
  const returned=await host.evaluate(()=>Arena.getSnapshot().actors[1].hits>0);assert.ok(returned,'guest return was a real authoritative hit');
  console.log('LIVE host serve mirrored, guest return accepted by host physics');
  await wait(host,()=>Arena.getStats().points.some(n=>n>0),null,20000);await wait(guest,()=>Arena.getStats().points.some(n=>n>0),null,20000);
  const [home,away]=await Promise.all([host,guest].map(p=>p.evaluate(()=>Arena.getStats().points)));assert.deepEqual(home,away.slice().reverse());console.log('LIVE scores mirrored',JSON.stringify([home,away]));
  assert.deepEqual(errors,[]);console.log('LIVE TWO ISOLATED BROWSER ONLINE PASS');
 }finally{
  for(const p of pages.reverse())try{await p.evaluate(async()=>{await ArenaMultiplayer?.leave?.();});}catch(e){console.log('Temporary room leave cleanup',e.message);}
  for(const c of contexts)await c.close().catch(()=>{});await browser.close();if(srv)srv.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
