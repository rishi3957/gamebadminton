/* Native real Locker rigs: real game entry and fixed-step action input,
   isolated contact-pose samples through production beginStroke. All metrics
   and closeups are test-only; no altered geometry, simulation or input. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),out=process.env.ARENA_ARTIFACTS||'/tmp/v167-mobile-athletes';fs.mkdirSync(out,{recursive:true});
const fixture=`
window.motionStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);};
const motionQ=()=>new THREE.Quaternion();
window.motionInspect=(slot=0,close=false)=>{
 const p=players[slot],a=p.pro,b=a.bones,root=p.root,forward=v(-Math.sin(root.rotation.y),0,-Math.cos(root.rotation.y)),right=v(Math.cos(root.rotation.y),0,-Math.sin(root.rotation.y)),W=n=>b[n].getWorldPosition(v());
 const legs=walkoutModule.walkoutLegMetrics(a,{position:[p.x,p.z],yaw:root.rotation.y,gaitYaw:root.rotation.y,gaitDistance:0,move:0,jog:0,walk:0,t:0});
 const bind=Object.entries(a.rest).every(([n,t])=>!t.position||b[n].position.distanceTo(t.position)<1e-6&&b[n].scale.distanceTo(t.scale)<1e-6);
 const lengths=Object.entries(a.lengths).filter(([n,l])=>l>1e-5&&b[n]?.parent?.isBone).map(([n,l])=>Math.abs(W(n).distanceTo(b[n].parent.getWorldPosition(v()))-l));
 const feet=p.footTargets?.map((f,i)=>f&&!f.swing?Math.hypot(legs[i].foot[0]-f.position.x,legs[i].foot[2]-f.position.z):null)??[];
 let skinTriangles=0;a.rig?.traverse(o=>{if(o.isSkinnedMesh)skinTriangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});const pose={skinTriangles,phase,model:retargetedModelId(a)||'mixamo',bind,lengthError:Math.max(0,...lengths),hinge:legs.map(l=>l.hinge),knee:legs.map(l=>l.knee),sole:legs.map(l=>l.sole),planted:feet,footTargets:p.footTargets?.map(f=>f?.swing),motion:p.motion,velocity:[p.vx,p.vz],wrist:b.RightHand.getWorldQuaternion(motionQ()).toArray(),wristForward:W('RightHand').sub(W('RightUpperArm')).dot(forward),racketLocal:a.racket.position.toArray(),impact:a.impact,head:W('Head').toArray(),hip:W('Hips').toArray()};
 let image=null;if(close){const st=new THREE.Scene();st.background=new THREE.Color(0x213342);st.add(new THREE.HemisphereLight(0xf1f5fc,0x42515a,2));const key=new THREE.DirectionalLight(0xffffff,3);st.add(key);const floor=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.MeshStandardMaterial({color:0x276a59}));floor.rotation.x=-Math.PI/2;floor.position.set(root.position.x,0,root.position.z);st.add(floor);
 const old=root.parent,visible=p.nameTag?.visible,sz=renderer.getSize(new THREE.Vector2()),pr=renderer.getPixelRatio(),vp=renderer.getViewport(new THREE.Vector4());
 try{st.add(root);if(p.nameTag)p.nameTag.visible=false;renderer.setPixelRatio(1);renderer.setSize(540,620,false);renderer.setViewport(0,0,540,620);const cam=new THREE.PerspectiveCamera(35,540/620,.01,50),center=root.position.clone().add(v(0,.86,0));cam.position.copy(center).addScaledVector(forward.clone().addScaledVector(right,.78).normalize(),3.55).add(v(0,.24,0));cam.lookAt(center);key.position.copy(cam.position);renderer.render(st,cam);image=canvas.toDataURL('image/png');}
 finally{old.add(root);if(p.nameTag)p.nameTag.visible=visible;renderer.setPixelRatio(pr);renderer.setSize(sz.x,sz.y,false);renderer.setViewport(vp);floor.geometry.dispose();floor.material.dispose();}}
 return {pose,image};};
window.motionStart=()=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill:'tutorial',guided:false,footwork:'manual',seed:42,graphics:'low',broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();motionStep(20);};
window.motionIncoming=()=>{motionStart();for(let i=0;i<120&&phase!=='flight';i++)motionStep(1);};
window.motionContact=type=>{motionStart();const p=human,point=p.root.localToWorld(type==='smash'?v(.48,2.36,-.45):v(.42,.86,-.57));beginStroke(p,type,point,v(0,0,-1),v(0,0,-1));return motionInspect(0,true);};
`;
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
(async()=>{const srv=http.createServer((req,res)=>{let route=new URL(req.url,'http://x').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let b=fs.readFileSync(f);if(route==='/game.js')b=b.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\n'+fixture;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(b)}catch{res.writeHead(404).end()}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:3,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+srv.address().port+'/?quality=low&contactqa=1&modelDetail=compact');await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready'&&!document.body.classList.contains('arena-booting'),null,{timeout:90000});
 const report={};const sample=async (name,close=false)=>{const {pose,image}=await page.evaluate(close=>motionInspect(0,close),close);if(image)fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image.split(',')[1],'base64'));return pose;};
 for(const model of (process.env.ARENA_MODELS||'blender-male,blender-female,uploaded-female,mixamo').split(',')){
  await page.evaluate(()=>Arena.openMenu());await page.locator('#arena-career [data-view=locker]').click();await page.locator('[data-athlete-model="'+model+'"]').click();await page.waitForFunction(id=>Arena.getAthleteModel()===id&&Arena.getGraphics().modelStatus==='ready',model,{timeout:90000});
  await page.evaluate(()=>motionStart());const ready=await sample(model+'-ready',true);
  await page.evaluate(()=>motionIncoming());await page.keyboard.down('d');const run=[];for(let i=0;i<5;i++){await page.evaluate(()=>motionStep(4));run.push(await sample(model+'-run-'+i,i===3));}await page.keyboard.up('d');
  const actions={};for(const [name,key,steps] of [['split','x',5],['lunge','c',13],['dive','z',19],['jump','Space',18]]){await page.evaluate(()=>motionIncoming());await page.keyboard.press(key);await page.evaluate(n=>motionStep(n),steps);actions[name]=await sample(model+'-'+name,true);if(name==='jump'){await page.evaluate(()=>motionStep(23));actions.landing=await sample(model+'-landing',true);}}
  const stroke={};for(const name of ['smash','net']){const {pose,image}=await page.evaluate(n=>motionContact(n),name);stroke[name]=pose;if(image)fs.writeFileSync(path.join(out,model+'-'+name+'.png'),Buffer.from(image.split(',')[1],'base64'));}
  report[model]={ready,run,actions,stroke};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const limit={'blender-male':14000,'blender-female':16500,'uploaded-female':22000,mixamo:33000}[model];if(limit)assert.ok(ready.skinTriangles>1000&&ready.skinTriangles<=limit,'compact skin triangle count '+ready.skinTriangles);const rows=[ready,...run,...Object.values(actions),...Object.values(stroke)];console.log(model,JSON.stringify({ready:{hinge:ready.hinge,sole:ready.sole,knee:ready.knee},runMinHinge:Math.min(...run.flatMap(r=>r.hinge)),runMinSole:Math.min(...run.flatMap(r=>r.sole)),minHinge:Math.min(...rows.flatMap(r=>r.hinge)),minSole:Math.min(...rows.flatMap(r=>r.sole)),maxLengthError:Math.max(...rows.map(r=>r.lengthError)),maxPlantedXZ:Math.max(...rows.flatMap(r=>r.planted??[]).filter(n=>n!=null),0),contact:Object.fromEntries(Object.entries(stroke).map(([k,r])=>[k,r.impact?.error]))}));
  assert.ok(rows.every(r=>r.bind&&r.lengthError<.0005),'source bind lengths');
  for(const r of Object.values(stroke))assert.ok(r.impact&&r.impact.error<.006,'racket matches sampled contact');
  if(model!=='mixamo'){
    assert.ok(Math.min(...rows.flatMap(r=>r.hinge))>.995,'anatomical source knee hinge');
    assert.ok(Math.min(...rows.flatMap(r=>r.sole))>-.005,'source shoe floor alignment');
    assert.ok(Math.max(...rows.flatMap(r=>r.planted??[]).filter(n=>n!=null),0)<.055,'source planted ankle horizontal residual');
  }

 }
 assert.deepEqual(errors,[]);console.log('V167 Android compact animation audit PASS',Object.keys(report));
 }finally{await browser.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
