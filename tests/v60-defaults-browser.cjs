/* Genuine local Quick Play and settings, no account or production actions. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});try{
 for(const old of [false,true]){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(old)await page.addInitScript(()=>{if(!localStorage.getItem('onlybadminton.preferences.v1'))localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify({mode:'singles',target:7,footwork:'manual',difficulty:2,graphics:'low',broadcastIntro:'off'}))});
  const ready=()=>page.waitForFunction(()=>window.ArenaCareer&&window.Arena&&Arena.getGraphics().webgl===false);
  const url='http://127.0.0.1:'+server.address().port+'/?lite=1';await page.goto(url);await ready();
  assert.equal(await page.locator('[data-pref=target]').inputValue(),'21');assert.equal(await page.locator('[data-pref=footwork]').inputValue(),'assist');
  if(old)assert.equal(await page.locator('[data-pref=difficulty]').inputValue(),'2');
  await page.locator('#arena-career [data-action=start]').tap();await page.waitForFunction(()=>Arena.getStats().phase==='ready');assert.equal(await page.locator('#assist').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#targetLabel').textContent(),'TO 21');
  await page.locator('#pause').tap();await page.locator('#quit').tap();await page.locator('#arena-career [data-pref=target]').selectOption('7');await page.locator('#arena-career [data-pref=footwork]').selectOption('manual');await page.reload();await ready();assert.equal(await page.locator('[data-pref=target]').inputValue(),'7');assert.equal(await page.locator('[data-pref=footwork]').inputValue(),'manual');
  await page.locator('#arena-career [data-action=start]').tap();await page.waitForFunction(()=>Arena.getStats().phase==='ready');assert.equal(await page.locator('#assist').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('#targetLabel').textContent(),'TO 7');assert.deepEqual(errors,[]);await ctx.close();console.log('V60 actual Quick Play defaults and explicit override PASS',old?'migrated V59':'fresh');
 }
 }finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
