/* Actual V53/V54 female same-pose native WebGL model comparison. Runs a single
 * variant per browser; baseline pose.json is reused by candidate. Diagnostic
 * camera only; match-camera screenshot is actual normal practice mode. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const candidate=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),baseline=path.resolve(process.env.ARENA_BASELINE||candidate),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-v54-female-compare';
const diag=`drawMaterialQA:(target,frame,part='face',angle=0)=>{const p=human,a=p?.pro;if(!renderer||!a||!frame)return false;const live=getReplayVisual(),ctx=target.getContext('2d'),op=renderer.getViewport(new THREE.Vector4()),size=renderer.getSize(new THREE.Vector2()),dim=Math.min(size.x,size.y),vx=(size.x-dim)/2,vy=(size.y-dim)/2,ratio=renderer.getPixelRatio();try{
 applyReplayVisual(frame);p.root.updateMatrixWorld(true);
 const head=a.bones.Head.getWorldPosition(v()),hq=a.bones.Head.getWorldQuaternion(new THREE.Quaternion()),f=v(0,0,1).applyQuaternion(hq),r=v(1,0,0).applyQuaternion(hq),up=v(0,1,0),ang=angle*Math.PI/180;
 let center,from,fov;
 if(part==='face'){center=head.clone().add(v(0,.080,0));from=f.clone().multiplyScalar(Math.cos(ang)).addScaledVector(r,Math.sin(ang)).multiplyScalar(.54).add(v(0,.025,0));fov=36;}
 else if(part==='body'){center=p.root.localToWorld(v(0,.90,0));from=p.root.localToWorld(v(Math.sin(ang)*2.6,1.08,-Math.cos(ang)*2.6)).sub(center);fov=43;}
 else{center=p.root.localToWorld(v(0,.96,0));from=p.root.localToWorld(v(Math.sin(ang)*1.20,1.16,-Math.cos(ang)*1.20)).sub(center);fov=44;}
 const cam=new THREE.PerspectiveCamera(fov,1,.02,55);cam.position.copy(center).add(from);cam.up.copy(up);cam.lookAt(center);renderer.setViewport(vx,vy,dim,dim);renderer.render(scene,cam);ctx.drawImage(canvas,vx*ratio,(size.y-vy-dim)*ratio,dim*ratio,dim*ratio,0,0,target.width,target.height);return true;
 }finally{renderer.setViewport(op);applyReplayVisual(live);renderer.render(scene,camera);}},`;
(async()=>{fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const parts=new URL(req.url,'http://localhost').pathname.split('/').filter(Boolean),variant=parts.shift(),rel=parts.join('/')||'index.html';if(!['baseline','candidate'].includes(variant))return res.writeHead(404).end();const root=variant==='baseline'?baseline:candidate;const f=path.resolve(root,rel);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(rel==='game.js'){assert.ok(data.toString().includes('const ArenaAPI={version:1,'));data=data.toString().replace('const ArenaAPI={version:1,','const ArenaAPI={version:1,'+diag);}res.setHeader('content-type',({'.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}
 const browser=await chromium.launch(launch),frames={};try{for(const variant of [process.env.ARENA_VARIANT||'candidate']){
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text());});await p.goto('http://127.0.0.1:'+srv.address().port+'/'+variant+'/');await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:60000});await p.evaluate(()=>Arena.setGraphicsQuality('high'));
  for(const model of ['female']){
   if(model==='female'){assert.ok(await p.evaluate(()=>Arena.setAthleteModel('female')));await p.waitForFunction(()=>Arena.getAthleteModel()==='female'&&Arena.getGraphics().modelStatus==='ready');}
   assert.equal(await p.evaluate(()=>Arena.getAthleteModel()),model);
   if(variant==='baseline'){frames[model]=await p.evaluate(()=>Arena.getReplayVisual());fs.writeFileSync(path.join(out,'pose.json'),JSON.stringify(frames[model]));}else frames[model]=JSON.parse(fs.readFileSync(path.join(out,'pose.json')));
   const images=await p.evaluate(frame=>{const c=document.createElement('canvas');c.width=c.height=720;const result={};for(const [name,part,angle] of [['face','face',0],['profile','face',55],['body','body',0],['back','body',180]]){if(!Arena.drawMaterialQA(c,frame,part,angle))throw Error('material capture unavailable');result[name]=c.toDataURL();}return result;},frames[model]);
   for(const [name,u] of Object.entries(images))fs.writeFileSync(path.join(out,variant+'-'+model+'-'+name+'.png'),Buffer.from(u.split(',')[1],'base64'));
   await p.evaluate(()=>Arena.startMatch({mode:'practice',drill:'tutorial',footwork:'manual',guided:false,graphics:'high',camera:'action',difficulty:1,seed:7}));await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready'||Arena.getSnapshot().phase==='flight',null,{timeout:30000});await p.screenshot({path:path.join(out,variant+'-'+model+'-game.png')});await p.evaluate(()=>Arena.openMenu());
   console.log('MATERIAL CAPTURE',variant,model,JSON.stringify(await p.evaluate(()=>Arena.getGraphics())));
  }
  assert.deepEqual(errors,[]);await context.close();
 }}finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
