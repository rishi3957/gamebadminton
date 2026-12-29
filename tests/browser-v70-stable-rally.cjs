/* Native WebGL camera/clock regression. Read-only diagnostic injection is
   served by the local QA server; the production API is not modified. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{try{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();let data=fs.readFileSync(f);
 if(route==='/game.js')data=data.toString().replace('const ArenaAPI={version:1,','const ArenaAPI={version:1,rallyCameraQA:(shot,y)=>{if(phase!==\'flight\'||flight.from!==0)return null;const old=flight.shot,oldY=shuttle.position.y;flight.shot=shot;shuttle.position.y=y;updateCamera(0,true);const out={fov:camera.fov,position:camera.position.toArray(),look:cameraLook.toArray(),quaternion:camera.quaternion.toArray()};flight.shot=old;shuttle.position.y=oldY;return out;},heavySmashQA:()=>{if(phase!==\'ready\')return false;shuttle.position.set(human.x+.25,2.40,5.75);launch(0,\'smash\',false,human,1,1);return true;},');
 res.setHeader('content-type',({'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch(e){res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{const p=await browser.newPage({viewport:{width:844,height:520},deviceScaleFactor:1});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(/THREE\.WebGLProgram|GL_INVALID/i.test(e.text()))errors.push(e.text());});
 await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=low&profile=1');
 await p.waitForFunction(()=>globalThis.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
 assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),true);
 await p.evaluate(()=>{window.shots=[];Arena.on('shot',e=>shots.push(e));Arena.startMatch({mode:'singles',games:1,target:21,difficulty:1,footwork:'manual',seed:42,camera:'action',graphics:'low'});});
 await p.keyboard.press('Space');await p.waitForFunction(()=>Arena.getSnapshot().phase==='flight'&&Arena.getSnapshot().flightFrom===0,null,{timeout:30000});
 const cams=await p.evaluate(()=>[Arena.rallyCameraQA('clear',1.5),Arena.rallyCameraQA('clear',5.8),Arena.rallyCameraQA('smash',2.2)]);
 for(const cam of cams.slice(1)){assert.ok(cam);for(const k of ['fov','position','look','quaternion']){const a=Array.isArray(cam[k])?cam[k]:[cam[k]],b=Array.isArray(cams[0][k])?cams[0][k]:[cams[0][k]];for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<1e-9,'no shot-dependent camera '+k);}}
 await p.evaluate(()=>{shots.length=0;Arena.startMatch({mode:'singles',games:1,target:21,difficulty:1,footwork:'manual',seed:42,camera:'action',graphics:'low'});});
 const heavy=await p.evaluate(()=>{const ok=Arena.heavySmashQA();return {ok,shot:shots.at(-1),tick:Arena.getSnapshot().tick,cinematic:Arena.getCinematicState()};});
 assert.ok(heavy.ok&&heavy.shot.speed>=220&&/smash/i.test(heavy.shot.stroke));assert.equal(heavy.cinematic.impactFrames,0);assert.equal(heavy.cinematic.slowRemaining,0);
 await p.waitForFunction(t=>Arena.getSnapshot().tick>=t+2,heavy.tick,{timeout:30000});
 assert.equal(await p.evaluate(()=>Arena.getCinematicState().impactFrames),0);assert.deepEqual(errors,[]);
 console.log('V70 NATIVE STABLE CAMERA PASS',JSON.stringify({cams,heavy,finalTick:await p.evaluate(()=>Arena.getSnapshot().tick),errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
