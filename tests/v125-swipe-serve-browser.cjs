// Real touch gestures, actual flight solver and casual room host/guest relay.
// The server adds read-only observations and deterministic online stepping.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),{sanitizeArenaInput}=require('../multiplayer.js');
const native=process.env.ARENA_NATIVE==='1';
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js'){
 const src=data.toString(),anchor="arenaEmit('shot',{stroke,";
 assert.ok(src.includes(anchor));data=src.replace(anchor,"if(serve){const c=netCrossing(flight);window.serveTrace={power,stroke,slot:players.indexOf(p),aim:serveSwipe?.aim??null,elevation:serveSwipe?.elevation??null,x:b.x,z:b.z,depth:-b.z*p.side,origin:start.z*p.side,length:serveSwipe?.length??null,net:c?.p.y,speed:shotSpeed,legal:legalLanding(flight)};}"+anchor);
 data+="\nwindow.qaSetServeDepth=depth=>{const pos=serviceStancePosition(human,human.x,human.side*(depth+.37),points[0],mode);human.x=pos.x;human.z=pos.z;human.vx=human.vz=0;positionBird();animatePlayer(human,0);updateCamera(0,true);return human.z*human.side-.37;};";
 if(!native)data=data.replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.qaStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return arenaSnapshot()};';
 }res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end()}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
 try{
 const errors=[],url='http://127.0.0.1:'+srv.address().port+'/?contactqa=1'+(native?'':'&lite=1');
 async function client(){const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('arena.self-court-sensitivity.v1','100'));await page.goto(url);await page.waitForFunction(()=>window.ArenaSwipeMode&&window.ArenaCareer&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});await page.evaluate(()=>document.querySelector('#court').addEventListener('pointermove',e=>window.lastServePointer={x:e.clientX,y:e.clientY}));const cdp=await ctx.newCDPSession(page);return {ctx,page,send:(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})};}
 const {page:p,send}=await client();
 async function start(page,mode='singles',input='swipe',multiplayer=false){await page.evaluate(({mode,input,multiplayer})=>{if(!multiplayer)Arena.openMenu();ArenaSwipeMode.set(input);Arena.startMatch({mode,footwork:'auto',seed:31,target:7,difficulty:0,graphics:'low',broadcastIntro:'off',multiplayer});ArenaCareer.hide();window.serveTrace=null;},{mode,input,multiplayer});await page.waitForFunction(()=>Arena.getSnapshot().phase==='ready');}
 async function gesture(page,dispatch,dx,dy,slow=false){
 const origin=await page.evaluate(({dx,dy})=>{const s=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court');for(const fy of [.58,.65,.5,.44,.72])for(const fx of [.46,.55,.37,.64,.3,.7]){const x=s.left+s.width*fx,y=s.top+s.height*fy;if(x+dx<s.left+3||x+dx>s.right-3||y+dy<s.top+3||y+dy>s.bottom-3||document.elementFromPoint(x,y)!==court)continue;const rects=[...document.querySelectorAll('.scoreboard,#serviceClock,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#trainingCoach,.court-chip,#powerDock>*:not(#assist),[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')];if(rects.some(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}))continue;return {x,y,id:3};}return null;},{dx,dy});assert.ok(origin,'free court start');
 await page.evaluate(()=>window.lastServePointer=null);await dispatch('touchStart',[origin]);if(slow){for(let i=1;i<=6;i++){await page.waitForTimeout(72);await dispatch('touchMove',[{...origin,x:origin.x+dx*i/6,y:origin.y+dy*i/6}]);}}else await dispatch('touchMove',[{...origin,x:origin.x+dx,y:origin.y+dy}]);
 await page.waitForFunction(()=>document.querySelector('#arena-swipe-feedback').dataset.selected&&document.querySelector('#arena-swipe-feedback .swipe-name').textContent==='SERVE');
 await page.waitForFunction(end=>window.lastServePointer&&Math.abs(lastServePointer.x-end.x)<1&&Math.abs(lastServePointer.y-end.y)<1,{x:origin.x+dx,y:origin.y+dy});
 const held=await page.evaluate(()=>({name:document.querySelector('#arena-swipe-feedback .swipe-name').textContent,power:+document.querySelector('#arena-swipe-power-meter').dataset.power}));assert.equal(held.name,'SERVE');
 await dispatch('touchEnd',[]);await page.waitForFunction(()=>document.querySelector('#arena-swipe-feedback').dataset.retained==='true');assert.equal(await page.locator('#arena-swipe-feedback .swipe-name').textContent(),'SERVE');return held;
 }
 const results={};
 for(const [name,dx,dy,slow,mode] of [['slow-left',-145,0,true,'singles'],['fast-left',-145,0,false,'singles'],['fast-right',145,0,false,'singles'],['up',0,-145,false,'singles'],['down',0,145,false,'singles'],['weak',-22,0,true,'singles'],['over',-230,0,false,'doubles']]){
  await start(p,mode);const held=await gesture(p,send,dx,dy,slow);await p.waitForFunction(()=>window.serveTrace);const row=await p.evaluate(()=>({trace:serveTrace,impact:Arena.getContactQA()?.[0]?.impacts.at(-1)?.error??null}));
  assert.ok(Math.abs(row.trace.power*100-held.power)<2,JSON.stringify({row,held}));if(native)assert.ok(row.impact<.006,JSON.stringify(row));
  results[name]=row.trace;console.log('SWIPE SERVE',name,JSON.stringify(row));
 }
 assert.ok(results['fast-left'].power>results['slow-left'].power+.08);
 assert.ok(Math.abs(results['fast-left'].depth-results['slow-left'].depth)<.035&&results['fast-left'].speed>results['slow-left'].speed);
 assert.ok(results['fast-right'].x>results['fast-left'].x+1.8);
 assert.ok(results.up.net>results.down.net+.15);assert.ok(Math.abs(results.up.depth-results.down.depth)<.035);
 assert.ok(!results.weak.legal||results.weak.net<1.55);
 assert.ok(!results.over.legal);
 // The same touch displacement delivers different targets at different
 // legal service stances. The persistent meter shows exactly what travels.
 for(const [key,depth,dx] of [['front',2.15,-100],['rear',5.05,-100],['tiny',2.15,-40],['rearLong',5.05,-177]]){
  await start(p,'singles');await p.evaluate(z=>qaSetServeDepth(z),depth);
  await gesture(p,send,dx,0,false);await p.waitForFunction(()=>window.serveTrace);
  const row=await p.evaluate(()=>({trace:serveTrace,hud:{...document.querySelector('#arena-swipe-distance-meter').dataset},impact:Arena.getContactQA()?.[0]?.impacts.at(-1)?.error??null}));
  assert.ok(Math.abs(row.trace.depth-(row.trace.length*13.4-row.trace.origin))<.06,JSON.stringify(row));
  assert.ok(Math.abs(+row.hud.targetDepth-row.trace.depth)<.06,JSON.stringify(row));
  await p.waitForTimeout(620);const retained=await p.evaluate(()=>{const e=document.querySelector('#arena-swipe-distance-meter');return {visible:!e.hidden&&getComputedStyle(e).display!=='none',...e.dataset}});
  assert.ok(retained.visible&&retained.targetDepth===row.hud.targetDepth,JSON.stringify(retained));
  if(native)assert.ok(row.impact<.006,JSON.stringify(row));
  results[key]=row.trace;console.log('V139 POSITION SERVE',key,JSON.stringify(row));
 }
 assert.ok(results.front.legal&&results.front.depth>1.98&&results.rear.depth<0&&!results.rear.legal&&results.tiny.depth<0&&!results.tiny.legal&&results.rearLong.legal,JSON.stringify(results));
 assert.ok(Math.abs(results.front.depth+results.front.origin-results.rear.depth-results.rear.origin)<.06);
 // Legacy actual keyboard controls still choose the two original animations.
 await start(p,'singles','buttons');await p.keyboard.down('q');await p.waitForTimeout(220);await p.keyboard.up('q');await p.waitForFunction(()=>window.serveTrace);assert.equal(await p.evaluate(()=>serveTrace.stroke),'shortServe');assert.equal(await p.evaluate(()=>serveTrace.aim),null);
 await start(p,'singles','buttons');await p.keyboard.down('k');await p.waitForTimeout(220);await p.keyboard.up('k');await p.waitForFunction(()=>window.serveTrace);assert.equal(await p.evaluate(()=>serveTrace.stroke),'flickServe');assert.equal(await p.evaluate(()=>serveTrace.aim),null);
 if(!native){
  const host=p,guestClient=await client(),guest=guestClient.page;let seq=0,packets=[];
  await guest.exposeFunction('relay',async input=>{const clean=sanitizeArenaInput({...input,seq:++seq},true);if(clean){const accepted=await host.evaluate(q=>Arena.receiveInput(1,q),clean);packets.push(clean);return accepted}});
  await guest.evaluate(()=>Arena.connectNetwork({role:'guest',localSlot:1,sendInput:relay}));
  for(const [key,dx,slow,sensitivity=60,self=100] of [['guestWeak',-22,true],['guestSlow',-145,true],['guestFast',-145,false],['guestOver',-230,false],['guestFineLow',-135,false,20],['guestFineHigh',-135,false,100],['guestGainLow',-20,false,200],['guestGainHigh',-20,false,1000],['guestSelf100',-100,false,60,100],['guestSelf400',-100,false,60,400]]){
   await guest.evaluate(({sensitivity,self})=>{ArenaSwipeMode.setSwipeSensitivity(sensitivity);ArenaSwipeMode.setSelfCourtSensitivity(self)},{sensitivity,self});
   await host.evaluate(()=>{Arena.openMenu();Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]})});
   await start(host,'singles','swipe',true);
   // Let the host perform a real weak serve and lose the point, so the guest serves legally.
   await gesture(host,send,-22,0,true);
   let snapshot=await host.evaluate(()=>qaStep(1));for(let i=0;i<850&&!(snapshot.phase==='ready'&&snapshot.serverSlot===1);i++)snapshot=await host.evaluate(()=>qaStep(1));
   assert.equal(snapshot.phase,'ready');assert.equal(snapshot.serverSlot,1);await guest.evaluate(s=>{ArenaSwipeMode.set('swipe');Arena.applySnapshot(s);ArenaCareer.hide()},snapshot);
   const n=packets.length;const held=await gesture(guest,guestClient.send,dx,0,slow);for(let i=0;i<40&&!packets.slice(n).some(q=>q.action==='shot');i++)await guest.waitForTimeout(25);const packet=packets.slice(n).find(q=>q.action==='shot');assert.ok(packet?.swipe?.serve&&Number.isFinite(packet.swipe.length),JSON.stringify(packets.slice(n)));assert.ok(Math.abs(held.power/100-packet.power)<.02);
   const after=await host.evaluate(()=>qaStep(1));const trace=await host.evaluate(()=>serveTrace);assert.equal(trace.slot,1);assert.equal(trace.power,packet.power);assert.equal(packet.swipe.selfCourtSensitivity,self);const cost=trace.origin/(self/100),budget=packet.swipe.length*13.4,desiredLength=Math.min(1.25,(budget<=cost?budget*self/100:trace.origin+budget-cost)/13.4);assert.ok(Math.abs(trace.length-desiredLength)<1e-7);assert.ok(key==='guestOver'?!trace.legal&&trace.speed<=270:Math.abs(trace.depth-(trace.length*13.4-trace.origin))<.06,JSON.stringify(trace));assert.equal(trace.aim,1);assert.ok(Math.abs(trace.elevation)<1e-9);console.log('GUEST SWIPE SERVE',JSON.stringify({packet,trace}));results[key]=trace;
   await guest.evaluate(s=>Arena.applySnapshot(s),after);const contact=await guest.evaluate(()=>({shown:!document.querySelector('#contactFeedback').hidden,grade:document.querySelector('#contactFeedbackGrade').textContent,powerGrade:document.querySelector('#contactFeedbackPower').textContent,label:document.querySelector('#arena-swipe-feedback .swipe-name').textContent,targetDepth:+document.querySelector('#arena-swipe-distance-meter').dataset.targetDepth}));
   assert.ok(contact.shown&&contact.grade==='SERVE HIT'&&contact.label==='SERVE',JSON.stringify(contact));assert.ok(Math.abs(contact.targetDepth-(trace.length*13.4-trace.origin))<.02,JSON.stringify(contact));const desired=trace.length*13.4-trace.origin;assert.equal(contact.powerGrade,desired<1.958?'NET / SHORT RISK':desired>6.722?'LONG SERVE RISK':'SERVE POWER');console.log('GUEST CONFIRMED SERVE',key,JSON.stringify(contact));
  }
  assert.ok(Math.abs(results.guestFast.depth-results.guestSlow.depth)<.04&&results.guestFast.speed>results.guestSlow.speed);assert.ok(results.guestFast.power>results.guestSlow.power+.08);
  assert.ok(results.guestFineHigh.length>results.guestFineLow.length+.17&&results.guestFineHigh.depth>results.guestFineLow.depth+2);assert.equal(await host.evaluate(()=>ArenaSwipeMode.getSwipeSensitivity()),60);
  assert.ok(results.guestSelf400.depth>results.guestSelf100.depth+1);assert.ok(results.guestGainHigh.length>results.guestGainLow.length+.2&&results.guestGainHigh.depth>results.guestGainLow.depth+2);
 }
 assert.deepEqual(errors,[]);console.log('V139 measured serve travel, position, sensitivity, guest and Buttons compatibility PASS');
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
