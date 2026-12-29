/* Actual user settings/menu + real touch/pointer gestures and real shot events. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v58-swipe-evidence',native=process.env.ARENA_NATIVE==='1';
fs.mkdirSync(out,{recursive:true});
const dirs={forehand:[0,-1],drop:[1,-1],drive:[1,0],smash:[0,1],backhand:[-1,0],net:[-1,-1]};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'}[path.extname(f)]||'application/octet-stream'}).end(d))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
try{for(const [width,height,types,touch] of [[320,568,['forehand','drop'],true],[568,320,[],true],[844,390,['drive','smash'],true],[960,640,['backhand','net'],false]]){
 if(process.env.ARENA_SIZE&&!process.env.ARENA_SIZE.split(',').includes(width+'x'+height))continue;
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const cdp=await ctx.newCDPSession(page);
 const press=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const url='http://127.0.0.1:'+server.address().port+'/?timingqa=1&profile=1'+(native?'':'&lite=1');
 const boot=async()=>{await page.goto(url);await page.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),native)};
 await boot();
 await page.locator('[data-view=settings]').first().click();
 let savedLayout=null;if(touch&&width===320){await page.locator('#arena-career .arena-layout-menu-entry').tap();const editor=page.locator('#arena-layout-editor'),l=await editor.locator('[data-key=lunge]').boundingBox(),p={x:l.x+l.width/2,y:l.y+l.height/2,id:9};await press('touchStart',[p]);await press('touchMove',[{...p,y:p.y-12}]);await press('touchEnd',[]);await editor.locator('[data-layout-action=save]').tap();await editor.waitFor({state:'hidden'});savedLayout=await page.evaluate(()=>ArenaTouchLayout.get());assert.ok(savedLayout.portrait?.lunge)}
 await page.locator('#arena-career [data-arena-shot-input]').selectOption('swipe');assert.equal(await page.evaluate(()=>ArenaSwipeMode.get()),'swipe');
 await page.locator('[data-pref=broadcastIntro]').selectOption('off');await page.locator('[data-pref=broadcastReplay]').selectOption('off');
 await boot();assert.equal(await page.evaluate(()=>ArenaSwipeMode.get()),'swipe');
 await page.evaluate(()=>{window.shots=[];Arena.on('shot',x=>shots.push(x))});
 const feedback=page.locator('#arena-swipe-feedback');
 let pointCounter=0;const freePoint=async()=>{const p=await page.evaluate(n=>{const c=document.querySelector('#court'),r=c.getBoundingClientRect(),hud=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,.court-chip,#chargeGauge,[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')],points=[];for(const fy of [.44,.55,.65,.35,.75])for(const fx of [.30,.64,.48,.20,.80]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)!==c||hud.some(e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return !e.hidden&&s.display!=='none'&&s.visibility!=='hidden'&&b.width&&b.height&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom}))continue;points.push({x,y})}return points.length?points[n%points.length]:null},pointCounter++);assert.ok(p,'free court start point');return p};
 const start=async(type,joystick=false)=>{
  const point=await freePoint();
  const p={...point,id:2},d=dirs[type],dest={...p,x:p.x+d[0]*30,y:p.y+d[1]*30};let j;
  if(touch){if(joystick){const q=await page.locator('#joystick').boundingBox();j={x:q.x+q.width*.56,y:q.y+q.height*.5,id:1};await press('touchStart',[j])}await press('touchStart',j?[j,p]:[p]);await press('touchMove',j?[j,dest]:[dest]);}
  else{await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(dest.x,dest.y,{steps:3})}
  await page.waitForFunction(t=>document.querySelector('#arena-swipe-feedback').dataset.selected===t,type,{timeout:4000});return async()=>{if(touch)await press('touchEnd',[]);else await page.mouse.up()};
 };
 // Real Quick Play via home entry and physical swipe serve.
 await page.locator('.ac-primary[data-action=start]').click();await page.waitForFunction(()=>Arena.getStats().phase==='ready');
 const inspect=await page.evaluate(()=>({pad:!!document.querySelector('#arena-swipe-pad'),guide:!document.querySelector('#arena-swipe-guide').hidden,buttons:[...document.querySelectorAll('[data-mobile-shot]')].filter(e=>getComputedStyle(e).visibility!=='hidden'&&e.offsetWidth).length,cameraLocked:document.querySelector('#centerCam').disabled}));assert.ok(!inspect.pad&&inspect.guide&&inspect.buttons===0&&inspect.cameraLocked,JSON.stringify(inspect));
 const p0=await freePoint();
 // Tap/tiny displacement and a start on actual HUD cannot strike.
 if(touch){const q={...p0,id:4};await press('touchStart',[q]);await press('touchEnd',[])}else await page.mouse.click(p0.x,p0.y);
 assert.equal(await page.evaluate(()=>shots.length),0);
 if(touch){const q={...p0,id:5};await press('touchStart',[q]);await press('touchMove',[{...q,x:q.x+3,y:q.y-4}]);await press('touchEnd',[])}
 else{await page.mouse.move(p0.x,p0.y);await page.mouse.down();await page.mouse.move(p0.x+3,p0.y-4);await page.mouse.up()}
 assert.equal(await page.evaluate(()=>shots.length),0);
 const score=await page.locator('.scoreboard').boundingBox(),h={x:score.x+score.width/2,y:score.y+score.height/2,id:6};
 if(touch){await press('touchStart',[h]);await press('touchMove',[{...h,y:h.y+45}]);await press('touchEnd',[])}else{await page.mouse.move(h.x,h.y);await page.mouse.down();await page.mouse.move(h.x,h.y+45);await page.mouse.up()}
 assert.equal(await page.evaluate(()=>shots.length),0);
 if(touch){await start('drive');await press('touchCancel',[]);assert.equal(await page.evaluate(()=>shots.length),0);await page.waitForFunction(()=>document.querySelector('#arena-swipe-feedback').dataset.selected==='');
  // Two canvas fingers are a pinch: cancel first rather than play a shot.
  const a={...await freePoint(),id:10},b={...await freePoint(),id:11};await press('touchStart',[a]);await press('touchStart',[a,b]);await press('touchMove',[{...a,x:a.x-25},{...b,x:b.x+25}]);await press('touchEnd',[]);assert.equal(await page.evaluate(()=>shots.length),0)}
 const zoom=await page.evaluate(()=>Arena.getGraphics().cameraZoom);await page.mouse.move(p0.x,p0.y);await page.mouse.wheel(0,-220);assert.equal(await page.evaluate(()=>Arena.getGraphics().cameraZoom),zoom);
 // Cancel an in-progress direction with Pause: releasing after Pause cannot serve.
 const cancelServe=await start('backhand');await page.keyboard.press('Escape');await page.waitForFunction(()=>Arena.isPaused());await cancelServe();assert.equal(await page.evaluate(()=>shots.length),0);assert.equal(await feedback.getAttribute('data-selected'),'');await page.locator('#resume').click();await page.waitForFunction(()=>!Arena.isPaused());
 const finishServe=await start('forehand',touch);await page.waitForFunction(()=>!document.querySelector('#chargeGauge').hidden);await page.screenshot({path:path.join(out,width+'-serve-held.png')});await finishServe();
 await page.waitForFunction(()=>shots.some(e=>e.side===0&&e.serve));assert.equal(await page.evaluate(()=>shots.find(e=>e.side===0&&e.serve).stroke),'flickServe');
 await page.waitForFunction(()=>Arena.getStats().phase==='flight');await page.screenshot({path:path.join(out,width+'-quick-flight.png')});
 // Diagonal Drop gesture maps to real short serve while serving.
 await page.evaluate(()=>{Arena.openMenu();shots.length=0});await page.locator('.ac-primary[data-action=start]').click();await page.waitForFunction(()=>Arena.getStats().phase==='ready');const finishShort=await start('drop');await finishShort();await page.waitForFunction(()=>shots.some(e=>e.side===0&&e.serve));assert.equal(await page.evaluate(()=>shots.find(e=>e.side===0&&e.serve).stroke),'shortServe');
 console.log('SWIPE FLICK AND SHORT SERVE PASS',width,height,JSON.stringify(inspect));
 // Practice uses deterministic real incoming feeds and the normal contact path.
 for(const type of types){let passed=false;
  for(let attempt=0;attempt<3&&!passed;attempt++){
   await page.evaluate(seed=>{Arena.openMenu();shots.length=0;Arena.startMatch({mode:'practice',drill:'tutorial',target:21,footwork:'assist',seed,graphics:'low'})},44+attempt);
   let release;
   try{await page.waitForFunction(()=>Arena.getTimingQA().current&&Arena.getTimingQA().current.delta<-.4,null,{timeout:10000});release=await start(type);
    await page.waitForFunction(()=>{const c=Arena.getTimingQA().current;return c&&c.delta>=-.12&&c.delta<=.06&&c.eligible},null,{timeout:10000,polling:'raf'});
    await release();release=null;
    await page.waitForFunction(()=>shots.some(e=>e.side===0&&!e.serve),null,{timeout:6000});
    const row=await page.evaluate(()=>({shot:shots.find(e=>e.side===0&&!e.serve),timing:Arena.getTimingQA().last}));assert.equal(row.timing.swipeIntent.type,type);assert.equal(row.shot.stroke,row.timing.swipeTechnique);assert.ok(['clear','net','drop','drive','smash'].includes(row.timing.shot));
    await page.screenshot({path:path.join(out,width+'-'+type+'.png')});console.log('REAL SWIPE SHOT PASS',width,type,JSON.stringify(row));passed=true;
   }catch(e){if(release)await release();console.log('SWIPE RETRY',width,type,attempt,String(e),await page.evaluate(()=>({state:Arena.getSnapshot().phase,msg:Arena.getSnapshot().message,shots,timing:Arena.getTimingQA()})))}
  }
  assert.ok(passed,'No real return for '+type);
 }
 // Mode toggle from paused match, no hidden pads or broken button settings.
 await page.locator('#pause').click();await page.locator('#pauseOverlay [data-arena-shot-input]').selectOption('buttons');assert.equal(await page.evaluate(()=>ArenaSwipeMode.get()),'buttons');assert.equal(await feedback.isVisible(),false);assert.equal(await page.locator('#centerCam').isDisabled(),false);assert.equal(await page.evaluate(()=>Arena.isPaused()),true);if(savedLayout)assert.deepEqual(await page.evaluate(()=>ArenaTouchLayout.get()),savedLayout);
 await page.locator('#resume').click();assert.equal(await page.evaluate(()=>Arena.isPaused()),false);if(touch)assert.ok(await page.locator('[data-mobile-shot=forehand]').isVisible());
 // Buttons mode restores the ordinary manual camera drag/wheel.
 await page.evaluate(()=>{Arena.openMenu();Arena.startMatch({mode:'singles',target:21,difficulty:1,footwork:'manual',camera:'action',graphics:'low',seed:5})});await page.waitForFunction(()=>Arena.getStats().phase==='ready');
 const cp=await freePoint(),before=await page.evaluate(()=>Arena.getCameraProfile().position);
 if(touch){const q={...cp,id:12};await press('touchStart',[q]);await press('touchMove',[{...q,x:q.x+45,y:q.y+20}]);await press('touchEnd',[])}else{await page.mouse.move(cp.x,cp.y);await page.mouse.down();await page.mouse.move(cp.x+45,cp.y+20,{steps:3});await page.mouse.up()}
 await page.waitForTimeout(250);const after=await page.evaluate(()=>Arena.getCameraProfile().position);assert.ok(Math.hypot(...after.map((v,i)=>v-before[i]))>.01,'manual drag restored');
 await page.mouse.move(cp.x,cp.y);await page.mouse.wheel(0,-150);await page.waitForFunction(()=>Arena.getGraphics().cameraZoom>1.01);
 assert.deepEqual(errors,[]);await ctx.close();
}}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
