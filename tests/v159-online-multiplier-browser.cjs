// Two real browser game clients; local relay uses the same sanitization as
// casual room transport. The host alone simulates flight and actual contact.
// A fixed test clock already drives the host, so suspend its independent
// wall-clock watchdog to avoid double/variable simulation under CPU load.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),{sanitizeArenaInput}=require('../multiplayer.js');
(async()=>{
const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0').replace('function startHostHeartbeat(){if(!hostHeartbeat)hostHeartbeat=setInterval(hostRuntimeWatchdog,100);}','function startHostHeartbeat(){}')+'\nwindow.qaStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return arenaSnapshot()};window.qaHostFlight=()=>flight?{from:flight.from,length:flight.swipeLength,depth:flight.b.z,shot:flight.shot,x:flight.b.x,net:netCrossing(flight)?.p.y,legal:legalLanding(flight),speed:Math.hypot(flight.vx,flight.vy,flight.vz)*3.6}:null;';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
try{
 const errors=[],url='http://127.0.0.1:'+srv.address().port+'/?lite=1&timingqa=1',ctxs=await Promise.all([browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true})]),[host,guest]=await Promise.all(ctxs.map(c=>c.newPage()));
 for(const page of [host,guest]){page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.ArenaSwipeMode&&window.Arena&&window.qaStep);await page.evaluate(()=>{ArenaSwipeMode.set('swipe');window.hits=[];Arena.on('shot',e=>hits.push(e));});}
 let seq=0,packets=[];await guest.exposeFunction('relay',async input=>{const clean=sanitizeArenaInput({...input,seq:++seq},true);if(clean){packets.push(clean);return host.evaluate(p=>Arena.receiveInput(1,p),clean)}});
 const cdp=await ctxs[1].newCDPSession(guest),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await host.evaluate(()=>Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]}));await guest.evaluate(()=>Arena.connectNetwork({role:'guest',localSlot:1,sendInput:relay}));
 const results=[];
 for(let [name,distance,slow,dx,dy,sensitivity=100,powerSensitivity=100,velocitySensitivity=100,velocityPowerSensitivity=100,launchMultiplier=1] of [['launch-normal',124,false,0,1],['launch-low',124,false,0,1,100,100,100,100,.75],['launch-above-normal',124,false,0,1,100,100,100,100,1.5],['velocity-gain-zero',124,false,0,1,100,100,100,0,1]]){
  await guest.evaluate(([l,p,v,g,m])=>{ArenaSwipeMode.setSwipeSensitivity(l);ArenaSwipeMode.setSwipePowerSensitivity(p);ArenaSwipeMode.setSwipeVelocitySensitivity(v);ArenaSwipeMode.setSwipeVelocityPowerSensitivity(g);ArenaSwipeMode.setSwipeMultipliers({launch:m});},[sensitivity,powerSensitivity,velocitySensitivity,velocityPowerSensitivity,launchMultiplier]);
  await host.evaluate(()=>{Arena.startMatch({mode:'singles',multiplayer:true,footwork:'auto',seed:42,target:7,difficulty:0});hits.length=0;});const ready=await host.evaluate(()=>qaStep(1));await guest.evaluate(s=>Arena.applySnapshot(s),ready);
  await host.keyboard.press('Space');const served=await host.evaluate(()=>qaStep(1));assert.equal(served.phase,'flight');await guest.evaluate(s=>Arena.applySnapshot(s),served);
  // Advance to a genuine high flick-serve return. The guest auto-footwork
  // drives toward the actual receiving marker as normal.
  let s=await host.evaluate(()=>qaStep(24));await guest.evaluate(s=>Arena.applySnapshot(s),s);
  if(name.startsWith('min-power-')){const full=await guest.evaluate(()=>{const s=document.querySelector('#stage');return Math.max(160,Math.min(s.clientWidth,s.clientHeight)*.55)});distance=name==='min-power-full'?full:full+20;}
  const start=await guest.evaluate(()=>{const r=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court');for(const fy of [.35,.42,.48,.55])for(const fx of [.5,.45,.55,.4,.6]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)===court)return {x,y,id:4};}return null;});assert.ok(start);
  const from=packets.length;await send('touchStart',[start]);if(slow){for(let i=1;i<=8;i++){await guest.waitForTimeout(Math.max(20,distance/2));await send('touchMove',[{...start,x:start.x+dx*distance*i/8,y:start.y+dy*distance*i/8}]);}}else await send('touchMove',[{...start,x:start.x+dx*distance,y:start.y+dy*distance}]);await send('touchEnd',[]);
  await guest.waitForFunction(()=>document.querySelector('#arena-swipe-trail').dataset.visible==='false');
  const packet=packets.slice(from).find(p=>p.action==='shot');assert.ok(packet?.swipe,JSON.stringify(packets.slice(from)));assert.equal(packet.swipe.type,dy>0?'smash':'forehand');assert.ok(Number.isFinite(packet.swipe.length));
  for(let i=0;i<240;i++){s=await host.evaluate(()=>qaStep(1));if(s.flightFrom===1||s.phase==='point')break;}
  const hit=await host.evaluate(()=>hits.find(e=>e.side===1&&!e.serve));assert.ok(hit,JSON.stringify({packet,phase:s.phase,msg:s.message}));
  await guest.evaluate(s=>Arena.applySnapshot(s),s);const outgoing=await host.evaluate(()=>qaHostFlight());assert.equal(outgoing.from,1);assert.equal(outgoing.length,packet.swipe.length);results.push({name,packet,hit,outgoing});console.log('ONLINE SWIPE CONTACT',JSON.stringify(results.at(-1)));
 }
 const [normal,low,high,zero]=results;assert.equal(low.packet.swipe.launchMultiplier,.75);assert.equal(high.packet.swipe.launchMultiplier,1);
 assert.equal(low.packet.swipe.length,normal.packet.swipe.length);assert.equal(low.outgoing.shot,normal.outgoing.shot);assert.equal(high.outgoing.shot,normal.outgoing.shot);
 assert.ok(Math.abs(low.packet.power-normal.packet.power)<.015);assert.ok(Math.abs(low.outgoing.speed/normal.outgoing.speed-.75)<.04,JSON.stringify({normal,low}));
 assert.ok(Math.abs(high.outgoing.speed/normal.outgoing.speed-1)<.05);assert.ok(Math.abs(low.outgoing.depth)<Math.abs(normal.outgoing.depth)-.2);assert.equal(await host.evaluate(()=>ArenaSwipeMode.getSwipeMultipliers().launch),1);
 assert.equal(zero.packet.swipe.launchMultiplier,.75);assert.ok(zero.packet.power<normal.packet.power-.1);assert.equal(zero.packet.swipe.length,normal.packet.swipe.length);assert.ok(zero.outgoing.speed<normal.outgoing.speed*.9);assert.deepEqual(errors,[]);console.log('REAL GUEST MULTIPLIER, HOST PHYSICAL LAUNCH, ZERO VELOCITY GAIN AND ONLINE CAP PASS');
}finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
