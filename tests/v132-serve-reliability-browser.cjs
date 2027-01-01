/* Real touch/mouse gestures through current Quick Match, including the
 * previously lost release paths. Baseline serves with an ordinary straight
 * swipe, but a curved service motion or missing pointerup never hits. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),cp=require('child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),baseline=process.env.ARENA_BASELINE==='1',native=process.env.ARENA_NATIVE==='1';
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=baseline&&route==='/assets/swipe-shot.mjs'?cp.execFileSync('git',['show','583fb2a:assets/swipe-shot.mjs'],{cwd:root}):fs.readFileSync(f);
 if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+`\nwindow.qaServeState=()=>({phase,matchId,server,serverSlot:players.indexOf(serverActor()),ready:humanServing(),serviceWait,points:points.slice(),flight:flight?{serve:flight.serve,from:flight.from,shot:flight.shot,length:flight.swipeLength,duration:flight.duration,a:flight.a.toArray(),b:flight.b.toArray()}:null,activeCharge:!!activeCharge});window.qaStepToReady=()=>{for(let i=0;i<1000;i++){advanceSimulation(1/60);if(phase==='ready'||phase==='result')break;}return qaServeState();};`;
 res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch(e){res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
 try{
 for(const [width,height,touch] of [[390,844,true],[844,390,true],[960,640,false]]){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify({matchDefaultsVersion:60,broadcastIntro:'off',cueSound:'off',graphics:'low',target:7,difficulty:0,stadium:'centre'}));window.suppressServePointerUp=false;window.suppressNativeEnd=false;document.addEventListener('pointerup',e=>{if(window.suppressServePointerUp)e.stopImmediatePropagation()},true);document.addEventListener('touchend',e=>{if(window.suppressNativeEnd)e.stopImmediatePropagation()},true);});
  await p.goto('http://127.0.0.1:'+srv.address().port+'/?contactqa=1'+(native?'':'&lite=1'));await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&window.qaServeState&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
  await p.evaluate(()=>{window.serves=[];Arena.on('shot',e=>{if(e.serve&&e.side===0)serves.push(e)});});
  const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const start=async()=>{await p.evaluate(()=>{Arena.openMenu();ArenaCareer.show();window.serves=[];window.suppressServePointerUp=false;window.suppressNativeEnd=false});await p.locator('#arena-career [data-action="start"]').click();await p.waitForFunction(()=>qaServeState().phase==='ready');};
  const point=()=>p.evaluate(()=>{const r=document.querySelector('#court').getBoundingClientRect(),c=document.querySelector('#court');for(const fy of [.56,.5,.62,.45])for(const fx of [.45,.55,.35,.65]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)!==c||document.elementFromPoint(x,y-95)!==c)continue;return {x,y,id:7};}return null;});
  const down=async a=>{if(touch)await send('touchStart',[a]);else{await p.mouse.move(a.x,a.y);await p.mouse.down();}};
  const move=async a=>{if(touch)await send('touchMove',[a]);else await p.mouse.move(a.x,a.y);};
  const up=async()=>{if(touch)await send('touchEnd',[]);else await p.mouse.up();};
  async function result(name,expected){const r=await p.evaluate(()=>({count:serves.length,state:qaServeState(),impact:Arena.getContactQA()?.[0]?.impacts.at(-1)?.error??null}));assert.equal(r.count,expected,JSON.stringify({name,width,height,r}));if(expected){assert.equal(r.state.phase,'flight');assert.ok(r.state.flight.serve);if(native)assert.ok(r.impact<.006);}console.log('SERVE',name,width,height,JSON.stringify(r));return r;}
  const visibleTrail=()=>p.waitForFunction(()=>document.querySelector('#arena-swipe-trail').dataset.visible==='true'&&document.querySelector('#arena-swipe-feedback .swipe-name').textContent==='SERVE');
  await start();let a=await point();assert.ok(a);await down(a);await move({...a,y:a.y-85});await visibleTrail();await up();await result('ordinary',1);
  await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await move({...a,y:a.y-3,x:a.x+1});await up();await result('curved release near origin',baseline?0:1);
  await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await p.evaluate(()=>window.suppressServePointerUp=true);await up();await result('native release with pointerup suppressed',baseline?0:1);
  // A second input after one lost pointer must not be blocked by a stale ID.
  await start();a=await point();await down(a);await move({...a,y:a.y-75});await visibleTrail();await up();await result('new serve after lost pointer',1);
  // Never synthesize a hit on a tap, OS cancellation, timeout or pause.
  await start();a=await point();await down(a);await move({...a,x:a.x+4});await up();await result('tremor',0);
  if(touch){await down(a);await move({...a,y:a.y-85});await visibleTrail();await send('touchCancel',[]);await result('OS touch cancellation',0);}
  if(!baseline){
   // The actual measured peak survives recoil and lost release at a custom
   // sensitivity. Even a preference update mid-gesture affects only the
   // next swipe, never the already active stroke.
   await p.evaluate(()=>ArenaSwipeMode.setSwipeSensitivity(20));await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await up();const low=await result('sensitivity low straight',1);
   await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await p.evaluate(()=>{ArenaSwipeMode.setSwipeSensitivity(100);window.suppressServePointerUp=true;});await move({...a,y:a.y-3,x:a.x+1});await up();const recoil=await result('sensitivity frozen on curved native release',1);assert.ok(Math.abs(recoil.state.flight.length-low.state.flight.length)<.002);
   await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await up();const high=await result('sensitivity high straight',1);assert.ok(high.state.flight.length>low.state.flight.length+.1);
   await p.evaluate(()=>ArenaSwipeMode.setSwipeSensitivity(60));
   // No main-menu reset between repeated legal service opportunities.
   await p.evaluate(()=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill:'shortServe',source:'training',shotTraining:true,footwork:'assist',seed:31,graphics:'low',broadcastIntro:'off'});ArenaCareer.hide();window.serves=[];window.suppressServePointerUp=false;});
   a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await p.evaluate(()=>window.suppressServePointerUp=true);await up();const first=await result('training native release',1);
   const ready=await p.evaluate(()=>qaStepToReady());assert.equal(ready.phase,'ready');assert.equal(ready.matchId,first.state.matchId);await p.evaluate(()=>window.suppressServePointerUp=false);
   a=await point();await down(a);await move({...a,y:a.y-76});await visibleTrail();await up();const again=await result('next serve same session',2);assert.equal(again.state.matchId,first.state.matchId);
   if(touch){
    // If the OS drops *both* end events, the next primary touch may retry
    // instead of being held hostage by the stale gesture/charge.
    await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await p.evaluate(()=>{window.suppressServePointerUp=true;window.suppressNativeEnd=true});await up();await result('both release events lost',0);
    await p.evaluate(()=>{window.suppressServePointerUp=false;window.suppressNativeEnd=false});await down(a);await move({...a,y:a.y-85});await visibleTrail();await up();await result('fresh primary retries stale charge',1);
   }
   // A two-finger pinch and cancellation never become a service stroke.
   if(touch){await start();a=await point();await down(a);await move({...a,y:a.y-85});await visibleTrail();await send('touchStart',[{...a,y:a.y-85},{x:a.x+35,y:a.y,id:8}]);await send('touchEnd',[]);await result('two fingers cancel',0);await down(a);await move({...a,y:a.y-85});await visibleTrail();await up();await result('after pinch same serve',1);}
  }
  assert.deepEqual(errors,[]);await ctx.close();
 }
 console.log('V132 SWIPE SERVE PASS',JSON.stringify({baseline,native}));
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
