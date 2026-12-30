/* Real game/UI, fixed-step scheduling only. Every contact comes from the
   normal match or practice feed, never an injected shuttle or player pose. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v89-smart-buttons';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.wav':'audio/wav'};
(async()=>{const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v89Step=()=>{if(!paused)advanceSimulation(1/60);};window.v89Draw=()=>{if(renderer){paintAthleteShadows(performance.now());renderer.render(scene,camera);}else drawSoftware();};window.v89Contact=()=>({x:(shuttle.position.x-human.x)*human.side,h:shuttle.position.y,z:shuttle.position.z,eligible:!!flight&&flight.from===1&&legalLanding(flight)&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration),smart:contextSmart("smash",true),queue:queuedSmartIntent?.action??null,queued,stroke:human.stroke});';res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});const errors=[];
 try{
  const variants=process.env.NATIVE==='1'?[{width:844,height:390,mobile:true,native:true}]:[{width:844,height:390,mobile:true},{width:390,height:844,mobile:true},{width:960,height:640,mobile:false}];
  for(const config of variants){const {width,height,mobile,native}=config,tag=width+'x'+height+(native?'-native':''),p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await p.addInitScript(()=>localStorage.setItem('arena.shot-input-mode.v1','buttons'));await p.goto('http://127.0.0.1:'+server.address().port+'/?timingqa=1&'+(native?'quality=low':'lite=1'));await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&window.v89Step&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
   const group=mobile?'.touch-shots':'.shot-grid',click=async(action)=>{const e=p.locator(group+' [data-smart-button="'+action+'"]');if(mobile)await e.tap();else await e.click();};
   const start=async(options={})=>p.evaluate(o=>{Arena.openMenu();ArenaSwipeMode.set('buttons');window.events=[];if(!window.v89EventBound){Arena.on('shot',e=>window.events.push(e));window.v89EventBound=true;}Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off',footwork:'auto',...o});},options);
   const shown=()=>p.locator(group+' button:visible strong').allTextContents();
   await start();assert.deepEqual(new Set(await shown()),new Set(['SHORT SERVE','FLICK SERVE']));assert.equal(await p.locator(mobile?'#bhToggle':'#desktopBhToggle').isVisible(),false);
   await click('defend');assert.equal(await p.evaluate(()=>events.at(-1).stroke),'shortServe');assert.deepEqual(new Set(await shown()),new Set(['ATTACK','DEFEND','SMASH']));
   const rects=await p.locator(group+' button:visible').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,label:e.querySelector('strong').textContent}}));for(const r of rects){assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=width+1&&r.y+r.h<=height+1&&r.h>=38,'button inside viewport: '+JSON.stringify(r));}
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'shot controls disjoint');}
   await p.evaluate(()=>v89Draw());await p.screenshot({path:path.join(out,tag+'-rally.png')});
   await start();await click('attack');assert.equal(await p.evaluate(()=>events.at(-1).stroke),'flickServe');
   // Two real feeds: overhead backhand and low net lift. Wait for the
   // physical contact gate, then release the actual smart button.
   const cases=[];for(const [drill,action] of [['backhandSmash','smash'],['lift','smash'],['drive','attack'],['backhand','defend']]){
    await start({mode:'practice',drill,shotTraining:true});
    const c=await p.evaluate(drill=>{for(let i=0;i<800;i++){const q=v89Contact();if(q.eligible&&(drill!=='lift'||q.h<1.45)&&(drill!=='backhandSmash'||(q.x<-.20&&q.h>=1.65)))return q;v89Step();}return null;},drill);
    assert.ok(c,'actual eligible feed '+drill);await click(action);
    const e=await p.evaluate(()=>events.find(e=>e.slot===0&&!e.serve));assert.ok(e,'actual return '+drill);const qa=await p.evaluate(()=>Arena.getTimingQA().last);assert.equal(qa.smartIntent,action);assert.equal(qa.swipeIntent,null);
    if(drill==='backhandSmash')assert.equal(e.stroke,'backhandSmash');if(drill==='lift')assert.notEqual(e.stroke,'smash');if(action==='defend')assert.ok(['backhand','forehand','clear','net'].includes(e.stroke));cases.push({drill,action,contact:c,stroke:e.stroke,qa:qa.smartTechnique});
   }
   // J auto is disabled in Swipe, and incoming conditions alone never
   // produce a user return. Explicit keyboard shots still work.
   await p.evaluate(()=>{Arena.openMenu();ArenaSwipeMode.set('swipe');window.events=[];Arena.startMatch({mode:'practice',drill:'smash',shotTraining:true,footwork:'auto',difficulty:0,seed:42,graphics:'low',broadcastIntro:'off'});});
   assert.equal(await p.evaluate(()=>ArenaSwipeMode.get()),'swipe');assert.equal(await p.locator(mobile?'#bhToggle':'#desktopBhToggle').isVisible(),true);if(mobile){assert.equal(await p.locator('.touch-shots button:visible').count(),0);}
   assert.ok(await p.evaluate(()=>{for(let i=0;i<800;i++){if(v89Contact().eligible)return true;v89Step();}return false;}));
   await p.keyboard.press('j');assert.equal(await p.evaluate(()=>events.filter(e=>e.slot===0).length),0);assert.equal(await p.evaluate(()=>v89Contact().queued),null);assert.equal(await p.evaluate(()=>v89Contact().smart),null);
   await p.keyboard.press('4');assert.equal(await p.evaluate(()=>events.filter(e=>e.slot===0).length),1);assert.equal(await p.evaluate(()=>Arena.getTimingQA().last.smartIntent),null);
   // Guest chooses an ordinary allowed shot, with the existing transport
   // shape; a host fixture accepts that exact packet and launches through
   // its normal authority when its player is eligible.
   await start();await p.evaluate(()=>{window.sent=[];Arena.connectNetwork({role:'guest',localSlot:1,sendInput:e=>sent.push(e)});const s=Arena.getSnapshot();s.phase='ready';s.serverSlot=1;s.server=1;Arena.applySnapshot({...s,seq:900});});
   await click('defend');const packet=await p.evaluate(()=>sent.find(e=>e.action==='shot'));assert.equal(packet.shot,'drop');assert.ok(Number.isFinite(packet.power));assert.deepEqual(Object.keys(packet).sort(),['action','power','shot','technique']);
   await p.evaluate(()=>{Arena.disconnectNetwork();Arena.openMenu();Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off'});window.events=[];});
   // Normal match service remains host-authoritative; accepted packet
   // cannot serve for a non-serving guest or manufacture a contact.
   assert.equal(await p.evaluate(pkt=>Arena.receiveInput(1,{...pkt,seq:1}),packet),true);await p.evaluate(()=>v89Step());assert.equal(await p.evaluate(()=>events.length),0);assert.equal(await p.evaluate(()=>Arena.getSnapshot().phase),'ready');
   await click('attack');const online=await p.evaluate(pkt=>{let accepted=false;for(let i=0;i<600;i++){const s=Arena.getSnapshot();if(s.phase==='flight'&&s.flightFrom===0){Arena.receiveInput(1,{moveX:0,moveZ:0,assist:true});if(!accepted){accepted=Arena.receiveInput(1,{...pkt,seq:2});}}if(events.some(e=>e.slot===1&&!e.serve))break;v89Step();}return {accepted,event:events.find(e=>e.slot===1&&!e.serve),snapshot:Arena.getSnapshot()};},packet);assert.ok(online.accepted&&online.event,'host validates and launches concrete guest return');assert.equal(online.event.stroke,'drop');
   console.log('V89 SMART BROWSER PASS',JSON.stringify({tag,cases,rects,packet}));await p.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
