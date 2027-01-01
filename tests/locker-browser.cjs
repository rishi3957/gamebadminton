/* Browser UI/contract test; set ARENA_REAL=1 on integrated V42 renderer.
 * Default mode uses a clearly labeled mocked renderer contract, not a fake
 * claim that the athlete textures changed. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.LOCKER_SCREENSHOTS||'/tmp/arena-locker-browser';
fs.mkdirSync(out,{recursive:true});
const real=process.env.ARENA_REAL==='1';
const fixture=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="career.css"></head><body><script>
 const callbacks=new Map();let caps=['shirtColor','shoeColor','racketColor','skinColor','hairColor','shortsColor','previewOrbit'],calls=[],views=[];
 window.fixture={calls,views,setCaps(v){caps=v;for(const fn of callbacks.get('modelReady')||[])fn();}};
 window.Arena={startMatch(){},setGraphicsQuality(){},getGraphics:()=>({mode:'auto',webgl:true,modelStatus:'ready'}),getCosmeticCapabilities:()=>caps,setCosmetics(o){calls.push(JSON.parse(JSON.stringify(o)));},drawAvatarPreview(canvas,options){views.push(options);const c=canvas.getContext('2d');c.fillStyle='#143344';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#fff';c.font='18px sans-serif';c.fillText('UI CONTRACT FIXTURE',12,30);c.fillText('Mock renderer',20,55);return true;},on(k,f){if(!callbacks.has(k))callbacks.set(k,[]);callbacks.get(k).push(f);}};
 </script><script src="career.js"></script></body></html>`;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/locker-fixture'){res.writeHead(200,{'Content-Type':'text/html'}).end(fixture);return;}
 const file=path.resolve(root,'.'+url.pathname.replace(/\/$/,'/index.html'));
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(err,data)=>err?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+(real?'/':'/locker-fixture'));
  await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',{},{timeout:45000});
  const caps=await page.evaluate(()=>Arena.getCosmeticCapabilities());
  for(const key of ['skinColor','hairColor','shortsColor','previewOrbit','shoeColor','racketColor'])assert.ok(caps.includes(key),key+' capability missing');
  const nav=()=>page.locator('.ac-nav [data-view="locker"]').tap();
  const state=()=>page.evaluate(()=>ArenaCareer.getState());
  const choose=(key,color)=>page.locator('[data-appearance="'+key+'"][data-color="'+color+'"]').tap();
  await nav();await page.waitForSelector('.ac-locker-avatar.ac-avatar-ready');
  if(real)await page.locator('.ac-locker-avatar').screenshot({path:out+'/real-original-avatar.png'});
  await choose('skinColor','#855436');await choose('hairColor','#a34c32');await page.locator('[data-locker-section=gear]').tap();await page.locator('[data-gear-category=shorts]').tap();await choose('shortsColor','#20374c');await page.locator('[data-locker-section=athlete]').tap();
  assert.deepEqual((await state()).cosmetics,{shirtColor:'#befa68',shoeColor:'#e4e8ec',racketColor:'#2c3742',skinColor:'#855436',hairColor:'#a34c32',shortsColor:'#20374c',racketGripColor:null,racketStringColor:null,racketShaftColor:null,racketAccentColor:null});
  assert.equal((await state()).coins,0);assert.equal((await state()).owned.length,3);
  const yaw=page.locator('[data-preview="previewYaw"]'),zoom=page.locator('[data-preview="previewZoom"]');
  await yaw.fill('90');await zoom.fill('1.25');
  await page.waitForFunction(()=>document.querySelector('[data-preview-value="previewYaw"]').textContent==='90°'&&document.querySelector('[data-preview-value="previewZoom"]').textContent==='125%');
  if(!real)await page.waitForFunction(()=>fixture.views.some(v=>v?.yawDegrees===90&&v?.zoom===1.25));
  if(real){await page.waitForTimeout(300);await page.locator('.ac-locker-avatar').screenshot({path:out+'/real-customized-avatar.png'});}
  await page.reload();await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',{},{timeout:45000});await nav();
  assert.equal(await yaw.inputValue(),'90');assert.equal(await zoom.inputValue(),'1.25');
  assert.equal(await page.locator('[data-appearance="skinColor"][data-color="#855436"]').getAttribute('aria-pressed'),'true');
  assert.equal((await state()).cosmetics.hairColor,'#a34c32');
  if(!real)assert.equal(await page.evaluate(()=>fixture.calls.at(-1).skinColor),'#855436');
  await yaw.scrollIntoViewIfNeeded();await page.screenshot({path:out+'/'+(real?'real':'fixture')+'-preview.png'});
  await page.locator('[data-action="preview-reset"]').tap();assert.equal(await yaw.inputValue(),'0');assert.equal(await zoom.inputValue(),'1');
  await choose('skinColor','original');assert.equal((await state()).cosmetics.skinColor,null);
  await page.locator('[data-appearance="hairColor"][data-color="#a34c32"]').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+'/'+(real?'real':'fixture')+'-appearance.png'});
  if(!real){
   await page.evaluate(()=>fixture.setCaps(['shirtColor','racketColor']));
   assert.equal(await page.locator('[data-appearance="hairColor"]').count(),0);assert.equal(await yaw.count(),0);
   await page.locator('[data-locker-section=gear]').tap();await page.locator('[data-gear-category=shoes]').tap();assert.equal(await page.locator('[data-item="shoe-coral"]').isDisabled(),true);await page.locator('[data-locker-section=athlete]').tap();
   assert.equal((await state()).cosmetics.hairColor,'#a34c32','capability loss must not destroy saved selection');
   await page.evaluate(()=>fixture.setCaps(['shirtColor','racketColor','hairColor','previewOrbit']));
   assert.equal(await page.locator('[data-appearance="hairColor"][data-color="#a34c32"]').getAttribute('aria-pressed'),'true');
  }
  assert.deepEqual(errors,[]);
  console.log((real?'REAL RENDERER':'MOCKED CAPABILITY')+' BROWSER PASS: free palette selection, reset, reload, rotate/zoom bounds and capability UI.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
