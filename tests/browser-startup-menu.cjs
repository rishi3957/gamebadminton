/* Actual first-paint regression: never show the legacy setup popup, including
 * a deliberately delayed career bundle and unavailable bundle. Local UI only. */
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{let server,browser;try{
 server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
 const launch={headless:true,args:['--disable-webgl']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--no-sandbox');}
 const url='http://127.0.0.1:'+server.address().port+'/?lite=1';
 browser=await chromium.launch(launch);
 for(const viewport of [{width:1067,height:720},{width:390,height:844}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<500});const errors=[];page.on('pageerror',e=>errors.push(e.message));let release,requested;const requestedPromise=new Promise(r=>requested=r),gate=new Promise(r=>release=r);
  await page.route('**/career.js?*',async route=>{requested();await gate;await route.continue();});
  await page.goto(url,{waitUntil:'commit'});await requestedPromise;await page.locator('#arena-boot').waitFor({state:'visible'});
  // Observe an actual first paint while the core has had time to run, but the menu bundle isn't available.
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#setup').isVisible(),false);assert.equal(await page.locator('#start').isVisible(),false);assert.equal(await page.locator('.app').isVisible(),false);assert.equal(await page.evaluate(()=>!!window.ArenaCareer),false);
  release();await page.waitForFunction(()=>!!window.ArenaCareer);await page.locator('.ac-primary[data-action="start"]').waitFor({state:'visible'});
  assert.equal(await page.locator('#arena-boot').isVisible(),false);assert.equal(await page.locator('#setup').isVisible(),false);assert.equal(await page.locator('#start').isVisible(),false);
  await page.locator('.ac-primary[data-action="start"]').click();await page.waitForFunction(()=>Arena.getSnapshot().phase==='ready');assert.equal(await page.locator('#arena-career').isVisible(),false);assert.equal(await page.locator('#setup').isVisible(),false);assert.equal(await page.locator('#court').isVisible(),true);
  await page.keyboard.press('Escape');await page.locator('#quit').waitFor({state:'visible'});await page.locator('#quit').click();await page.locator('.ac-primary[data-action="start"]').waitFor({state:'visible'});assert.equal(await page.locator('#setup').isVisible(),false);assert.equal(await page.locator('#arena-boot').isVisible(),false);assert.deepEqual(errors,[]);
  console.log('STARTUP MENU PASS',JSON.stringify(viewport));await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.clock.install();await page.route('**/career.js?*',route=>route.abort());await page.goto(url,{waitUntil:'domcontentloaded'});await page.locator('#arena-boot').waitFor({state:'visible'});await page.clock.fastForward(31000);assert.equal(await page.locator('#arena-boot-reload').isVisible(),true);assert.equal(await page.locator('#setup').isVisible(),false);console.log('STARTUP RETRY PASS (missing career bundle, old setup never visible)');
 }finally{await browser?.close();server?.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
