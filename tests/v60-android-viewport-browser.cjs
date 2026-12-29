/* Android-like toolbar/visual viewport regression. Actual Chromium mobile
 * contexts exercise CSS geometry, touch targets, menu/editor, replay and
 * real layout viewport resizing. The independent stale-100dvh scenario is
 * simulated through native VisualViewport getters, not a physical Android. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=process.env.ARENA_ROOT||path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v60-android-viewport',baseline=process.env.ARENA_BASELINE==='1',native=process.env.ARENA_NATIVE==='1';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'}[path.extname(f)]||'application/octet-stream'}).end(d));});
const near=(a,b,t=1.5)=>Math.abs(a-b)<=t;
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu','--ignore-gpu-blocklist']:['--no-sandbox','--disable-webgl']});
try{for(const [w,h,visibleH,offset] of [[393,851,680,24],[851,393,260,14]]){
 if(process.env.ARENA_SIZE&&process.env.ARENA_SIZE!==w+'x'+h)continue;
 const context=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{let override=null;const vv=visualViewport,proto=Object.getPrototypeOf(vv);for(const k of ['width','height','offsetLeft','offsetTop']){const original=Object.getOwnPropertyDescriptor(proto,k).get;Object.defineProperty(vv,k,{configurable:true,get:()=>override?.[k]??original.call(vv)});}
  window.setAndroidBars=(width,height,offsetLeft=0,offsetTop=0)=>{override={width,height,offsetLeft,offsetTop};vv.dispatchEvent(new Event('resize'));vv.dispatchEvent(new Event('scroll'));};
  window.clearAndroidBars=()=>{override=null;vv.dispatchEvent(new Event('resize'));vv.dispatchEvent(new Event('scroll'));};
 });
 await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1&quality=low'+(native?'':'&lite=1'));
 await page.waitForFunction(()=>window.ArenaCareer&&window.ArenaTouchLayout&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),native);
 await page.evaluate(()=>Arena.startMatch({mode:'singles',target:7,difficulty:0,footwork:'manual',graphics:'low',seed:5,broadcastReplay:'on'}));
 await page.waitForFunction(()=>Arena.getStats().phase==='ready');await page.waitForTimeout(180);
 const geom=()=>page.evaluate(()=>{const box=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,r.width,r.height]};const controlEl=[...document.querySelectorAll('#joystick,.mobile-controls button,#assist,#arena-swipe-pad')].filter(e=>{const st=getComputedStyle(e);return !e.hidden&&st.display!=='none'&&st.visibility!=='hidden'&&e.getBoundingClientRect().width>0});const vv=visualViewport;return {layout:[innerWidth,innerHeight],visible:[vv.offsetLeft,vv.offsetTop,vv.width,vv.height],app:box(document.querySelector('.app')),stage:box(document.querySelector('#stage')),footer:box(document.querySelector('footer')),controls:controlEl.map(e=>({id:e.id||e.dataset.mobileShot,r:box(e),hit:e.contains(document.elementFromPoint(...(r=>[r.left+r.width/2,r.top+r.height/2])(e.getBoundingClientRect())))})),scroll:[scrollX,scrollY,document.querySelector('.app').scrollLeft,document.querySelector('.app').scrollTop],dvh:getComputedStyle(document.querySelector('.app')).height};});
 const check=(m,requireHit=true)=>{const [x,y,w,h]=m.visible;assert.ok(near(m.app[0],x)&&near(m.app[1],y)&&near(m.app[2],x+w)&&near(m.app[3],y+h),JSON.stringify(m));assert.ok(near(m.stage[3],y+h)&&near(m.footer[3],y+h),JSON.stringify(m));assert.deepEqual(m.scroll,[0,0,0,0]);for(const c of m.controls){assert.ok(c.r[0]>=x-1&&c.r[1]>=y-1&&c.r[2]<=x+w+1&&c.r[3]<=y+h+1,JSON.stringify(c));if(requireHit)assert.ok(c.hit,'touch target occluded: '+JSON.stringify(c));}};
 const full=await geom();if(!baseline)check(full);
 await page.evaluate(([w,h,y])=>setAndroidBars(w,h,0,y),[w,visibleH,offset]);await page.waitForTimeout(230);
 const shrunk=await geom(),prefix=(baseline?'baseline':'fixed')+'-'+w+'x'+h;await page.screenshot({path:path.join(out,prefix+'-bars-visible.png'),clip:{x:0,y:offset,width:w,height:visibleH}});
 if(baseline){const outside=shrunk.controls.filter(c=>c.r[3]>offset+visibleH+1);assert.ok(outside.length>0,'baseline must reproduce lower control clipping');console.log('V59 REPRO',JSON.stringify({size:[w,h],visible:shrunk.visible,app:shrunk.app,clipped:outside.map(x=>x.id)}));await context.close();continue;}
 check(shrunk);assert.deepEqual(shrunk.layout,[w,h]);assert.ok(shrunk.app[5]<full.app[5],'layout viewport intentionally unchanged while visible shrinks');
 // Actual touch controls remain playable with the toolbar exposed.
 await page.locator('#assist').tap();await page.locator('#assist').tap();
 await page.locator('[data-mobile-shot=forehand]').tap();await page.waitForFunction(()=>Arena.getStats().phase==='flight',null,{timeout:10000});check(await geom());
 const replayButton=page.locator('[data-last-point-replay]');await replayButton.waitFor({state:'visible',timeout:30000});await replayButton.tap();const replay=page.locator('.arena-replay');await replay.waitFor({state:'visible'});const replayBox=await replay.boundingBox();assert.ok(replayBox.y>=offset-1&&replayBox.y+replayBox.height<=offset+visibleH+1,JSON.stringify(replayBox));
 const speed=replay.locator('select');await speed.scrollIntoViewIfNeeded();await speed.selectOption('.4');const speedBox=await speed.boundingBox();assert.ok(speedBox.y>=offset-1&&speedBox.y+speedBox.height<=offset+visibleH+1);await page.screenshot({path:path.join(out,prefix+'-replay.png'),clip:{x:0,y:offset,width:w,height:visibleH}});await replay.locator('[data-rp-close]').scrollIntoViewIfNeeded();await replay.locator('[data-rp-close]').tap();assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
 // Real menu/pause and editor bounded by the visible rectangle. Edit a
 // movable target in the shrunken viewport, save it, restore bars and ensure
 // local saved normalized coordinates remain unchanged.
 await page.locator('#pause').tap();await page.waitForFunction(()=>Arena.isPaused());await page.locator('#pauseOverlay .arena-layout-menu-entry').tap();const editor=page.locator('#arena-layout-editor');await editor.waitFor({state:'visible'});
 const ed=await editor.boundingBox();assert.ok(near(ed.y,offset)&&near(ed.height,visibleH));await editor.locator('[data-layout-action=flip]').tap();const tools=await editor.locator('.arena-layout-tools').boundingBox();assert.ok(tools.y+tools.height<=offset+visibleH+1);
 // Use the actual free-layout drag UI, with the toolbar restored to
 // its upper position. Move one control into upper/central court and one
 // into lower central court; saved coordinates must survive bars/resize.
 await editor.locator('[data-layout-action=flip]').tap();
 const cdp=await context.newCDPSession(page),touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const drag=async(k,gx,gy)=>{
  const el=editor.locator('[data-key="'+k+'"]'),original=await el.boundingBox();
  const goal=await page.evaluate(({k,gx,gy})=>{const r=document.querySelector('#stage').getBoundingClientRect(),e=document.querySelector('#arena-layout-editor [data-key="'+k+'"]').getBoundingClientRect(),other=[...document.querySelectorAll('#arena-layout-editor [data-key],#arena-layout-editor .arena-layout-obstacle,#arena-layout-editor .arena-layout-tools')].filter(n=>n.dataset.key!==k&&(n.className!=='arena-layout-obstacle'||n.textContent==='Score')).map(n=>n.getBoundingClientRect()),candidates=[];for(let y=r.top+e.height/2+6;y<=r.bottom-e.height/2-6;y+=8)for(let x=r.left+e.width/2+6;x<=r.right-e.width/2-6;x+=8){const a={left:x-e.width/2,right:x+e.width/2,top:y-e.height/2,bottom:y+e.height/2};if(other.some(b=>a.left<b.right+4&&a.right+4>b.left&&a.top<b.bottom+4&&a.bottom+4>b.top))continue;const score=Math.hypot(x-(r.left+r.width*gx),y-(r.top+r.height*gy));candidates.push({x,y,score})}return candidates.sort((a,b)=>a.score-b.score)[0];},{k,gx,gy});
  assert.ok(goal,'free editor target '+k);const from={x:original.x+original.width/2,y:original.y+original.height/2,id:4};await touch('touchStart',[from]);await touch('touchMove',[{x:goal.x,y:goal.y,id:4}]);await touch('touchEnd',[]);const moved=await el.boundingBox();assert.ok(near(moved.x+moved.width/2,goal.x,3)&&near(moved.y+moved.height/2,goal.y,3),JSON.stringify({k,original,moved,goal}));return moved;
 };
 const joystick=await drag('joystick',.29,.43),forehand=await drag('forehand',.55,.83);
 assert.ok(joystick.y<forehand.y,'upper/central and lower custom positions');const slider=await editor.locator('[data-layout-size]').boundingBox();assert.ok(slider.y+slider.height<=offset+visibleH+1);
 await editor.locator('[data-layout-action=save]').tap();await editor.waitFor({state:'hidden'});const saved=await page.evaluate(()=>ArenaTouchLayout.get());assert.ok(saved[w>h?'landscape':'portrait'].joystick&&saved[w>h?'landscape':'portrait'].forehand);
 await page.locator('#pauseOverlay [data-arena-shot-input]').selectOption('swipe');
 await page.locator('#resume').tap();await page.waitForFunction(()=>!Arena.isPaused());check(await geom());assert.equal(await page.evaluate(()=>ArenaSwipeMode.get()),'swipe');
 await page.evaluate(()=>clearAndroidBars());await page.waitForTimeout(230);check(await geom());assert.deepEqual(await page.evaluate(()=>ArenaTouchLayout.get()),saved);assert.equal(await page.evaluate(()=>ArenaSwipeMode.get()),'swipe');
 // The browser's actual layout viewport also shrinks when toolbar behavior
 // resizes the layout rather than the visual viewport independently.
 await page.setViewportSize({width:w,height:visibleH});await page.waitForTimeout(230);const realResize=await geom();check(realResize);assert.deepEqual(realResize.layout,[w,visibleH]);assert.deepEqual(await page.evaluate(()=>ArenaTouchLayout.get()),saved);
 await page.setViewportSize({width:w,height:h});await page.waitForTimeout(230);check(await geom());
 await page.evaluate(()=>Arena.openMenu());await page.evaluate(([w,h,y])=>setAndroidBars(w,h,0,y),[w,visibleH,offset]);await page.waitForTimeout(230);const menu=await page.locator('#arena-career').boundingBox();assert.ok(near(menu.y,offset)&&near(menu.height,visibleH));await page.locator('[data-view=settings]').first().tap();await page.locator('#arena-career .arena-layout-menu-entry').scrollIntoViewIfNeeded();await page.locator('#arena-career .arena-layout-menu-entry').tap();assert.ok(await editor.isVisible());await editor.locator('[data-layout-action=cancel]').tap();assert.ok(await page.locator('#arena-career').isVisible());
 // Actual guest Quick Play intro is constrained to the same visible rectangle.
 await page.locator('.ac-nav [data-view=home]').tap();await page.locator('#arena-career [data-action=start]').scrollIntoViewIfNeeded();await page.locator('#arena-career [data-action=start]').tap();const intro=page.locator('.arena-broadcast');await intro.waitFor({state:'visible',timeout:30000});const introBox=await intro.boundingBox();assert.ok(introBox.y>=offset-1&&introBox.y+introBox.height<=offset+visibleH+1,JSON.stringify(introBox));await intro.locator('[data-bc-skip]').tap();await page.waitForFunction(()=>!Arena.isPaused());check(await geom());
 assert.deepEqual(errors,[]);console.log('V60 ANDROID VIEWPORT PASS',JSON.stringify({size:[w,h],native,visible:shrunk.visible,app:shrunk.app,controls:shrunk.controls.length,realResize:realResize.visible,stored:saved,errors}));await context.close();
}}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
