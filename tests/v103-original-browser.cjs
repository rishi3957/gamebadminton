/* Real WebGL game + native animation and original procedural props.
 * Fixed clock only: actual game uses the exact V98 authority and input path. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const requests=[],errors=[],server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v103Step=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);};window.v103Props=()=>({names:originalCourtside?.footprints.map(f=>f.name),visible:originalCourtside?.root.visible,old:scene.getObjectByName("ArenaReferenceStadium")!==undefined});window.v103Render=()=>{updateCamera(0,true);originalCourtside?.update(clock,shuttle.position);renderer.render(scene,camera);};';res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:1000,height:690},deviceScaleFactor:1});p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=high&contactqa=1');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&window.v103Step,null,{timeout:90000});
 assert.match(await p.locator('.badge').textContent(),/V103/);
 await p.locator('[data-view=locker]').click();
 assert.deepEqual(await p.locator('[data-athlete-model]').evaluateAll(e=>e.map(x=>x.dataset.athleteModel)),['male','female','court-male','court-female','procedural']);
 assert.equal(await p.evaluate(()=>Arena.setAthleteModel('playernew')),false);
 await p.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off',footwork:'manual',graphics:'high'});ArenaCareer.hide();v103Render();});
 const props=await p.evaluate(()=>v103Props());assert.equal(props.names.length,7);assert.equal(props.visible,true);assert.equal(props.old,false);
 await p.screenshot({path:'/tmp/v103-original-native.png'});
 await p.evaluate(()=>v103Step(419));assert.equal(await p.evaluate(()=>Arena.getSnapshot().serviceCountdown),null);
 await p.evaluate(()=>v103Step(1));assert.equal(await p.evaluate(()=>Arena.getSnapshot().serviceCountdown),5);
 assert.match(await p.locator('#serviceClock').textContent(),/5s/);
 await p.keyboard.press('Space');await p.evaluate(()=>{v103Step(18);v103Render();});
 assert.equal(await p.evaluate(()=>Arena.getSnapshot().phase),'flight');
 const impact=await p.evaluate(()=>Arena.getContactQA()[0].impacts);
 assert.ok(impact.length&&impact.every(x=>x.error<.02));
 assert.equal(requests.filter(s=>/badmintongo\.live|reference-engine|reference-match|playernew|stadium-reference/i.test(s)).length,0);
 assert.deepEqual(errors,[]);console.log('V103 NATIVE ORIGINAL ARENA PASS',JSON.stringify({props,impact,requests:requests.length}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
