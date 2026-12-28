/* Real offline normal/practice WebGL (or Lite) runtime, no fabricated gameplay state. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-v50-court';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json'})[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE),lite=process.env.ARENA_LITE==='1';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1'+(lite?'&lite=1':''));
 await p.waitForFunction(lite=>window.ArenaCareer&&(lite?!Arena.getGraphics().webgl:Arena.getGraphics().modelStatus==='ready'),lite,{timeout:60000});
 assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),!lite);
 const read=()=>p.evaluate(()=>({q:Arena.getCourtPresentationQA(),s:Arena.getSnapshot(),text:document.querySelector('#callout').textContent,tag:document.querySelector('#landingTag').hidden?null:document.querySelector('#landingTag').textContent}));
 const wait=fn=>p.waitForFunction(fn,null,{timeout:30000});
 const start=async opts=>{await p.evaluate(opts=>{Arena.startMatch(opts);window.__land=[];if(window.__off)window.__off();window.__off=Arena.on('shuttleLand',e=>window.__land.push({event:e,shuttle:Arena.getSnapshot().shuttle.position}));},opts);await wait(()=>Arena.getSnapshot().phase==='ready');};
 const save=async name=>p.screenshot({path:path.join(out,name+'.png')});
 const validateService=r=>{const s=r.s,q=r.q;assert.equal(q.service.slot,s.serverSlot);assert.equal(q.service.ring[0],q.service.actor[0]);assert.equal(q.service.ring[2],q.service.actor[1]);const side=s.serverSlot%2===0?1:-1,sign=side*(s.points[s.server]%2===0?1:-1),w=s.mode==='doubles'?3.05:2.59,max=s.mode==='doubles'?5.94:6.7;assert.deepEqual(q.service.zone,[-sign*w/2,-side*(1.98+max)/2,w,max-1.98]);assert.deepEqual(q.service.origin,[sign*w/2,side*(1.98+max)/2,w,max-1.98]);};
 await start({mode:'doubles',target:21,difficulty:1,footwork:'manual',camera:'action',graphics:'low',seed:5});
 await wait(()=>Arena.getCourtPresentationQA().athleteState==='SERVING'&&Arena.getCourtPresentationQA().service?.slot===0);
 const serve=await read();validateService(serve);assert.equal(serve.q.landing,null);assert.equal(serve.q.contactMarker,false);await save('serve');
 await p.locator('[data-mobile-shot=forehand]').tap();
 await wait(()=>Arena.getSnapshot().phase==='flight');assert.equal((await read()).q.service,null);
 await wait(()=>Arena.getCourtPresentationQA().landing?.kind==='in');
 const landed=await read(),events=await p.evaluate(()=>window.__land);assert.ok(events.length);
 const event=events.at(-1);assert.equal(event.event.reason,'Shuttle lands in');
 assert.ok(Math.abs(landed.q.landing.x-event.shuttle[0])<1e-8&&Math.abs(landed.q.landing.z-event.shuttle[2])<1e-8);
 assert.deepEqual(landed.q.landing.ring,[event.shuttle[0],.060,event.shuttle[2]]);assert.equal(landed.q.landing.color,'85dfff');assert.equal(landed.q.contactMarker,false);await save('landing-in');
 await wait(()=>Arena.getSnapshot().phase==='ready'&&!Arena.getCourtPresentationQA().landing&&Arena.getCourtPresentationQA().service);
 const next=await read();validateService(next);
 // Actual jump while in flight; observe grounded transition, not a guessed status.
 await start({mode:'practice',drill:'defense',footwork:'auto',camera:'action',difficulty:1,graphics:'low',seed:5});
 await wait(()=>Arena.getSnapshot().phase==='flight');
 await p.locator('#jump').tap();await wait(()=>Arena.getCourtPresentationQA().athleteState==='AIRBORNE');
 const jump=await read();assert.ok(jump.s.actors[0].motion.jump>0);await save('airborne');
 await wait(()=>Arena.getSnapshot().actors[0].motion.jump===0);
 // A real natural contact plus hold/release on auto footwork, overcharge
 // clear creates out-of-court endpoint; repeat ordinary feeds as necessary.
 const cdp=await p.context().newCDPSession(p);
 // Wrong service half via actual held joystick; keep both shaded boxes
 // unchanged and report the actual ground fault (not OUT or a green hit).
 await start({mode:'singles',target:21,difficulty:1,footwork:'manual',camera:'action',graphics:'low',seed:7});
 await wait(()=>Arena.getCourtPresentationQA().service?.slot===0);
 const j=await p.locator('#joystick').boundingBox(),move={x:j.x+j.width*.08,y:j.y+j.height*.5,id:2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move]});
 await wait(()=>Arena.getSnapshot().actors[0].x<-.25);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const wrongSide=await read();validateService(wrongSide);assert.ok(wrongSide.q.service.actor[0]<0);
 await p.locator('[data-mobile-shot=forehand]').tap();
 await wait(()=>Arena.getCourtPresentationQA().landing?.kind==='fault');
 const fault=await read();assert.equal(fault.q.landing.label,'SERVICE FAULT');assert.equal(fault.q.contactMarker,false);await save('service-fault');
 // Observe real local lunge and its actual cooldown while play is active.
 await start({mode:'practice',drill:'defense',footwork:'auto',camera:'action',difficulty:1,graphics:'low',seed:8});
 await wait(()=>Arena.getSnapshot().phase==='flight'&&Arena.getSnapshot().flightFrom===1);
 await p.locator('#lunge').tap();await wait(()=>Arena.getCourtPresentationQA().athleteState==='LUNGE');const lunge=await read();assert.ok(lunge.s.actors[0].motion.lunge>0);
 await wait(()=>Arena.getCourtPresentationQA().athleteState==='LUNGE RECOVERY');const recovery=await read();assert.equal(recovery.s.actors[0].motion.lunge,0);await save('recovery');
 const shots=[];let outHit=null,release=null;
 for(let i=0;i<6&&!outHit;i++){
  await start({mode:'practice',drill:'defense',footwork:'auto',camera:'action',difficulty:1,graphics:'low',seed:5+i});
  await wait(()=>Arena.getSnapshot().phase==='flight'&&Arena.getSnapshot().flightFrom===1);
  const b=await p.locator('[data-mobile-shot=forehand]').boundingBox(),q={x:b.x+b.width/2,y:b.y+b.height/2,id:1};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[q]});
  await wait(()=>Arena.getSnapshot().phase==='flight'&&Arena.getSnapshot().flightFrom===1&&Arena.getCameraProfile().markerState==='hit');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  try{await p.waitForFunction(()=>Arena.getCourtPresentationQA().release,null,{timeout:4000});release=await read();assert.ok(['PERFECT','GOOD','EARLY','LATE','STRETCH'].includes(release.q.release.grade));await save('release');}catch(e){if(e.name!=='TimeoutError')throw e;}
  await wait(()=>Arena.getSnapshot().phase!=='flight'||Arena.getCourtPresentationQA().landing);
  const r=await read();shots.push(r.q.landing);if(r.q.landing?.kind==='out'){outHit=r;await save('landing-out');}
 }
 assert.ok(release,'actual release grade captured');assert.ok(outHit,'actual OUT endpoint captured, not predicted');
 assert.equal(outHit.q.landing.color,'ff8d79');assert.equal(outHit.q.contactMarker,false);
 const outEvent=(await p.evaluate(()=>window.__land)).at(-1);assert.equal(outEvent.event.reason,'OUT');assert.deepEqual(outHit.q.landing.ring,[outEvent.shuttle[0],.060,outEvent.shuttle[2]]);
 await p.evaluate(()=>Arena.openMenu());await wait(()=>Arena.getCourtPresentationQA().phase==='menu'&&!Arena.getCourtPresentationQA().landing&&!Arena.getCourtPresentationQA().service&&!Arena.getCourtPresentationQA().athleteVisible);
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({serve:serve.q,landed:landed.q,event,next:next.q,jump:jump.q,wrongSide:wrongSide.q,fault:fault.q,lunge:lunge.q,recovery:recovery.q,release:release.q,out:outHit.q,outEvent,shots},null,2));
 console.log('V50 COURT PRESENTATION NATIVE PASS',JSON.stringify({serve:serve.q.service,landing:landed.q.landing,jump:jump.q.athleteState,fault:fault.q.landing,recovery:recovery.q.athleteState,release:release.q.release,out:outHit.q.landing,lite}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
