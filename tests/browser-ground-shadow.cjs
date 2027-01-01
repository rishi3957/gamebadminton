/* Actual 3D athlete-linked projected shadow across High/Auto/Low. Fixed
 * scheduling keeps the test independent of software-render frame cadence. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{
  let data=fs.readFileSync(f);
  if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.shadowStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);paintAthleteShadows(performance.now(),true);if(renderer)renderer.render(scene,camera);return Arena.getGroundShadowProfile()};';
  res.setHeader('content-type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(data);
 }catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu')}
 const browser=await chromium.launch(launch);
 try{
  const p=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text())});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&window.ArenaCareer,null,{timeout:90000});
  await p.evaluate(()=>{Arena.setGraphicsQuality('high');Arena.startMatch({mode:'practice',drill:'net',footwork:'manual',difficulty:0,camera:'high',seed:5,broadcastIntro:'off'});ArenaCareer.hide()});
  const shot=async(name)=>{if(process.env.ARENA_ARTIFACTS){fs.mkdirSync(process.env.ARENA_ARTIFACTS,{recursive:true});await p.screenshot({path:path.join(process.env.ARENA_ARTIFACTS,name+'.png')});}};
  const ready=await p.evaluate(()=>shadowStep(1));assert.equal(ready.filter(s=>s.visible).length,2);assert.ok(ready[0].stats.airborne<.05);await shot('ready');
  await p.keyboard.press('Space');const jump=await p.evaluate(()=>{let best=null;for(let i=0;i<40;i++){const row=shadowStep(1)[0].stats;if(!best||row.airborne>best.airborne)best=row;if(best.airborne>.18)break;}return best});assert.ok(jump.airborne>.10,'jump moves projected shadow away from grounded shoe contact');await shot('jump');
  await p.evaluate(()=>Arena.startMatch({mode:'doubles',target:7,footwork:'manual',camera:'action',seed:4,broadcastIntro:'off'}));const doubles=await p.evaluate(()=>shadowStep(1));assert.equal(doubles.filter(s=>s.visible).length,4);await shot('doubles');
  const auto=await p.evaluate(()=>{Arena.startMatch({mode:'doubles',target:7,footwork:'manual',camera:'action',seed:4,graphics:'auto',broadcastIntro:'off'});return {light:Arena.getLightingProfile(),shadows:shadowStep(1),updated:Arena.getLightingProfile()}});assert.ok(auto.updated.occlusion&&auto.updated.occlusionFootprints>=12&&auto.updated.projected&&!auto.updated.physical&&auto.updated.roughnessTexture&&auto.updated.reflection);assert.equal(auto.shadows.filter(s=>s.visible&&s.stats.interval===125).length,4);await shot('doubles-auto');
  const low=await p.evaluate(()=>{Arena.startMatch({mode:'doubles',target:7,footwork:'manual',camera:'action',seed:4,graphics:'low',broadcastIntro:'off'});return {shadows:shadowStep(1),light:Arena.getLightingProfile()}});assert.ok(low.shadows.every(s=>!s.visible)&&low.light.occlusion&&!low.light.physical&&!low.light.projected&&!low.light.reflection);assert.deepEqual(errors,[]);
  console.log('ACTUAL PROJECTED SHADOW',JSON.stringify({ready:ready[0].stats,jump,doublesVisible:4,auto:auto.updated,low:low.light}));await p.close();
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
