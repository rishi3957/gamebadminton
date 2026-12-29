const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),http=require('http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v54-custom-touch',lite=process.env.ARENA_NATIVE!=='1';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'}[path.extname(f)]||'application/octet-stream'}).end(d))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:lite?['--no-sandbox','--disable-webgl']:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu','--ignore-gpu-blocklist','--no-zygote']});
try{
for(const [width,height] of (process.env.ARENA_SIZE?[process.env.ARENA_SIZE.split('x').map(Number)]:[[320,568],[390,844],[568,320],[844,390]])){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1'+(lite?'&lite=1':''));
 await page.waitForFunction(()=>window.ArenaCareer&&window.ArenaTouchLayout&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
 assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),!lite);
 await page.locator('[data-view=settings]').first().tap();await page.locator('#arena-career .arena-layout-menu-entry').tap();await page.locator('#arena-layout-editor').waitFor({state:'visible'});
 const editor=page.locator('#arena-layout-editor'),control=editor.locator('[data-key=lunge]'),before=await control.boundingBox();
 await page.screenshot({path:path.join(out,width+'-default-editor.png')});
 // Drag to a safe open position a few pixels above the default LUNGE.
 const cdp=await ctx.newCDPSession(page);
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const p={x:before.x+before.width/2,y:before.y+before.height/2,id:3};
 await touch('touchStart',[p]);await touch('touchMove',[{...p,y:p.y-12}]);await touch('touchEnd',[]);
 const after=await control.boundingBox();assert.ok(after.y<before.y-5,JSON.stringify({width,before,after})); 
 // Unsafe movement outside playable viewport must not overwrite last valid placement.
 const q={x:after.x+after.width/2,y:after.y+after.height/2,id:4};
 await touch('touchStart',[q]);await touch('touchMove',[{...q,x:2,y:2}]);await touch('touchEnd',[]);
 assert.deepEqual(await control.boundingBox(),after);
 const drop=editor.locator('[data-key=drop]'),net=editor.locator('[data-key=net]'),dr=await drop.boundingBox(),nr=await net.boundingBox(),swap={x:dr.x+dr.width/2,y:dr.y+dr.height/2,id:7};
 await touch('touchStart',[swap]);await touch('touchMove',[{...swap,x:nr.x+nr.width/2,y:nr.y+nr.height/2}]);await touch('touchEnd',[]);
 assert.ok(Math.abs((await drop.boundingBox()).x-nr.x)<.6,'shot swap applied');assert.ok(Math.abs((await net.boundingBox()).x-dr.x)<.6,'shot swap companion applied');
 await page.screenshot({path:path.join(out,width+'-editor.png')});
 await editor.locator('[data-layout-action=save]').tap();await editor.waitFor({state:'hidden',timeout:5000});
 const saved=await page.evaluate(()=>ArenaTouchLayout.get());assert.ok(saved[width>height?'landscape':'portrait'].lunge);
 // Rotation selects a separate layout, returning restores the customized one.
 await page.setViewportSize({width:height,height:width});await page.waitForTimeout(250);assert.ok(!(await page.evaluate(()=>ArenaTouchLayout.get()[innerWidth>innerHeight?'landscape':'portrait'])));
 await page.setViewportSize({width,height});await page.waitForTimeout(250);assert.deepEqual(await page.evaluate(()=>ArenaTouchLayout.get()),saved);
 await page.reload();await page.waitForFunction(()=>window.ArenaCareer&&window.ArenaTouchLayout&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
 assert.deepEqual(await page.evaluate(()=>ArenaTouchLayout.get()),saved);
 await page.evaluate(()=>Arena.startMatch({mode:'doubles',target:21,difficulty:1,footwork:'manual',camera:'action',graphics:'low',seed:5}));await page.waitForFunction(()=>Arena.getStats().phase==='ready');
 const getTargets=()=>page.evaluate(()=>Array.from(document.querySelectorAll('#joystick,.mobile-controls button,#assist')).map(e=>{const r=e.getBoundingClientRect();return {k:e.id||e.dataset.mobileShot,x:r.x,y:r.y,w:r.width,h:r.height,visible:r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden',hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}}).filter(t=>t.visible));
 function check(targets){console.log("RECTS",width,JSON.stringify(targets));for(let i=0;i<targets.length;i++){const a=targets[i];assert.ok(a.hit&&a.x>=0&&a.x+a.w<=width+.5&&a.y>=0&&a.y+a.h<=height+.5,JSON.stringify(a));for(let j=i+1;j<targets.length;j++){const b=targets[j];assert.ok(a.x+a.w<=b.x+.5||b.x+b.w<=a.x+.5||a.y+a.h<=b.y+.5||b.y+b.h<=a.y+.5,JSON.stringify({a,b,width}));}}}
 const ready=await getTargets();check(ready);
 const callout=await page.locator('#callout').boundingBox();assert.ok(ready.every(t=>t.x+t.w<=callout.x+.5||callout.x+callout.width<=t.x+.5||t.y+t.h<=callout.y+.5||callout.y+callout.height<=t.y+.5),'serve prompt is not behind controls');assert.ok(Math.abs(ready.find(x=>x.k==='lunge').y-after.y)<.6,'persisted drag applied to actual live button');
 await page.screenshot({path:path.join(out,width+'-serve.png')});
 const joy=ready.find(t=>t.k==='joystick'),shot=ready.find(t=>t.k==='backhand');
 const a={id:1,x:joy.x+joy.w*.75,y:joy.y+joy.h*.5},b={id:2,x:shot.x+shot.w*.5,y:shot.y+shot.h*.5};
 await touch('touchStart',[a]);await touch('touchStart',[a,b]);await page.waitForFunction(()=>!document.querySelector('#chargeGauge').hidden);await touch('touchEnd',[]);
 await page.waitForFunction(()=>Arena.getStats().phase==='flight');await page.waitForFunction(()=>document.querySelector('#chargeGauge').hidden);const flight=await getTargets();check(flight);assert.ok(Math.abs(ready.find(x=>x.k==='forehand').y-flight.find(x=>x.k==='forehand').y)<.6,'same forehand position through serve');assert.equal(flight.filter(t=>['backhand','forehand','drop','net','drive','smash'].includes(t.k)).length,6);
 assert.ok(Math.abs(flight.find(t=>t.k==='drop').x-nr.x)<.6&&Math.abs(flight.find(t=>t.k==='net').x-dr.x)<.6,'swapped shots applied during a real rally');
 await page.locator('#split').tap();await page.waitForFunction(()=>document.querySelector('#split').dataset.splitState==='active',null,{timeout:5000});
 await page.screenshot({path:path.join(out,width+'-flight.png')});
 assert.deepEqual(errors,[]);
 await page.locator('#pause').tap();await page.locator('#pauseOverlay .arena-layout-menu-entry').tap();await editor.waitFor({state:'visible'});await editor.locator('[data-layout-action=reset]').tap();await page.waitForTimeout(500);assert.equal(await editor.isVisible(),true);assert.equal(await page.evaluate(()=>Arena.isPaused()),true,'Reset stays in paused editor');await editor.locator('[data-layout-action=save]').tap();await editor.waitFor({state:'hidden'});assert.deepEqual(await page.evaluate(()=>ArenaTouchLayout.get()[innerWidth>innerHeight?'landscape':'portrait']),{});assert.equal(await page.evaluate(()=>Arena.isPaused()),true,'saving layout must not click through to Resume');
 await page.locator('#pauseOverlay .arena-layout-menu-entry').tap();await editor.waitFor({state:'visible'});await editor.locator('[data-layout-action=cancel]').tap();await editor.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>Arena.isPaused()),true,'cancel must not click through');
 await page.locator('#resume').tap();await page.waitForFunction(()=>!Arena.isPaused());const resetTargets=await getTargets();check(resetTargets);assert.ok(Math.abs(resetTargets.find(t=>t.k==='lunge').y-before.y)<.6,'default live placement restored');
 await ctx.close();console.log('TOUCH LAYOUT PASS',width,height,JSON.stringify({ready:ready.length,flight:flight.length,drag:[before.y,after.y]}));
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
