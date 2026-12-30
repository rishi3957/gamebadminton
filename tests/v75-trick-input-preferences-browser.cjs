/* Real mobile browser regression: a temporary drill mode must never alter saved
 * controls, and a compatibility renderer must not offer unplayable tricks. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http');
const root=path.resolve(__dirname,'..'),key='arena.shot-input-mode.v1',mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/?timingqa=1&quality=low';
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const ready=()=>p.waitForFunction(()=>window.ArenaSwipeMode&&window.ArenaCareer&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
  const mode=()=>p.evaluate(k=>({effective:ArenaSwipeMode.get(),stored:localStorage.getItem(k)}),key);
  const startDrill=async()=>{await p.locator('nav.ac-nav [data-view="practice"]').click();await p.locator('button[data-drill="behindBack"]').click();await p.waitForFunction(()=>Arena.getStats().mode==='practice'&&Arena.getStats().drill==='behindBack');};
  if(process.env.ONLY_LITE!=='1'){
   await p.goto(url);await ready();assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),true);
   await p.evaluate(()=>ArenaSwipeMode.set('buttons'));await startDrill();
   console.log('BUTTONS DURING DRILL',await mode());assert.deepEqual(await mode(),{effective:'swipe',stored:'buttons'});
   await p.evaluate(()=>Arena.openMenu());assert.deepEqual(await mode(),{effective:'buttons',stored:'buttons'});console.log('BUTTONS NORMAL EXIT PASS');
   await startDrill();await p.reload({waitUntil:'domcontentloaded'});await ready();assert.deepEqual(await mode(),{effective:'buttons',stored:'buttons'});console.log('BUTTONS RELOAD PASS');
   await p.evaluate(()=>ArenaSwipeMode.set('swipe'));await startDrill();assert.deepEqual(await mode(),{effective:'swipe',stored:'swipe'});
   await p.evaluate(()=>Arena.openMenu());assert.deepEqual(await mode(),{effective:'swipe',stored:'swipe'});
   await startDrill();await p.reload({waitUntil:'domcontentloaded'});await ready();assert.deepEqual(await mode(),{effective:'swipe',stored:'swipe'});
   console.log('3D TEMPORARY SWIPE PREFERENCE PASS');
  }
  await p.goto(url+'&lite=1');await ready();assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),false);
  await p.evaluate(()=>{ArenaSwipeMode.set('swipe');window.events=[];Arena.on('shot',e=>events.push(e));Arena.startMatch({mode:'practice',drill:'smash',footwork:'auto',difficulty:0,seed:42,target:7,graphics:'low'});});
  await p.waitForFunction(()=>Arena.getTimingQA().current?.delta<-.75,null,{timeout:30000});
  const start=await p.evaluate(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court'),hud=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,.court-chip,#chargeGauge,[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')];for(const fy of [.48,.54,.58,.64])for(const fx of [.5,.42,.58,.32,.68]){const x=s.left+s.width*fx,y=s.top+s.height*fy;if(document.elementFromPoint(x,y)!==court||hud.some(e=>{const r=e.getBoundingClientRect();return !e.hidden&&getComputedStyle(e).display!=='none'&&r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}))continue;return {x,y,id:3}}return null});
  assert.ok(start);
  const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints}),guide=()=>p.locator('#arena-swipe-guide').textContent();
  await send('touchStart',[start]);await p.waitForTimeout(470);console.log('LITE HOLD GUIDE',await guide());assert.doesNotMatch(await guide(),/TRICK/i);
  await send('touchMove',[{...start,y:start.y-55}]);assert.equal(await p.locator('#arena-swipe-feedback').getAttribute('data-trick-requested'),'false');
  await send('touchEnd',[]);await p.waitForFunction(()=>events.some(e=>e.side===0&&!e.serve),null,{timeout:30000});
  const row=await p.evaluate(()=>({shot:events.find(e=>e.side===0&&!e.serve),timing:Arena.getTimingQA().last}));console.log('LITE ORDINARY HIT',JSON.stringify(row));assert.equal(row.timing.swipeIntent.trickRequested,false);assert.ok(!row.shot.trick);
  assert.deepEqual(errors,[]);console.log('LITE ORDINARY SWIPE PASS');

 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
