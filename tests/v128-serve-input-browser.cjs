/* Real touch and mouse serve release, including harmless viewport events
 * and release outside the canvas when pointer capture is not available.
 * No physics/input fabrication. Controlled resize events and capture
 * failure are explicitly injected to reproduce the V127 lost gestures. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),baseline=process.env.ARENA_BASELINE==='1',native=process.env.ARENA_NATIVE==='1';
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=baseline&&['/game.js','/assets/swipe-shot.mjs','/server/match-rules.js'].includes(route)?cp.execFileSync('git',['show','5a91b26:'+route.slice(1)],{cwd:root}):fs.readFileSync(f);
 if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0');
 res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch(e){res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
 try{
  for(const [width,height,touch] of [[390,844,true],[844,390,true],[960,640,false]]){
   const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch}),p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?contactqa=1'+(native?'':'&lite=1'));
   await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
   await p.evaluate(()=>{window.serves=[];Arena.on('shot',e=>{if(e.serve&&e.side===0)serves.push(e)});});
   const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   const start=async()=>p.evaluate(()=>{Arena.openMenu();ArenaSwipeMode.set('swipe');window.serves=[];Arena.startMatch({mode:'singles',target:7,footwork:'auto',seed:31,difficulty:0,graphics:'low',broadcastIntro:'off'});ArenaCareer.hide();});
   const point=()=>p.evaluate(()=>{const r=document.querySelector('#court').getBoundingClientRect(),court=document.querySelector('#court'),hud=[...document.querySelectorAll('.scoreboard,#serviceClock,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#trainingCoach,.court-chip,#powerDock>*:not(#assist),[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')];for(const fy of [.50,.56,.64,.40])for(const fx of [.45,.55,.35,.65]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)!==court||hud.some(e=>{const q=e.getBoundingClientRect(),s=getComputedStyle(e);return !e.hidden&&s.display!=='none'&&s.visibility!=='hidden'&&q.width&&q.height&&x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom}))continue;return {x,y,id:7};}return null;});
   const down=async a=>{if(touch)await send('touchStart',[a]);else{await p.mouse.move(a.x,a.y);await p.mouse.down();}};
   const move=async a=>{if(touch)await send('touchMove',[a]);else await p.mouse.move(a.x,a.y);};
   const up=async()=>{if(touch)await send('touchEnd',[]);else await p.mouse.up();};
   async function result(name,expected){const r=await p.evaluate(()=>({count:serves.length,phase:Arena.getSnapshot().phase,grade:document.querySelector('#shotGrade').textContent,selected:document.querySelector('#arena-swipe-feedback').dataset.selected,impact:Arena.getContactQA()?.[0]?.impacts.at(-1)?.error??null}));assert.equal(r.count,expected,JSON.stringify({name,width,height,r}));if(expected&&native)assert.ok(r.impact<.006);console.log('SERVE INPUT',name,width,height,JSON.stringify(r));}
   // Genuine swipe, then a duplicate browser viewport notification.
   await start();let a=await point();assert.ok(a);await down(a);await move({...a,y:a.y-55});await p.waitForFunction(()=>document.querySelector('#arena-swipe-feedback').dataset.selected);
   await p.evaluate(()=>window.dispatchEvent(new Event('resize')));await up();await result('same-size-resize',baseline?0:1);
   // A genuinely pointer-transparent HUD rectangle overlays the canvas.
   // Serve swipes starting there were incorrectly ignored in V127.
   await start();const hud=await p.evaluate(()=>{const el=document.querySelector('#powerDock>.power-readout'),r=el.getBoundingClientRect();for(const fx of [.5,.25,.75])for(const fy of [.5,.25,.75]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)===document.querySelector('#court'))return {x,y,id:9};}return null;});
   assert.ok(hud,'power HUD actually passes pointer to court');await down(hud);await move({...hud,x:hud.x-50});await up();await result('passive-power-hud',baseline?0:1);
   // Tap and tremor remain no-ops. A deliberately short service stroke
   // crosses the smaller service-only dead zone.
   await start();a=await point();await down(a);await up();await result('tap',0);
   await down(a);await move({...a,x:a.x+5});await up();await result('tremor',0);
   await down(a);await move({...a,x:a.x+(touch?9:13)});await up();await result('short-swipe',baseline?0:1);
   // Cancellation and pause must still never hit.
   if(touch){await start();a=await point();await down(a);await move({...a,y:a.y-45});await send('touchCancel',[]);await result('cancel',0);}
   else{
    await start();await p.evaluate(()=>{const el=document.querySelector('#court');el.setPointerCapture=()=>{throw Error('Controlled capture failure')};});a=await point();
    const dest=await p.evaluate(a=>{const r=document.querySelector('#court').getBoundingClientRect();return {x:a.x,y:Math.max(1,r.top-4)};},a);
    await down(a);await move({...a,y:a.y-35});await move(dest);await up();await result('capture-failure-release-outside',baseline?0:1);
   }
   assert.deepEqual(errors,[]);await ctx.close();
  }
  console.log('V128 SERVE INPUT PASS',JSON.stringify({baseline,native}));
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
