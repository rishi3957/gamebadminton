const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out='/tmp/v158-broadcast-artifacts';fs.mkdirSync(out,{recursive:true});
const fixture=`
window.v158View=()=>{updateCamera(.16,true);camera.updateMatrixWorld(true);renderer.render(scene,camera);return {mode:cameraMode,position:camera.position.toArray(),fov:camera.fov,framed:[...players.filter(p=>p.root.visible).flatMap(p=>[v(p.root.position.x,p.root.position.y+.10,p.root.position.z),v(p.root.position.x,p.root.position.y+2.05,p.root.position.z)]),shuttle.position.clone()].map(q=>q.project(camera).toArray())}};
window.v158Tick=n=>{for(let i=0;i<n;i++){if(phase==='result')break;advanceSimulation(1/60);}return Arena.getStats();};
window.v158FinishTick=()=>{updateCamera(.16,true);renderer.render(scene,camera);const p=gamesWon[0]>gamesWon[1]?human:cpu;return {phase,pointTimer,winner:p.label,head:p.pro?.bones.Head.getWorldPosition(v()).toArray(),hand:p.pro?.bones.LeftHand.getWorldPosition(v()).toArray()}};
`;
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(u.pathname==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 for(const [width,height,mobile] of [[960,640,false],[844,390,true],[390,844,true]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=low');await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&window.v158View&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});
  await p.evaluate(()=>{ArenaSwipeMode.set('swipe');Arena.startMatch({source:'quick',mode:'singles',target:7,difficulty:0,seed:42,opponent:'Mira',stadium:'jakarta',footwork:'manual',graphics:'low',broadcastIntro:'off'});ArenaCareer.hide();});
  await p.waitForFunction(()=>Arena.getStats().phase==='ready');
  assert.ok(await p.locator('#centerCam').isEnabled(),'camera switch works in swipe mode');
  const modes=[];
  for(let i=0;i<5;i++){
   if(i)await p.locator('#centerCam').click();
   const state=await p.evaluate(()=>v158View());modes.push(state.mode);
   for(const q of state.framed)assert.ok(Math.abs(q[0])<.98&&Math.abs(q[1])<.98&&Math.abs(q[2])<1,JSON.stringify({width,state}));
   assert.equal(await p.evaluate(()=>Arena.getCameraMode()),state.mode);
   await p.locator('#court').screenshot({path:out+'/camera-'+width+'-'+state.mode+'.png'});
  }
  assert.equal(new Set(modes).size,5);
  const board=await p.evaluate(()=>Arena.getBroadcastScore());assert.deepEqual(board.points,[0,0]);assert.equal(board.venue,'JAKARTA');assert.deepEqual(board.names,['YOU','MIRA']);
  assert.equal(await p.locator('#rivalName').textContent(),'Mira');
  // A real serve starts a physical rally. Cycle every preset after the
  // shuttle has travelled in flight, not just a set of static menu poses.
  await p.keyboard.press('Space');assert.equal(await p.evaluate(()=>Arena.getStats().phase),'flight');
  await p.evaluate(()=>v158Tick(15));
  for(const camera of modes){assert.equal(await p.evaluate(m=>Arena.setCameraMode(m),camera),true);const flightView=await p.evaluate(()=>v158View());assert.equal(flightView.mode,camera);for(const q of flightView.framed)assert.ok(Math.abs(q[0])<.98&&Math.abs(q[1])<.98&&Math.abs(q[2])<1,JSON.stringify({width,flightView}));}
  // Use normal simulation and only legal no-input actions: service timeout
  // gives the rival serve; the rival then wins real unreturned rallies.
  if(width===960){
   let state;for(let i=0;i<80;i++){state=await p.evaluate(()=>v158Tick(60));if(state.points[1]>=6||state.phase==='result')break;}
   assert.equal(state.points[1],6,JSON.stringify(state));const point=await p.evaluate(()=>Arena.getBroadcastScore());assert.equal(point.label,'MATCH POINT');assert.equal(await p.locator('#skillLabel').textContent(),'MATCH POINT');
   for(let i=0;i<30;i++){state=await p.evaluate(()=>v158Tick(30));if(state.phase==='ending'||state.phase==='result')break;}
   assert.equal(state.phase,'ending');await p.evaluate(()=>v158Tick(36));const reaction=await p.evaluate(()=>v158FinishTick());console.log('FINAL REACTION',reaction);assert.ok(reaction.hand?.every(Number.isFinite)&&reaction.head?.every(Number.isFinite));await p.locator('#court').screenshot({path:out+'/winning-reaction.png'});
   await p.evaluate(()=>v158Tick(200));await p.locator('#result').waitFor({state:'visible'});assert.equal(await p.evaluate(()=>Arena.getStats().phase),'result');assert.equal((await p.evaluate(()=>Arena.getBroadcastScore())).label,'MATCH COMPLETE');assert.match(await p.locator('#resultStats').textContent(),/Mira/);
  }
  assert.deepEqual(errors,[]);console.log('NATIVE BROADCAST CAMERAS + LIVE BOARD',width,height,modes);await ctx.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
