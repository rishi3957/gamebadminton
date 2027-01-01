const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v151-startup';
const release=require('../package.json').version.split('.')[1];
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 const url='http://127.0.0.1:'+server.address().port;
 const inspect=page=>page.evaluate(()=>({boot:document.body.classList.contains('arena-booting'),model:window.Arena?.getGraphics().modelStatus,career:!!window.ArenaCareer,release:window.Arena?.releaseVersion,menuVisibility:document.querySelector('#arena-career')&&getComputedStyle(document.querySelector('#arena-career')).visibility,progress:document.querySelector('#arena-boot-progress').getAttribute('aria-valuenow'),message:document.querySelector('#arena-boot-message').textContent,invite:!!document.querySelector('.arena-online[open]'),menuVersion:document.querySelector('.ac-release')?.textContent,headerVersion:document.querySelector('.app [data-arena-version]')?.textContent}));
 try{
  for(const [name,viewport,room] of [['desktop',{width:1000,height:700},false],['mobile',{width:844,height:390},true]]){
   const ctx=await browser.newContext({viewport,isMobile:room,hasTouch:room,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   let unblock,seen;const blocking=new Promise(r=>unblock=r),observed=new Promise(r=>seen=r);
   await page.route(/\/assets\/blender-female\.glb(?:\?|$)/,async route=>{seen();await blocking;await route.continue();});
   await page.goto(url+'/?quality=low'+(room?'&room=123456':''),{waitUntil:'domcontentloaded'});
   try{
    await Promise.race([observed,new Promise((_,rej)=>setTimeout(()=>rej(Error('Model was not requested')),90000))]);
    await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='loading',null,{timeout:90000});
    const loading=await inspect(page);console.log('REAL MODEL BLOCKED',name,loading);assert.equal(loading.boot,true);assert.equal(loading.menuVisibility,'hidden');assert.equal(loading.invite,false);assert.equal(loading.progress,'4');assert.equal(await page.locator('#arena-boot .boot-version').innerText(),'V'+release);
    assert.ok(await page.locator('#arena-boot').isVisible());await page.screenshot({path:path.join(out,name+'-boot.png')});
   }finally{unblock();}
   await page.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&!document.body.classList.contains('arena-booting'),null,{timeout:90000});
   const ready=await inspect(page);assert.equal(ready.menuVisibility,'visible');assert.equal(ready.menuVersion,'V'+release);assert.equal(ready.headerVersion,'V'+release);assert.equal(ready.release,release);assert.equal(await page.locator('#arena-boot').isVisible(),false);
   if(room){await page.waitForFunction(()=>!!document.querySelector('.arena-online[open]'));assert.equal(await page.locator('.arena-online [name=code]').inputValue(),'123456');}else{assert.ok(await page.locator('#arena-career [data-action=start]').isEnabled());await page.screenshot({path:path.join(out,name+'-menu.png')});}
   assert.deepEqual(errors,[]);console.log('STARTUP READY',name,ready);await ctx.close();
  }
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),page=await ctx.newPage();await page.goto(url+'/?lite=1');await page.waitForFunction(()=>window.ArenaCareer&&!document.body.classList.contains('arena-booting'));const lite=await inspect(page);assert.equal(lite.model,'lite');assert.equal(lite.menuVersion,'V'+release);console.log('LITE READY',lite);await ctx.close();
  const fail=await browser.newContext({viewport:{width:840,height:600}}),p=await fail.newPage();await p.route(/\/assets\/court-athlete\.glb(?:\?|$)/,r=>r.abort());await p.goto(url+'/?quality=low');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='error'&&document.querySelector('#arena-boot-actions').hidden===false,null,{timeout:90000});const fault=await inspect(p);assert.equal(fault.boot,true);assert.equal(fault.menuVisibility,'hidden');assert.ok(await p.locator('#arena-boot-reload').isVisible());await p.locator('#arena-boot-lite').click();await p.waitForFunction(()=>window.ArenaCareer&&!document.body.classList.contains('arena-booting'));assert.equal((await inspect(p)).model,'lite');console.log('ERROR RETRY & LITE EXIT PASS',fault.message);await fail.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
