// Real match pause, mode switch, and full customization access on desktop/mobile.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
 try{
  for(const viewport of [{width:1200,height:800},{width:390,height:844},{width:844,height:390}]){
   const p=await browser.newPage({viewport,hasTouch:viewport.width<900}),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:'+server.address().port+'/?lite=1');
   await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode&&window.ArenaTouchLayout);
   await p.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:41,graphics:'low',broadcastIntro:'off'});ArenaCareer.hide()});
   await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
   await p.locator('#pause').click();
   const pause=p.locator('#pauseOverlay'),input=pause.locator('[data-arena-shot-input]'),row=pause.locator('.arena-shot-input-compact');
   await row.waitFor({state:'visible'});
   assert.equal(await row.locator('small').count(),0);
   assert.equal(await pause.locator('.arena-trail-settings,.arena-swipe-sensitivity,.arena-desktop-bh-pref').count(),0);
   assert.deepEqual(await input.locator('option').allTextContents(),['Swipe','Buttons']);
   const box=await row.boundingBox();assert.ok(box.height<60,JSON.stringify({viewport,box}));
   await input.selectOption('buttons');assert.equal(await p.evaluate(()=>ArenaSwipeMode.get()),'buttons');
   await input.selectOption('swipe');assert.equal(await p.evaluate(()=>ArenaSwipeMode.get()),'swipe');
   assert.equal(await p.evaluate(()=>Arena.isPaused()),true);
   if(await pause.locator('.arena-layout-menu-entry').isVisible()){
   await pause.locator('.arena-layout-menu-entry').click();
   const editor=p.locator('#arena-layout-editor');await editor.waitFor({state:'visible'});
   assert.equal(await editor.locator('[data-swipe-sensitivity]').getAttribute('max'),'1000');
   assert.equal(await editor.locator('.arena-trail-settings').count(),1);
   await editor.locator('[data-layout-action=cancel]').click();await editor.waitFor({state:'hidden'});
   }else assert.equal(viewport.width,1200);
   await pause.locator('#resume').click();await p.waitForFunction(()=>!Arena.isPaused());
   await p.evaluate(()=>Arena.openMenu());await p.locator('#arena-career [data-view=settings]').first().click();
   const settings=p.locator('#arena-career');await settings.locator('.arena-shot-input-pref small').waitFor({state:'visible'});
   assert.equal(await settings.locator('[data-arena-shot-input]').inputValue(),'swipe');
   assert.equal(await settings.locator('[data-swipe-sensitivity]').getAttribute('max'),'1000');
   assert.equal(await settings.locator('.arena-trail-settings').count(),1);
   assert.deepEqual(errors,[]);console.log('COMPACT PAUSE PASS',JSON.stringify({viewport,height:box.height}));await p.close();
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
