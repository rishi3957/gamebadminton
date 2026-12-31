/* Real WebGL game + native animation and original procedural props.
 * Fixed clock only: actual game uses the exact V98 authority and input path. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const requests=[],errors=[],server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v103Step=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);};window.v103Props=()=>({names:originalCourtside?.footprints.map(f=>f.name),visible:originalCourtside?.root.visible,detail:autoLowDetail,scale:renderScale,pending:pendingRenderScale,premium:premiumDetail.map(p=>p.visible),old:scene.getObjectByName("ArenaReferenceStadium")!==undefined});window.v104Lite=()=>({props:originalCourtsideLayout.length});window.v104Adapt=(dt,n)=>{for(let i=0;i<n;i++)adaptGraphics(dt);};window.v103Render=()=>{updateCamera(0,true);originalCourtside?.update(clock,shuttle.position);renderer.render(scene,camera);};';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:1000,height:690},deviceScaleFactor:2});p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=auto&contactqa=1');await p.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready'&&window.v103Step,null,{timeout:90000});
 assert.match(await p.locator('.badge').textContent(),/V107/);
 await p.locator('[data-view=locker]').click();
 assert.deepEqual(await p.locator('[data-athlete-model]').evaluateAll(e=>e.map(x=>x.dataset.athleteModel)),['male','female','court-male','court-female','procedural','mixamo','playernew-fbx']);
 assert.equal(await p.evaluate(()=>Arena.setAthleteModel('playernew')),false);
 await p.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off',footwork:'manual',graphics:'auto'});ArenaCareer.hide();v103Render();});
 const props=await p.evaluate(()=>v103Props());assert.equal(props.names.length,16);assert.equal(props.visible,true);assert.equal(props.old,false);
 for(const mode of ['low','high','auto']){
  await p.evaluate(mode=>{Arena.setGraphicsQuality(mode,{persist:false});v103Render();},mode);
  assert.equal((await p.evaluate(()=>v103Props())).visible,true,mode+' props visible');
 }
 await p.screenshot({path:'/tmp/v105-original-auto.png'});
 await p.evaluate(()=>v103Step(419));assert.equal(await p.evaluate(()=>Arena.getSnapshot().serviceCountdown),null);
 await p.evaluate(()=>v103Step(1));assert.equal(await p.evaluate(()=>Arena.getSnapshot().serviceCountdown),5);
 assert.match(await p.locator('#serviceClock').textContent(),/5s/);
 await p.keyboard.press('Space');await p.evaluate(()=>{v103Step(18);v103Render();});
 assert.equal(await p.evaluate(()=>Arena.getSnapshot().phase),'flight');
 const before=await p.evaluate(()=>v103Props());await p.evaluate(()=>v104Adapt(.075,75));const after=await p.evaluate(()=>v103Props());
 assert.equal(after.scale,before.scale,'no midair render-buffer resize');assert.equal(after.detail,before.detail);assert.deepEqual(after.premium,before.premium);assert.equal(after.visible,true);assert.equal(after.pending,.9);
 await p.evaluate(()=>{for(let i=0;i<600&&Arena.getSnapshot().phase==='flight';i++)v103Step(1);v104Adapt(1/60,1);v103Render();});
 const rest=await p.evaluate(()=>v103Props());assert.equal(rest.scale,.9,'adaptive resolution applies after point');assert.equal(rest.visible,true);assert.deepEqual(rest.premium,before.premium);
 const impact=await p.evaluate(()=>Arena.getContactQA()[0].impacts);
 assert.ok(impact.length&&impact.every(x=>x.error<.02));
 assert.equal(requests.filter(s=>/badmintongo\.live|reference-engine|reference-match|playernew|stadium-reference/i.test(s)).length,0);
 assert.deepEqual(errors,[]);console.log('V105 NATIVE ORIGINAL ARENA PASS',JSON.stringify({props,afterPoint:rest,impactError:impact[0].error,requests:requests.length}));
 const mobile=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});mobile.on('pageerror',e=>errors.push(e.message));
 await mobile.goto('http://127.0.0.1:'+server.address().port+'/?quality=auto&contactqa=1');await mobile.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
 await mobile.evaluate(()=>{Arena.startMatch({mode:'doubles',target:7,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off',footwork:'auto',graphics:'auto'});ArenaCareer.hide();v103Render();});
 assert.equal((await mobile.evaluate(()=>v103Props())).visible,true);await mobile.screenshot({path:'/tmp/v105-mobile-auto.png'});await mobile.close();
 const lite=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});lite.on('pageerror',e=>errors.push(e.message));
 await lite.goto('http://127.0.0.1:'+server.address().port+'/?lite=1&profile=1');await lite.waitForFunction(()=>window.Arena&&window.ArenaCareer&&window.v104Lite);
 await lite.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();Arena.drawLiteDiagnostic?.();});
 assert.equal((await lite.evaluate(()=>v104Lite())).props,16);assert.equal(await lite.evaluate(()=>Arena.getGraphics().webgl),false);assert.deepEqual(errors,[]);console.log('V105 MOBILE AUTO AND LITE COURTSIDE PASS');

 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
