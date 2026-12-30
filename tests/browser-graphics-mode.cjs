/* Browser regression: accurately label actual 3D vs compatibility graphics.
 * Only local software and synthetic UI sessions. */
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 let server,browser;
 try{
  server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname;const name=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!name.startsWith(root+path.sep)){res.writeHead(403).end();return;}try{res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html'})[path.extname(name)]||'application/octet-stream');res.end(fs.readFileSync(name));}catch{res.writeHead(404).end();}});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const url='http://127.0.0.1:'+server.address().port,launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};
  if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox');}
  browser=await chromium.launch(launch);const page=await browser.newPage({viewport:{width:1200,height:800}});let errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/?lite=1');await page.waitForFunction(()=>!!window.ArenaCareer);
  assert.deepEqual(await page.evaluate(()=>Arena.getGraphics().fallbackReason),'selected');
  assert.ok(await page.getByText('Lite mode is selected.',{exact:false}).isVisible());
  assert.match(await page.locator('.ac-hero-caption').innerText(),/LITE GRAPHICS/);
  await page.getByRole('button',{name:'TRY FULL 3D'}).click();await page.waitForURL(url+'/');await page.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready');
  assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true);
  assert.equal(await page.locator('.ac-graphics-notice').count(),0);assert.match(await page.locator('.ac-hero-caption').innerText(),/REAL 3D/);assert.deepEqual(errors,[]);
  await browser.close();
  browser=await chromium.launch({...launch,args:[...launch.args,'--disable-webgl']});
  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});errors=[];mobile.on('pageerror',e=>errors.push(e.message));
  await mobile.goto(url);await mobile.waitForFunction(()=>!!window.ArenaCareer);
  assert.equal(await mobile.evaluate(()=>Arena.getGraphics().fallbackReason),'unavailable');
  assert.ok(await mobile.getByText('Full 3D graphics are unavailable',{exact:false}).isVisible());
  await mobile.evaluate(()=>ArenaSwipeMode.set('buttons'));await mobile.locator('.ac-primary[data-action="start"]').tap();await mobile.waitForFunction(()=>Arena.getStats().phase==='ready');
  assert.ok(await mobile.locator('#compatBadge').isVisible());assert.equal((await mobile.locator('#compatBadge').innerText()).trim(),'· LITE');
  await mobile.locator('[data-mobile-shot="backhand"]').tap();await mobile.waitForFunction(()=>Arena.getStats().phase==='flight',null,{timeout:5000});assert.deepEqual(errors,[]);
  console.log('GRAPHICS MODE PASS: selected lite, retry to actual WebGL, unavailable mobile 3D clearly labeled and playable');
 }finally{await browser?.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
