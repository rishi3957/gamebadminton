// Two real browser game clients; local relay uses the same sanitization as
// casual room transport. The host alone simulates flight and actual contact.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),{sanitizeArenaInput}=require('../multiplayer.js');
(async()=>{
const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.qaStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return arenaSnapshot()};window.qaHostFlight=()=>flight?{time:flight.t,plan:flight.plan.t*flight.duration,contact:flight.plan.c.toArray?.()||flight.plan.c}:null;';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
try{
 const errors=[],url='http://127.0.0.1:'+srv.address().port+'/?lite=1&timingqa=1',ctxs=await Promise.all([browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true})]),[host,guest]=await Promise.all(ctxs.map(c=>c.newPage()));
 for(const page of [host,guest]){page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.ArenaSwipeMode&&window.Arena&&window.qaStep);await page.evaluate(()=>{ArenaSwipeMode.set('swipe');window.hits=[];Arena.on('shot',e=>hits.push(e));});}
 let seq=0,packets=[];await guest.exposeFunction('relay',async input=>{const clean=sanitizeArenaInput({...input,seq:++seq},true);if(clean){packets.push(clean);return host.evaluate(p=>Arena.receiveInput(1,p),clean)}});
 const cdp=await ctxs[1].newCDPSession(guest),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await host.evaluate(()=>Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]}));await guest.evaluate(()=>Arena.connectNetwork({role:'guest',localSlot:1,sendInput:relay}));
 const results=[];
 for(const slow of [true,false]){
  await host.evaluate(()=>{Arena.startMatch({mode:'singles',multiplayer:true,footwork:'auto',seed:42,target:7,difficulty:0});hits.length=0;});const ready=await host.evaluate(()=>qaStep(1));await guest.evaluate(s=>Arena.applySnapshot(s),ready);
  await host.keyboard.press('Space');const served=await host.evaluate(()=>qaStep(1));assert.equal(served.phase,'flight');await guest.evaluate(s=>Arena.applySnapshot(s),served);
  // Advance to a genuine high flick-serve return. The guest auto-footwork
  // drives toward the actual receiving marker as normal.
  let s=await host.evaluate(()=>qaStep(24));await guest.evaluate(s=>Arena.applySnapshot(s),s);
  const start=await guest.evaluate(()=>{const r=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court');for(const fy of [.35,.42,.48,.55])for(const fx of [.5,.45,.55,.4,.6]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)===court)return {x,y,id:4};}return null;});assert.ok(start);
  const from=packets.length;await send('touchStart',[start]);if(slow){for(let i=1;i<=6;i++){await guest.waitForTimeout(74);await send('touchMove',[{...start,y:start.y+78*i/6}]);}}else await send('touchMove',[{...start,y:start.y+78}]);await send('touchEnd',[]);
  await guest.waitForFunction(()=>document.querySelector('#arena-swipe-trail').dataset.visible==='false');
  const packet=packets.slice(from).find(p=>p.action==='shot');assert.ok(packet?.swipe,JSON.stringify(packets.slice(from)));assert.equal(packet.swipe.type,'smash');
  for(let i=0;i<240;i++){s=await host.evaluate(()=>qaStep(1));if(s.flightFrom===1||s.phase==='point')break;}
  const hit=await host.evaluate(()=>hits.find(e=>e.side===1&&!e.serve));assert.ok(hit,JSON.stringify({packet,phase:s.phase,msg:s.message}));
  await guest.evaluate(s=>Arena.applySnapshot(s),s);results.push({slow,packet,hit});console.log('ONLINE SWIPE CONTACT',JSON.stringify(results.at(-1)));
 }
 assert.ok(results[1].packet.power>results[0].packet.power+.08);assert.ok(results[1].packet.swipe.velocity>results[0].packet.swipe.velocity);assert.notEqual(results[0].hit.stroke,results[1].hit.stroke);assert.deepEqual(errors,[]);console.log('V119 guest gesture, bounded room relay, host contact and different strokes PASS');
}finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
