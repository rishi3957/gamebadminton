// Real native swipe input, shared dock position/appearance, and independent
// MOVE control settings in both phone orientations.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0');res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-webgl']});
 try{
  for(const viewport of [{width:390,height:844},{width:844,height:390}]){
   const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('arena.shot-input-mode.v1','swipe'));
   await page.goto('http://127.0.0.1:'+server.address().port+'/?lite=1&quality=low');
   await page.waitForFunction(()=>window.ArenaTouchLayout&&window.ArenaCareer&&window.ArenaSwipeMode&&document.querySelector('#arena-swipe-distance-meter'));
   await page.evaluate(()=>ArenaSwipeMode.set('swipe'));
   const cdp=await ctx.newCDPSession(page),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   const start=async()=>{await page.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,footwork:'manual',graphics:'low',broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide()});await page.waitForFunction(()=>Arena.getStats().phase==='ready');await page.waitForTimeout(140);};
   const metrics=()=>page.evaluate(()=>{const get=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,right:r.right,y:r.y,bottom:r.bottom,w:r.width,h:r.height,hidden:e.hidden||s.display==='none'||s.visibility==='hidden',opacity:Number(s.opacity),pointer:s.pointerEvents,band:e.dataset.band,length:e.dataset.length,velocity:e.dataset.velocity,bonus:e.dataset.bonus,gain:e.dataset.gainSetting};};return {dock:get('powerDock'),move:get('joystick'),length:get('arena-swipe-distance-meter'),power:get('arena-swipe-power-meter'),velocity:get('arena-swipe-velocity-meter'),gain:get('arena-swipe-gain-meter'),contact:get('contactFeedback')};});
   const gesture=async()=>{const from=await page.evaluate(()=>{const court=document.querySelector('#court'),r=court.getBoundingClientRect();for(const fy of [.57,.62,.48,.70])for(const fx of [.44,.50,.57,.35]){const x=r.left+r.width*fx,y=r.top+r.height*fy,d=Math.min(r.width,r.height)*.30;if([0,.5,1].every(f=>document.elementFromPoint(x,y-d*f)===court))return {x,y,d,id:4};}return null;});assert(from,'free court swipe');const point={x:from.x,y:from.y,id:4};await send('touchStart',[point]);await send('touchMove',[{...point,y:point.y-from.d}]);await page.waitForFunction(()=>!document.querySelector('#arena-swipe-distance-meter').hidden);return metrics();};
   const check=a=>{assert(!a.length.hidden&&!a.power.hidden,JSON.stringify(a));assert(a.length.w>15&&a.length.right<=a.power.x-.5,JSON.stringify(a));assert(a.length.x>=a.dock.x-.5&&a.power.right<=a.dock.right+.5);assert(Math.abs(a.length.y-a.power.y)<1&&Math.abs(a.length.h-a.power.h)<1);assert.equal(a.power.pointer,'none');assert.equal(a.length.pointer,'none');assert.ok(+a.length.length>0);assert(!a.velocity.hidden&&!a.gain.hidden);assert(a.length.right<=a.velocity.x+.1&&a.velocity.right<=a.gain.x+.1&&a.gain.right<=a.power.x+.1,JSON.stringify(a));assert.equal(a.velocity.pointer,'none');assert.equal(a.gain.pointer,'none');assert.ok(+a.velocity.velocity>0&&+a.gain.bonus>0);assert.match(a.length.band,/^(front|mid|rear|over)$/);};
   await start();assert(!(await metrics()).length.hidden);assert(!(await metrics()).velocity.hidden&&!(await metrics()).gain.hidden);const before=await gesture();check(before);
   await send('touchCancel',[]);await page.waitForFunction(()=>!document.querySelector('#arena-swipe-distance-meter').hidden&&document.querySelector('#arena-swipe-distance-meter').dataset.length==='0');
   await page.evaluate(()=>Arena.openMenu());
   const editor=page.locator('#arena-layout-editor');
   await page.locator('[data-view=settings]').first().tap();await page.locator('#arena-career .arena-layout-menu-entry').tap();await editor.waitFor({state:'visible'});
   const select=k=>editor.locator('[data-layout-select]').selectOption(k);
   const slider=(name,v)=>editor.locator('[data-layout-'+name+']').evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}))},v);
   await select('joystick');await slider('size',80);await slider('opacity',55);
   await select('powerDock');await slider('opacity',72);
   await editor.locator('[data-layout-action=save]').tap();await editor.waitFor({state:'hidden'});await start();const after=await gesture();check(after);
   assert(after.move.w<before.move.w-2,JSON.stringify({before,after}));assert.equal(after.move.opacity,.55);
   assert(Math.abs(after.power.w-before.power.w)<1&&Math.abs(after.length.w-before.length.w)<1,JSON.stringify({before,after}));
   assert.equal(after.length.opacity,.72);assert.equal(after.power.opacity,.72);assert.equal(after.velocity.opacity,.72);assert.equal(after.gain.opacity,.72);
   await send('touchCancel',[]);await page.waitForFunction(()=>!document.querySelector('#arena-swipe-distance-meter').hidden&&document.querySelector('#arena-swipe-distance-meter').dataset.length==='0');
   assert.equal((await metrics()).velocity.velocity,'0.00');assert.equal((await metrics()).gain.bonus,'0');assert.deepEqual(errors,[]);console.log('V136 real swipe-distance rails + independent movement layout PASS',JSON.stringify({viewport,before,after}));await ctx.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
