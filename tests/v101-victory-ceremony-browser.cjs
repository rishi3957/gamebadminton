/* Actual scored matches, native rigs and result/replay coexistence.
 * Fixed-step scheduling only; no injected match winner or player pose. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v101-ceremony';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.wav':'audio/wav'};
(async()=>{const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v101Step=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return Arena.getSnapshot();};';res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const native=process.env.NATIVE==='1',onlineGuest=!native,errors=[];
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const page=async()=>{const p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await p.goto('http://127.0.0.1:'+srv.address().port+'/?'+(native?'quality=low':'lite=1'));await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaReplay&&window.ArenaVictoryCeremony&&window.v101Step&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});return p;};
  const h=await page(),g=onlineGuest?await page():null;
  const snap=p=>p.evaluate(()=>Arena.getSnapshot());
  const verify=async(p,label,winner,teamSize)=>{
   const before=await snap(p),info=await p.evaluate(()=>Arena.getVictoryCeremonyInfo()),pose=await p.evaluate(()=>JSON.stringify(Arena.getReplayVisual()));
   assert.equal(info.winner,winner);assert.equal(info.winners.length,teamSize);assert.equal(info.finalists.length,teamSize);
   const result=p.locator('#result'),button=result.locator('[data-vc-open]'),dialog=p.locator('.arena-victory-ceremony');
   assert.ok(await button.isVisible());assert.equal(await dialog.isVisible(),false,'not automatic');
   for(const k of ['[data-replay-kind=full]','[data-replay-kind=winning]','[data-arena-replay]'])assert.ok(await result.locator(k).isVisible(),'existing replay action');
   await button.click();await dialog.waitFor({state:'visible',timeout:60000});assert.equal(await p.evaluate(()=>Arena.getBroadcastLock()?.kind),'ceremony');assert.equal(await p.evaluate(()=>Arena.isPaused()),true);
   assert.equal(await dialog.locator('[data-vc-winners]').textContent(),info.winners.map(a=>a.name).join(' + '));assert.equal(await dialog.locator('[data-vc-finalists]').textContent(),info.finalists.map(a=>a.name).join(' + '));assert.equal(await dialog.locator('[data-vc-score]').textContent(),(winner===0?info.score:info.score.slice().reverse()).join(' – '),'podium score follows champion/finalist order');
   if(native){
    const rendered=await p.evaluate(()=>{const c=document.querySelector('.arena-victory-ceremony canvas'),r=Arena.renderVictoryCeremony(c,3.9);return {r,png:c.toDataURL(),pose:JSON.stringify(Arena.getReplayVisual())};});
    assert.ok(rendered.r,'actual native ceremony frame');assert.equal(rendered.r.actors.length,teamSize*2);assert.ok(rendered.r.actors.slice(0,teamSize).every(a=>a.winner));assert.ok(rendered.r.actors.slice(teamSize).every(a=>!a.winner));assert.deepEqual(rendered.r.trophy,rendered.r.actors[0].hand,'trophy exactly follows solved grip');assert.ok(rendered.r.trophy[1]>1.8);
    assert.equal(rendered.pose,pose,'native visual pose restored');fs.writeFileSync(path.join(out,label+'-native.png'),Buffer.from(rendered.png.split(',')[1],'base64'));console.log('NATIVE AWARD FRAME',JSON.stringify({label,info,render:rendered.r}));
   }else{assert.equal(await dialog.getAttribute('data-vc-static'),'true');assert.equal(await p.evaluate(()=>ArenaVictoryCeremony.getInfo().complete),true);}
   await p.screenshot({path:path.join(out,label+'-hud.png')});const b=await dialog.locator('[data-vc-close]').boundingBox();assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=844&&b.y+b.height<=390,'exit fully visible');await dialog.locator('[data-vc-close]').click();
   assert.equal(await p.evaluate(()=>Arena.getBroadcastLock()),null);assert.equal(await p.evaluate(()=>Arena.isPaused()),false);assert.ok(await result.isVisible());assert.equal(await p.evaluate(()=>JSON.stringify(Arena.getReplayVisual())),pose);
   const after=await snap(p);for(const k of ['tick','matchId','points','gamesWon','shuttle'])assert.deepEqual(after[k],before[k],'authority unchanged '+k);assert.deepEqual(after.actors.map(a=>[a.x,a.z]),before.actors.map(a=>[a.x,a.z]));
   // Existing replay remains usable after the optional ceremony.
   await result.locator('[data-replay-kind=full]').click();const replay=p.locator('.arena-replay');await replay.waitFor({state:'visible'});await replay.locator('[data-rp-restart]').click();assert.equal(await p.evaluate(()=>ArenaReplay.getInfo().kind),'full');await replay.locator('[data-rp-close]').click();assert.equal(await p.evaluate(()=>Arena.getBroadcastLock()),null);
   console.log('V101 AWARD RESULT PASS',JSON.stringify({label,info,native,point:before.points,errors}));
  };
  for(const [mode,online] of [['singles',false],['doubles',true]]){
   await h.evaluate(({mode,online})=>{Arena.openMenu();if(online)Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:mode==='doubles'?[1,3]:[1]});Arena.startMatch({mode,target:7,games:1,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off',broadcastReplay:'on',footwork:'auto',multiplayer:online});ArenaCareer.hide();},{mode,online});
   assert.equal(await h.locator('[data-vc-open]').isVisible(),false);
   if(online&&g){await g.evaluate(()=>{Arena.connectNetwork({role:'guest',localSlot:1});ArenaCareer.hide();});await g.evaluate(s=>Arena.applySnapshot(s),await snap(h));}
   let s=await snap(h);for(let i=0;i<1600&&s.phase!=='result';i++){if(s.phase==='ready'&&s.server===0&&s.serverSlot===0)await h.keyboard.press('Space');s=await h.evaluate(n=>v101Step(n),online&&g?12:150);if(online&&g)await g.evaluate(s=>Arena.applySnapshot(s),s);}
   assert.equal(s.phase,'result');const expected=s.gamesWon[0]>s.gamesWon[1]?0:1,teamSize=mode==='doubles'?2:1;
   assert.equal(expected,online?0:1,'seeded actual winner');
   await verify(h,mode+(online?'-host':'-rival'),expected,teamSize);
   if(online&&g){await verify(g,'doubles-guest',1-expected,teamSize);await g.locator('[data-vc-open]').click();assert.equal(await g.evaluate(()=>Arena.getBroadcastLock()?.kind),'ceremony');assert.equal(await h.evaluate(()=>Arena.restartOnlineMatch()),true);await g.evaluate(s=>Arena.applySnapshot(s),await snap(h));await g.waitForFunction(()=>!ArenaVictoryCeremony.getInfo()&&!Arena.getBroadcastLock());assert.equal(await g.evaluate(()=>Arena.getStats().phase),'ready');}
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1});
