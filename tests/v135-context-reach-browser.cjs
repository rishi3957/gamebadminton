/* Staged late physical contact from actual drop solver; production update,
 * UI gestures and hit gate are unmodified. No auto shot injection. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),native=process.env.ARENA_NATIVE==='1',mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.glb':'model/gltf-binary'};
const fixture=`
window.v90Step=()=>{if(!paused)advanceSimulation(1/60);updateCamera(1/60);paintAthleteCue()};
window.v90Contact=()=>({eligible:!!flight&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration),queued,rate:flight?.rate,vertical:marker.children.some(o=>o.geometry?.type==='CylinderGeometry'),scale:shuttle.scale.x});
window.v90Stage=(kind,footwork='assist')=>{
 Arena.startMatch({mode:'singles',target:7,difficulty:2,footwork,opponent:'Rishi Sharma',seed:42,graphics:'low',broadcastIntro:'off'});
 human.x=-2.7;human.z=5.9;cpu.x=-1.2;cpu.z=-1.3;shuttle.position.set(-1.2,1.7,-1.3);
 launch(1,'drop',false,cpu,1,.58,{x:2.2,z:1.7,duration:1.3});
 const f=flight,remaining=kind==='dive'?.20:.15,d=kind==='dive'?2.4:1.8;
 if(!legalLanding(f)||f.plan.c.y>1.15)throw Error('fixture not a legal low contact');
 f.t=f.plan.t*f.duration-(remaining+1/60)*(f.rate||1);
 human.x=f.plan.zone.x-d;human.z=f.plan.zone.z;human.vx=human.previousVX=5;human.vz=human.previousVZ=0;human.swing=human.swingAge=human.autoSplitUntil=0;
 shuttle.position.copy(sample(f,f.t/f.duration));refreshContactMarker(f,true);animatePlayer(human,0);updateCamera(0,true);window.v90Shots=[];window.v90Reaches=[];
};
`;
(async()=>{const server=http.createServer((req,res)=>{try{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\n'+fixture;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
 try{const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1}),p=await ctx.newPage(),errors=[],cdp=await ctx.newCDPSession(p);p.on('pageerror',e=>errors.push(e.message));const url='http://127.0.0.1:'+server.address().port+'/?profile=1&contactqa=1'+(native?'':'&lite=1');const boot=async()=>{await p.goto(url);await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&window.v90Stage&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'));await p.evaluate(()=>{window.v90Shots=[];window.v90Reaches=[];Arena.on('shot',e=>v90Shots.push(e));Arena.on('automaticReach',e=>v90Reaches.push(e));});};await boot();assert.equal(await p.evaluate(()=>Arena.getAutoReach()),true);
 const settings=async()=>{await p.evaluate(()=>Arena.openMenu());await p.locator('[data-view=settings]').first().tap();await p.locator('[data-pref=reachAssist]').waitFor({state:'visible'});};
 await settings();assert.equal(await p.locator('[data-pref=reachAssist]').inputValue(),'auto');await p.locator('[data-pref=reachAssist]').selectOption('manual');assert.equal(await p.evaluate(()=>Arena.getAutoReach()),false);
 await boot();assert.equal(await p.evaluate(()=>Arena.getAutoReach()),false,'manual setting persisted');await p.evaluate(()=>{v90Stage('dive');v90Step();});assert.equal(await p.evaluate(()=>v90Reaches.length),0);assert.equal(await p.evaluate(()=>document.querySelector('#assist').getAttribute('aria-pressed')),'true','independent assist ON');
 await settings();await p.locator('[data-pref=reachAssist]').selectOption('auto');assert.equal(await p.evaluate(()=>Arena.getAutoReach()),true);
 const swipe=async(distance)=>{const start=await p.evaluate(distance=>{const c=document.querySelector('#court'),r=c.getBoundingClientRect();for(const fy of [.70,.62,.78,.53,.45])for(const fx of [.48,.30,.64,.20,.80]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(y-distance>r.top+4&&[x,x-45,x+45].every(a=>a>r.left+2&&a<r.right-2)&&document.elementFromPoint(x,y)===c)return {x,y};}return null;},distance);assert.ok(start,'free swipe region');await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x,y:start.y-distance,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 for(const [mode,distance] of [['swipe',35],['swipe',132],['buttons',0]])for(const kind of ['lunge','dive']){
  await p.evaluate(({mode,kind})=>{Arena.openMenu();ArenaSwipeMode.set(mode);v90Stage(kind);v90Step();},{mode,kind});
  const first=await p.evaluate(()=>({r:v90Reaches,s:Arena.getSnapshot(),c:v90Contact(),visible:!document.querySelector('#athleteCue').hidden}));assert.equal(first.r.length,1);assert.equal(first.r[0].kind,kind);assert.equal(first.s.actors[0].motion.autoReach,kind);assert.equal(first.s.actors[0].hits,0);assert.equal(first.c.queued,null);assert.equal(first.s.actors[0].displayName,'YOU');assert.equal(first.s.actors[1].displayName,'Rishi');assert.equal(first.visible,false);assert.equal(first.c.vertical,false);assert.equal(first.c.scale,.528);
  assert.ok(await p.evaluate(()=>{for(let i=0;i<25;i++){if(v90Contact().eligible)return true;v90Step();}return false;}),'actual reach to legal contact');
  if(mode==='buttons')await p.locator('.touch-shots [data-smart-button=defend]').tap();else await swipe(distance);
  assert.ok(await p.evaluate(()=>{for(let i=0;i<18;i++){if(v90Shots.some(e=>e.slot===0&&!e.serve))return true;v90Step();}return false;}),'real user input committed legal return');
  const shot=await p.evaluate(()=>v90Shots.find(e=>e.slot===0));const variant=shot.variation,expected=mode==='buttons'||distance>100?'Lift':'Block';assert.ok(variant?.endsWith(expected),JSON.stringify({mode,distance,kind,shot}));assert.ok(variant.toLowerCase().includes(kind));
  if(native){const impact=await p.evaluate(()=>Arena.getContactQA()?.[0]?.impacts.at(-1));assert.ok(impact&&impact.error<.18,JSON.stringify(impact));}
  console.log('V135 ACTUAL REACH',JSON.stringify({mode,distance,kind,reach:first.r[0],shot}));
 }
 assert.deepEqual(errors,[]);await ctx.close();console.log('V135 ACTUAL LUNGE/DIVE BLOCK/LIFT PASS');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
