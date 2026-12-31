/* Real Chromium, actual locker/model code, and network request counters.
 * The fixture changes one valid GLB's JSON metadata in memory; no repo model
 * is modified. HTTP no-store simulates a host without browser cache headers. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),manifestPath='/assets/model-manifest.json',original=JSON.parse(fs.readFileSync(path.join(root,manifestPath))),target='court-umpire.glb';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
let mutate=false,hits=[],manifestRequests=0;
const unchanged=fs.readFileSync(path.join(root,'assets',target));
function modifiedGLB(source){
 const oldLen=source.readUInt32LE(12),json=JSON.parse(source.subarray(20,20+oldLen).toString());
 json.extras={...(json.extras??{}),cacheValidationRevision:'fixture-v2'};
 const text=Buffer.from(JSON.stringify(json)),padding=Buffer.alloc((4-text.length%4)%4,32),chunk=Buffer.concat([text,padding]),header=Buffer.from(source.subarray(0,20)),rest=source.subarray(20+oldLen);
 header.writeUInt32LE(chunk.length,12);header.writeUInt32LE(20+chunk.length+rest.length,8);return Buffer.concat([header,chunk,rest]);
}
const changed=modifiedGLB(unchanged),changedSHA=createHash('sha256').update(changed).digest('hex');
const srv=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),route=u.pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 try{
  let data=fs.readFileSync(f);
  if(route===manifestPath){manifestRequests++;const m=structuredClone(original);if(mutate)m.files[target]={sha256:changedSHA,bytes:changed.length};data=JSON.stringify(m);}
  if(route.endsWith('.glb')){hits.push({path:route.slice('/assets/'.length),hash:u.searchParams.get('model-sha')});if(mutate&&route==='/assets/'+target)data=changed;}
  // Stop the expensive headless render loop, not the real model loader.
  // Locker previews still render the real Three.js scene on demand.
  if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0');
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const context=await browser.newContext({viewport:{width:760,height:510}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const origin='http://127.0.0.1:'+srv.address().port,url=origin+'/?quality=low&profile=1';
  async function ready(p){await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&Arena.getUmpireProfile()?.model==='native',null,{timeout:90000});}
  async function allModels(p){
   return p.evaluate(async()=>{
    const rendered=[];
    for(const model of ['male','female','court-male','court-female','procedural','mixamo','uploaded-female','uploaded-male']){
     if(!await Arena.setAthleteModel(model)||Arena.getAthleteModel()!==model)throw Error('Model failed: '+model);
     const canvas=document.createElement('canvas');canvas.width=160;canvas.height=210;
     if(!Arena.drawAvatarPreview(canvas))throw Error('Locker failed: '+model);
     const pixels=canvas.getContext('2d').getImageData(0,0,160,210).data;
     const colors=new Set();for(let i=0;i<pixels.length;i+=64)colors.add(pixels.slice(i,i+3).join(','));
     if(colors.size<30)throw Error('Preview blank: '+model);
     rendered.push({model,colors:colors.size});
    }
    await Arena.setAthleteModel('male');
    // Legacy GLB is not requested by the current locker but its public cache
    // entry is equally supported. Simultaneous loaders must share one fetch.
    const [{loadCachedModel},{GLTFLoader}]=await Promise.all([import('/assets/model-cache.mjs?v=103'),import('/assets/vendor/GLTFLoader.js')]);
    const loaded=await Promise.all([loadCachedModel(new GLTFLoader(),'/assets/pro-athlete.glb'),loadCachedModel(new GLTFLoader(),'/assets/pro-athlete.glb')]);
    if(!loaded.every(m=>m.scene.children.length)||loaded[0].scene===loaded[1].scene)throw Error('Legacy parse/dedupe failed');
    return rendered;
   });
  }
  await page.goto(url);await ready(page);
  let rendered=await allModels(page);
  const first=hits.slice(),all=Object.keys(original.files).sort();
  assert.deepEqual(first.map(x=>x.path).sort(),all,'each public GLB downloaded only once on first use');
  assert.ok(first.every(x=>x.hash===original.files[x.path].sha256));
  assert.equal(manifestRequests,1,'one small manifest per document');
  const keys=await page.evaluate(async()=>{const disk=await caches.open('onlybadminton-public-models-v1');return (await disk.keys()).map(r=>r.url);});
  assert.equal(keys.length,all.length);assert.ok(keys.every(x=>x.includes('/assets/')&&x.includes('model-sha=')));
  await page.evaluate(async()=>{
   const disk=await caches.open('onlybadminton-public-models-v1');
   for(const path of ['playernew.glb','playernew-source.glb','stadium-reference/kit_bag.glb','baked-player-male.glb']){
    await disk.put('/assets/'+path+'?model-sha='+'0'.repeat(64),new Response('retired'));
   }
   localStorage.setItem('arena.athleteModel','playernew-exact');
  });
  hits=[];await page.reload();await ready(page);
  await page.waitForFunction(async()=>!(await (await caches.open('onlybadminton-public-models-v1')).keys()).some(k=>/playernew|stadium-reference|baked-player-male/.test(k.url)));
  assert.equal(await page.evaluate(()=>Arena.getAthleteModel()),'male');
  assert.equal(await page.evaluate(()=>localStorage.getItem('arena.athleteModel')),null);
  await allModels(page);
  assert.deepEqual(hits,[],'real reload downloads zero unchanged models');assert.equal(manifestRequests,2);
  mutate=true;hits=[];await page.reload();await ready(page);await allModels(page);
  assert.deepEqual(hits,[{path:target,hash:changedSHA}],'changing one model downloads only that model');
  const renewed=await page.evaluate(async()=>{const disk=await caches.open('onlybadminton-public-models-v1');return (await disk.keys()).map(r=>r.url);});
  assert.equal(renewed.length,all.length);assert.ok(renewed.some(x=>x.includes(changedSHA)));assert.ok(!renewed.some(x=>x.includes(original.files[target].sha256)),'obsolete version removed after a successful cache write');
  hits=[];await page.reload();await ready(page);assert.deepEqual(hits,[],'updated cache also survives refresh');assert.equal(manifestRequests,4);
  assert.deepEqual(errors,[]);
  // Browser/profile policies and private mode can block CacheStorage.
  const blocked=await browser.newContext({viewport:{width:760,height:510}});
  await blocked.addInitScript(()=>Object.defineProperty(globalThis,'caches',{get(){throw Error('Storage disabled for fixture');}}));
  const fallback=await blocked.newPage();hits=[];await fallback.goto(url);await ready(fallback);
  assert.ok(hits.some(x=>x.path==='court-athlete.glb'&&x.hash===original.files['court-athlete.glb'].sha256));
  assert.ok(hits.some(x=>x.path===target&&x.hash===changedSHA));
  assert.equal(await fallback.evaluate(()=>Arena.drawAvatarPreview(Object.assign(document.createElement('canvas'),{width:180,height:210}))),true);
  console.log('V95 MODEL CACHE PASS',JSON.stringify({initialNetworkModels:first.length,reloadNetworkModels:0,updatedNetworkModels:1,cacheEntries:renewed.length,storageBlockedNetworkModels:hits.length,rendered}));
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
