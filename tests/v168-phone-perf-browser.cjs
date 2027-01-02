/* Native Android WebGL smoke and deterministic synthetic 120 Hz RAF cadence.
 * Software renderer is not a physical phone FPS benchmark. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=`
window.phonePerfQA=()=>{
 Arena.openMenu();Arena.startMatch({mode:'singles',target:7,difficulty:1,graphics:'auto',footwork:'assist',broadcastIntro:'off'});ArenaCareer.hide();
 const prior=renderFrame,priorCamera=updateCamera,start=performance.now(),baseTick=simulationTick;let rendered=0,cameraUpdates=0;
 // Production tick and scheduler; replace only actual GPU submission so a
 // deterministic 120Hz source is independent of the software rasterizer.
 renderFrame=()=>{rendered++;runtimeStatus.presentedFrames++;};
 updateCamera=(...args)=>{cameraUpdates++;return priorCamera(...args);};
 try{last=start;framePacer.reset();for(let i=1;i<=120;i++)tick(start+i*1000/120);}finally{renderFrame=prior;updateCamera=priorCamera;}
 renderFrame(performance.now(),1/60);const auto=Arena.getLightingProfile();paintPhonePerf(performance.now(),rendered,1000);
 const panel={text:phonePerfPanel.textContent,hidden:phonePerfPanel.hidden},driver=human.pro.driver;
 const dr={hidden:!driver.group.visible,removed:driver.hiddenMeshCount,sole:driver.soleProbe.rigid.Left.every(o=>o.parent!==null)&&driver.soleProbe.rigid.Right.every(o=>o.parent!==null)};
 const result={rendered,cameraUpdates,ticks:simulationTick-baseTick,panel,auto,driver:dr,graphics:Arena.getGraphics()};
 Arena.openMenu();Arena.startMatch({mode:'singles',target:7,difficulty:1,graphics:'high',broadcastIntro:'off'});ArenaCareer.hide();renderFrame(performance.now(),1/60);result.high=Arena.getLightingProfile();
 return result;
};
`;
(async()=>{const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://x').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));try{let b=fs.readFileSync(f);if(route==='/game.js')b=b.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(b);}catch(e){res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:3,userAgent:'Mozilla/5.0 (Linux; Android 14; 23090RA98I) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=auto&perf=1&modelDetail=compact');await p.waitForFunction(()=>window.phonePerfQA&&window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});const r=await p.evaluate(()=>phonePerfQA());console.log(JSON.stringify(r));assert.equal(r.rendered,60);assert.equal(r.cameraUpdates,60);assert.equal(r.ticks,60);assert.ok(!r.panel.hidden&&r.panel.text.includes('60 / 60 FPS')&&r.panel.text.includes('submit'));assert.ok(r.auto.normal&&r.auto.projected&&!r.auto.reflection&&!r.auto.roughnessTexture);assert.ok(r.high.normal&&r.high.physical&&r.high.reflection&&r.high.roughnessTexture&&r.high.apronNormal);assert.ok(r.driver.hidden&&r.driver.removed>10&&r.driver.sole);assert.deepEqual(errors,[]);console.log('V168 Android native phone diagnostic, 120Hz cadence, 60 fixed steps and preset shader contracts PASS');}finally{await b.close();srv.close()}})().catch(e=>{console.error(e);process.exitCode=1});
