// Exercise actual mouse/touch events against the live game markup and pause handlers.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const srv=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{let data=fs.readFileSync(f);
   if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0');
   res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);
  }catch{res.writeHead(404).end()}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
 try{
  for(const [width,height,touch] of [[1200,800,false],[390,844,true],[844,390,true]]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+srv.address().port+'/?lite=1');
   await page.waitForFunction(()=>window.Arena&&window.ArenaCareer);
   await page.evaluate(()=>{Arena.startMatch({mode:'singles',broadcastIntro:'off',seed:33});ArenaCareer.hide();});
   const overlay=page.locator('#pauseOverlay'),pause=page.locator('#pause'),resume=page.locator('#resume');
   const point=()=>page.evaluate(()=>{const b=document.getElementById('pauseOverlay'),r=b.getBoundingClientRect();for(let y=r.top+3;y<r.bottom-3;y+=5)for(let x=r.left+3;x<r.right-3;x+=5)if(document.elementFromPoint(x,y)===b)return{x,y};return null});
   const tap=async()=>{const pos=await point();assert.ok(pos,'missing backdrop');if(touch)await page.touchscreen.tap(pos.x,pos.y);else await page.mouse.click(pos.x,pos.y);};
   await pause.click();await overlay.waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>Arena.isPaused()),true);
   await page.locator('#pauseHeading').click();assert.ok(await overlay.isVisible());
   await overlay.locator('.arena-pause-sensitivity summary').first().click();assert.ok(await overlay.isVisible());
   await overlay.locator('.arena-pause-sensitivity summary').first().click();
   if(!touch){
    const heading=await page.locator('#pauseHeading').boundingBox(),pos=await point();
    await page.mouse.move(heading.x+10,heading.y+10);await page.mouse.down();await page.mouse.move(pos.x,pos.y,{steps:8});await page.mouse.up();
    assert.ok(await overlay.isVisible(),'dragging out of panel must not resume');
   }
   await page.evaluate(()=>document.getElementById('resume').disabled=true);
   await tap();assert.ok(await overlay.isVisible(),'disabled resume must be respected');
   await page.evaluate(()=>document.getElementById('resume').disabled=false);
   const before=await page.evaluate(()=>Arena.getSnapshot());await tap();await overlay.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
   const after=await page.evaluate(()=>Arena.getSnapshot());assert.equal(after.matchId,before.matchId);assert.equal(after.phase,before.phase);assert.deepEqual(after.points,before.points);
   await pause.click();await resume.click();await overlay.waitFor({state:'hidden'});
   // Online options close locally, never pause or restart the network match.
   await page.evaluate(()=>{Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});Arena.startMatch({mode:'singles',multiplayer:true,broadcastIntro:'off',seed:17});ArenaCareer.hide();});
   await pause.click();await overlay.waitFor({state:'visible'});assert.equal(await page.evaluate(()=>Arena.isOnlineOptionsOpen()),true);assert.equal(await page.evaluate(()=>Arena.isPaused()),false);
   const onlineId=await page.evaluate(()=>Arena.getSnapshot().matchId);await tap();await overlay.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>Arena.isOnlineOptionsOpen()),false);assert.equal(await page.evaluate(()=>Arena.isPaused()),false);assert.equal(await page.evaluate(()=>Arena.getSnapshot().matchId),onlineId);
   assert.deepEqual(errors,[]);console.log('V160 backdrop resume PASS',width,height,touch?'touch':'mouse');await ctx.close();
  }
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
