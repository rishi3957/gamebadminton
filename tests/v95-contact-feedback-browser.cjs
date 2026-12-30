// Fixed scheduling only: real input, physical contact, and authoritative
// guest snapshots. No fixture writes actor coordinates, flight or score.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out='/tmp/v95-contact-feedback';
(async()=>{
 fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js'){data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0').replace('if(!hostHeartbeat)hostHeartbeat=setInterval(hostRuntimeWatchdog,100);','void 0;')+'\nwindow.qaPaint=()=>tick(last);window.qaStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);};window.qaGuest=()=>{lastNetSent=-Infinity;guestTick(1/60)};window.qaRemoteEligible=()=>phase===\'flight\'&&flight.from===0&&inContactWindow(players[1],flight,shuttle.position,flight.t/flight.duration);';}res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port+'/?lite=1&timingqa=1';
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--single-process','--disable-dev-shm-usage']});
 try{
 const errors=[];
 const setup=async mobile=>{const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1080,height:720},hasTouch:mobile,isMobile:mobile}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.Arena&&window.ArenaCareer&&window.ArenaSwipeMode&&window.qaStep);await p.evaluate(()=>{window.shots=[];Arena.on('shot',e=>shots.push(e));});return {ctx,p};};
 const {p:h}=await setup(false),{p:g,ctx:gctx}=await setup(true);
 const info=p=>p.evaluate(()=>{const e=document.querySelector('#contactFeedback'),power=[...document.querySelectorAll('#powerDock>.power-readout,#powerDock>.charge-gauge,#powerDock>#arena-swipe-power-meter')].find(x=>!x.hidden&&getComputedStyle(x).visibility!=='hidden'&&getComputedStyle(x).display!=='none');return {visible:!e.hidden,grade:document.querySelector('#contactFeedbackGrade').textContent,zone:document.querySelector('#contactFeedbackPower').textContent,power:power?.innerText,width:power?.getBoundingClientRect().width,shots:shots.length,ownShots:shots.filter(x=>x.slot===0).length,last: Arena.getTimingQA().last,phase:Arena.getStats().phase};});
 const noCue=async p=>{const x=await info(p);assert.equal(x.visible,false,JSON.stringify(x));assert(x.width<=46.5,JSON.stringify(x));assert.match(x.power,/^POWER\s+\d+%$/);return x;};
 const cue=async(p,grade)=>{const x=await info(p);assert(x.visible,JSON.stringify(x));if(grade)assert.equal(x.grade,grade,JSON.stringify(x));assert(x.zone&&!/\d+%/.test(x.zone),JSON.stringify(x));return x;};
 const start=async(p,input,mode='singles')=>{await p.evaluate(({input,mode})=>{Arena.openMenu();ArenaSwipeMode.set(input);Arena.startMatch({mode,drill:'tutorial',target:7,difficulty:0,seed:44,footwork:'auto',camera:'behind',broadcastIntro:'off',broadcastReplay:'on'});ArenaCareer.hide();shots.length=0;qaPaint();},{input,mode});await noCue(p);};
 const step=(p,n=1)=>p.evaluate(n=>qaStep(n),n);
 const incoming=async p=>{await p.evaluate(()=>{for(let i=0;i<500;i++){const c=Arena.getTimingQA().current;if(c&&c.delta<-.5)return;qaStep(1);}throw Error('no feed');});await noCue(p);};
 // Button power alone does not claim ANY quality; actual serve displays
 // a real serve-hit cue, then it expires even without a simulation tick.
 await start(h,'buttons');await h.keyboard.down('4');await h.waitForTimeout(260);await h.evaluate(()=>qaPaint());await noCue(h);await h.keyboard.up('4');const serve=await cue(h,'SERVE HIT');assert.equal(serve.ownShots,1);await h.screenshot({path:path.join(out,'desktop-serve.png')});await h.waitForTimeout(1050);await h.evaluate(()=>qaPaint());await noCue(h);
 // Dry swing while the shuttle is still outgoing; no new contact or cue.
 await step(h,32);await h.keyboard.press('4');assert.equal((await noCue(h)).ownShots,1);
 // Real early button release queues until eligible contact; feedback must
 // not appear merely because the action is queued.
 await start(h,'buttons','practice');await incoming(h);
 await h.evaluate(()=>{for(let i=0;i<500;i++){const c=Arena.getTimingQA().current;if(c&&c.delta>=-.35&&!c.eligible)return;qaStep(1);}throw Error('no early window');});
 await h.keyboard.down('4');await h.waitForTimeout(260);await h.evaluate(()=>qaPaint());await noCue(h);await h.keyboard.up('4');assert.equal((await noCue(h)).ownShots,0);
 await h.evaluate(()=>{for(let i=0;i<240&&!shots.some(x=>x.slot===0);i++)qaStep(1);});const early=await cue(h,'EARLY');assert.equal(early.last.grade,'EARLY');assert.equal(early.ownShots,1);await h.waitForTimeout(1050);await h.evaluate(()=>qaPaint());await noCue(h);
 // Real mobile free-court swipe, at a calibrated reachable perfect contact.
 await start(g,'swipe','practice');await incoming(g);
 const cdp=await gctx.newCDPSession(g),touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const gesture=await g.evaluate(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court'),edge=Math.min(s.width,s.height),dead=Math.max(10,Math.min(18,edge*.028)),max=Math.max(160,edge*.55),d=dead+(max-dead)*(.64-.18)/.82;const obs=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#trainingCoach,.court-chip,#powerDock,[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')].filter(e=>!e.hidden&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none');for(const fy of [.65,.58,.52,.45,.75])for(const fx of [.35,.5,.25,.6]){const x=s.left+s.width*fx,y=s.top+s.height*fy;if(y-d<s.top+3||document.elementFromPoint(x,y)!==court)continue;if(obs.some(e=>{const r=e.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;}))continue;return {x,y,id:3,d};}return null;});
 assert(gesture);await touch('touchStart',[{x:gesture.x,y:gesture.y,id:3}]);await touch('touchMove',[{x:gesture.x,y:gesture.y-gesture.d,id:3}]);await g.evaluate(()=>qaPaint());await noCue(g);
 const perfectAvailable=await g.evaluate(()=>{for(let i=0;i<400;i++){const c=Arena.getTimingQA().current;if(c?.eligible&&c.markerDistance<=.25&&Math.abs(c.delta)<=.035)return true;qaStep(1);}return false;});assert(perfectAvailable,'reachable timing window');
 await noCue(g);await touch('touchEnd',[]);const perfect=await cue(g,'PERFECT');assert.equal(perfect.zone,'SWEET SPOT');assert.equal(perfect.last.grade,'PERFECT');await g.screenshot({path:path.join(out,'mobile-perfect.png')});
 console.log('LOCAL CONTACT-ONLY PASS',JSON.stringify({serve:serve.grade,early:early.grade,perfect:perfect.grade,power:perfect.zone}));
 // Guest control over a genuine host serve/return. The guest only sees
 // feedback after an accepted own-slot authoritative contact snapshot.
 let seq=0;
 await g.exposeFunction('qaForward',async payload=>h.evaluate(p=>Arena.receiveInput(1,p),{...payload,seq:++seq}));
 await h.evaluate(()=>{Arena.openMenu();ArenaSwipeMode.set('buttons');Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});Arena.startMatch({mode:'singles',footwork:'auto',target:7,seed:44,multiplayer:true});ArenaCareer.hide();shots.length=0;});
 await g.evaluate(()=>{Arena.openMenu();ArenaSwipeMode.set('buttons');Arena.connectNetwork({role:'guest',localSlot:1,sendInput:payload=>qaForward(payload)});Arena.startMatch({mode:'singles',footwork:'auto',target:7,seed:44,multiplayer:true});ArenaCareer.hide();shots.length=0;});
 const hostSnap=()=>h.evaluate(()=>Arena.getSnapshot()),sync=async()=>g.evaluate(s=>Arena.applySnapshot(s),await hostSnap());
 await sync();await noCue(g);await h.keyboard.press('Space');await cue(h,'SERVE HIT');await sync();await noCue(g);
 let eligible=false;
 for(let i=0;i<200;i++){await g.evaluate(()=>qaGuest());await new Promise(r=>setTimeout(r,3));await step(h,1);if(await h.evaluate(()=>qaRemoteEligible())){eligible=true;break;}}
 assert(eligible,'guest physically reached host contact window');await sync();await noCue(g);await g.keyboard.press('4');await noCue(g);await new Promise(r=>setTimeout(r,40));await step(h,1);const authoritative=await hostSnap();assert.equal(authoritative.flightFrom,1);assert(authoritative.actors[1].contactFeedback);await g.evaluate(s=>Arena.applySnapshot(s),authoritative);const gc=await cue(g,authoritative.actors[1].contactFeedback.grade);assert.equal(gc.zone,authoritative.actors[1].contactFeedback.powerGrade);
 await g.waitForTimeout(1050);await noCue(g);await sync();await noCue(g);assert.deepEqual(errors,[]);console.log('AUTHORITATIVE GUEST OWN-CONTACT PASS',gc.grade,gc.zone);
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
