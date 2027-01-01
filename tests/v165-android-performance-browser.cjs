/* Real Android-shaped Chromium/WebGL regression. Software GPU is not a
 * physical Android FPS benchmark; compare deterministic pixel budgets,
 * actual draw scheduling, and redundant HUD collision searches. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict'),cp=require('child_process');
const root=path.resolve(__dirname,'..'),baseline=process.env.ARENA_BASELINE==='1';
const fixture=`
window.mobilePerfQA=()=>{
 const g=Arena.getGraphics(),r=Arena.getRuntimeStatus();
 return {g,r,phase,tick:simulationTick,score:points.slice(),clock,draws:r.presentedFrames,solves:window.__dockSolves||0,visits:window.__dockVisits||0,msaa:renderer?.getContext().getContextAttributes().antialias,lighting:Arena.getLightingProfile()};
};
window.mobilePerfStart=(mode,quality)=>{Arena.openMenu();ArenaSwipeMode.set('swipe');Arena.startMatch({mode,graphics:quality,seed:31,target:7,difficulty:1,footwork:'assist',broadcastIntro:'off'});ArenaCareer.hide();};
window.mobilePerfHud=()=>{paintServiceClock();paintRecoveryHud();paintCourtWorld();paintAthleteCue();};
window.mobilePerfFrames=()=>{const snapshot=nextPresentationAt;nextPresentationAt=0;let count=0;for(let i=0;i<120;i++)if(presentationDue(i*1000/120))count++;nextPresentationAt=snapshot;return count;};
`;
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{
  let d=baseline&&['/game.js','/assets/swipe-shot.mjs'].includes(route)?cp.execFileSync('git',['show','8898771:'+route.slice(1)],{cwd:root}):fs.readFileSync(f);
  if(route==='/game.js')d=d.toString()+fixture;
  if(route==='/assets/swipe-shot.mjs')d=d.toString().replace('function placeDock(){','function placeDock(){window.__dockVisits=(window.__dockVisits||0)+1;').replace('let best={top:clamp(preferred','window.__dockSolves=(window.__dockSolves||0)+1;let best={top:clamp(preferred');
  res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);
 }catch(e){res.writeHead(404).end()}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  for(const [device,viewport,cores,ram,quality,mode] of (baseline?[['android',{width:844,height:390},8,8,'auto','singles']]:[['android',{width:844,height:390},8,8,'auto','singles'],['budget',{width:390,height:844},4,2,'auto','doubles'],['high',{width:844,height:390},8,8,'high','singles'],['desktop',{width:1280,height:720},8,8,'auto','singles']])){
   const android=device!=='desktop',ctx=await browser.newContext({viewport,hasTouch:android,isMobile:android,deviceScaleFactor:android?3:1,userAgent:android?'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36':undefined});
   await ctx.addInitScript(({cores,ram})=>{Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>cores});Object.defineProperty(navigator,'deviceMemory',{get:()=>ram});},{cores,ram});
   const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?profile=1&quality='+quality);
   await p.waitForFunction(()=>window.mobilePerfStart&&window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready'&&!document.body.classList.contains('arena-booting'),null,{timeout:90000});
   await p.evaluate(({mode,quality})=>mobilePerfStart(mode,quality),{mode,quality});await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');await p.waitForTimeout(1600);
   const begin=await p.evaluate(()=>{Arena.resetRenderProfile();return mobilePerfQA()});
   // During unchanged serve HUD, repeated updates used to set hidden again.
   // Count completed collision searches, not just requestAnimationFrame calls.
   await p.evaluate(async()=>{for(let i=0;i<12;i++){mobilePerfHud();await new Promise(requestAnimationFrame)}});
   const steady=await p.evaluate(()=>mobilePerfQA());
   const frameQuota=await p.evaluate(()=>mobilePerfFrames());
   if(!baseline){
    assert.equal(begin.g.androidDevice,android);assert.equal(begin.g.presentationHz,['budget','android'].includes(device)?30:60);
    assert.ok(frameQuota>= (['budget','android'].includes(device)?29:59)&&frameQuota<=(['budget','android'].includes(device)?31:61),String(frameQuota));
    assert.equal(begin.msaa,!android);assert.ok(begin.g.locked);
    assert.equal(begin.g.scale,device==='budget'?.85:device==='high'?1.5:1);
    assert.ok(steady.solves-begin.solves<=4,'unchanged HUD must not run search each frame: '+JSON.stringify({begin:begin.solves,end:steady.solves}));
   }
   // Do not change selected graphics during play even on a slow device.
   const before=await p.evaluate(()=>mobilePerfQA());await p.evaluate(()=>Arena.setGraphicsQuality('low'));
   const queued=await p.evaluate(()=>mobilePerfQA());assert.equal(queued.g.scale,before.g.scale);assert.equal(queued.g.mode,quality);assert.equal(queued.g.nextMode,'low');
   const frames=await p.evaluate(()=>Arena.getRenderProfile());const p90=x=>x.sort((a,b)=>a-b)[Math.floor((x.length-1)*.9)];
   const result={device,baseline,scale:begin.g.scale,pixels:begin.g.backingWidth*begin.g.backingHeight,msaa:begin.msaa,frameQuota,solves:steady.solves-begin.solves,visits:steady.visits-begin.visits,frames:frames.length,p90Frame:p90(frames.map(x=>x.frame)),p90Sim:p90(frames.map(x=>x.simulation)),p90Render:p90(frames.map(x=>x.render)),triangles:frames.at(-1)?.triangles,calls:frames.at(-1)?.calls,ticks:steady.tick-begin.tick,draws:steady.draws-begin.draws};
   console.log('ANDROID PERF',JSON.stringify(result));
   assert.deepEqual(errors,[]);await ctx.close();
  }
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
