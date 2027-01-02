/* Actual production Android-shaped WebGL with no diagnostic URL parameter.
 * Render resources/geometry are real; simulated RAF cadence isolates scheduler
 * correctness from the software GPU. Not a physical handset FPS benchmark. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=`
window.fullAndroidQA=()=>{
 const initial=Arena.getGraphics();
 Arena.openMenu();Arena.startMatch({mode:'singles',target:7,difficulty:1,footwork:'assist',broadcastIntro:'off'});ArenaCareer.hide();
 const triangle=o=>(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
 const source=human.pro.playerNewState.meshes.reduce((n,o)=>n+triangle(o),0);
 let racket=0;human.pro.racket.traverse(o=>{if(o.isMesh)racket+=triangle(o);});
 const baseTick=simulationTick,start=performance.now(),priorRender=renderFrame,priorCamera=updateCamera;let presented=0;
 try{renderFrame=()=>{presented++;runtimeStatus.presentedFrames++;};last=start;framePacer.reset();for(let i=1;i<=120;i++)tick(start+i*1000/120);}
 finally{renderFrame=priorRender;updateCamera=priorCamera;}
 renderFrame(performance.now(),1/60);paintPhonePerf(performance.now(),presented,1000);
 const g=Arena.getGraphics(),light=Arena.getLightingProfile(),meter={text:phonePerfPanel?.textContent,hidden:phonePerfPanel?.hidden,bounds:phonePerfPanel?.getBoundingClientRect().toJSON()};
 const officials=originalCourtside.officialQA(),coaches=walkoutDressing.teams.map(t=>({compact:!!t.compactActive,visible:t.coach.root.visible}));
 const old=JSON.parse(localStorage.getItem('onlybadminton.preferences.v1'));
 Arena.setGraphicsQuality('low');const lock=Arena.getGraphics();
 return{initial,g,light,meter,officials,coaches,source,racket,presented,steps:simulationTick-baseTick,saved:old,lock,triangles:renderer.info.render.triangles,shadows:players.filter(p=>p.root.visible).map(p=>p.groundShadow.canvas.width),backend:renderer.getContext().getContextAttributes()};
};
`;
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://x').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{const p=await b.newPage({viewport:{width:393,height:780},hasTouch:true,isMobile:true,deviceScaleFactor:3,userAgent:'Mozilla/5.0 (Linux; Android 14; 23090RA98I) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{if(!localStorage.getItem('onlybadminton.preferences.v1')){localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify({matchDefaultsVersion:60,graphics:'low',target:15,camera:'tv',reachAssist:'manual'}));localStorage.setItem('arena.graphics','low');}});
  await p.goto('http://127.0.0.1:'+srv.address().port+'/');await p.waitForFunction(()=>window.fullAndroidQA&&window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready'&&!document.body.classList.contains('arena-booting'),null,{timeout:120000});const r=await p.evaluate(()=>fullAndroidQA());
  console.log(JSON.stringify(r));assert.equal(r.initial.mode,'high');assert.equal(r.g.mode,'high');assert.equal(r.g.detail,'full');assert.ok(r.g.fullAndroidGraphics&&r.g.locked&&r.g.scale===2);assert.ok(r.backend.antialias&&r.light.physical&&r.light.reflection&&r.light.roughnessTexture&&r.light.apronNormal);assert.equal(r.source,37072);assert.equal(r.racket,17632);assert.ok(r.officials.every(o=>o.native&&o.triangles===7448));assert.ok(r.coaches.every(o=>!o.compact&&o.visible));assert.ok(r.shadows.every(x=>x===128));assert.equal(r.presented,60);assert.equal(r.steps,60);assert.ok(!r.meter.hidden&&r.meter.text.includes('60 / 60 FPS')&&r.meter.text.includes('draw')&&r.meter.bounds.height>0&&r.meter.bounds.bottom<=780);assert.ok(r.lock.mode==='high'&&r.lock.nextMode==='low'&&r.lock.scale===r.g.scale);assert.equal(r.saved.target,15);assert.equal(r.saved.camera,'tv');assert.equal(r.saved.reachAssist,'manual');assert.deepEqual(errors,[]);
  if(process.env.ARENA_SCREENSHOT)await p.screenshot({path:process.env.ARENA_SCREENSHOT});
  // A subsequent explicit choice must persist; migration is one-time.
  await p.evaluate(()=>{let old=JSON.parse(localStorage.getItem('onlybadminton.preferences.v1'));old.graphics='auto';localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify(old));localStorage.setItem('arena.graphics','auto');});
  await p.reload();await p.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready'&&!document.body.classList.contains('arena-booting'),null,{timeout:120000});assert.equal(await p.evaluate(()=>Arena.getGraphics().mode),'auto');console.log('V170 full Android graphics, earlier preference migration, visible default FPS, frame pacing and match lock PASS');
 }finally{await b.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
