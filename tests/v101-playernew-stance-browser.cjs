/* Native rig render comparison in an actual legal opponent-serve receiving
 * state. The fixture pins only the receiver's serve setup, not the pose. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v101-playernew-stance';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const diagnostic=`
window.stanceQA=()=>{
 const p=human,pro=p.pro,b=pro.bones,loc=o=>p.root.worldToLocal(o.getWorldPosition(v())).toArray(),points=Object.fromEntries(['Hips','Chest','Head','LeftUpperLeg','RightUpperLeg','LeftLowerLeg','RightLowerLeg','LeftFoot','RightFoot','RightUpperArm','RightLowerArm','RightHand','LeftHand'].map(k=>[k,loc(b[k])]));
 const angle=(a,c,d)=>v(...a).sub(v(...c)).angleTo(v(...d).sub(v(...c)))*180/Math.PI;
 let soles={};if(pro.soleProbe){const {mesh,indices}=pro.soleProbe;mesh.updateWorldMatrix(true,false);mesh.skeleton.update();for(const s of ['Left','Right']){soles[s]=Infinity;for(const i of indices[s]){const pos=v();mesh.getVertexPosition(i,pos);pos.applyMatrix4(mesh.matrixWorld);soles[s]=Math.min(soles[s],pos.y);}}}
 return {id:humanVariant,points,soles,root:[p.x,p.z],feet:p.footTargets?.map(f=>({swing:f.swing,position:[f.position.x,f.position.y,f.position.z]})),footErrors:['Left','Right'].map((s,i)=>b[s+'Foot'].getWorldPosition(v()).distanceTo(v(p.footTargets[i].position.x,p.footTargets[i].position.y,p.footTargets[i].position.z))),knees:[angle(points.LeftUpperLeg,points.LeftLowerLeg,points.LeftFoot),angle(points.RightUpperLeg,points.RightLowerLeg,points.RightFoot)],elbow:angle(points.RightUpperArm,points.RightLowerArm,points.RightHand),tip:p.root.worldToLocal(pro.racket.localToWorld(v(0,.63,0))).toArray(),grip:p.root.worldToLocal(pro.racket.getWorldPosition(v())).toArray(),lengths:['LeftLowerLeg','LeftFoot','RightLowerArm','RightHand'].map(s=>pro.rest[s].position.length()*pro.scale),phase,server,readyGain:pro.readyGain,readyHip:pro.readyHip};
};
window.stanceReceiver=()=>{server=1;ready();for(let i=0;i<25;i++)animatePlayer(human,1/60);return stanceQA();};
window.stanceRender=()=>{const p=human,k=new THREE.PerspectiveCamera(35,camera.aspect,.1,80);k.position.set(p.x,2.45,p.z+3.55);k.lookAt(p.x,1.0,p.z-.25);k.updateMatrixWorld(true);renderer.render(scene,k);};
window.stanceStep=(n=1)=>{for(let i=0;i<n;i++)advanceSimulation(1/60);updateCamera(0,true);};
`;
const srv=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(u.pathname==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+diagnostic;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data)}catch{res.writeHead(404).end()}});
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{
 const p=await browser.newPage({viewport:{width:840,height:780}}),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=auto&profile=1');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&window.ArenaCareer,null,{timeout:90000});
 const results={};for(const model of ['male','playernew','playernew-pro']){
  await p.evaluate(()=>Arena.openMenu());await p.evaluate(model=>Arena.setAthleteModel(model),model);await p.waitForFunction(model=>Arena.getAthleteModel()===model,model,{timeout:90000});
  await p.evaluate(()=>{Arena.startMatch({mode:'singles',difficulty:0,target:7,footwork:'manual',seed:42,broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();});
  const row=await p.evaluate(()=>stanceReceiver());assert.equal(row.phase,'ready');assert.equal(row.server,1);assert.ok(row.feet.every(f=>!f.swing));assert.ok(row.footErrors.every(n=>n<.003),JSON.stringify(row));results[model]=row;console.log(model,JSON.stringify(row));
  await p.evaluate(()=>stanceRender());await p.screenshot({path:path.join(out,model+'.png')});
 }
 fs.writeFileSync(path.join(out,'poses.json'),JSON.stringify(results,null,2));assert.deepEqual(errors,[]);
 if(!process.env.ARENA_BASELINE){
  // Optional independently recorded pre-change native capture. The checked
  // test is runnable on a fresh checkout without a /tmp fixture.
  const baselinePath=process.env.ARENA_COMPARE_BASELINE,baseline=baselinePath?JSON.parse(fs.readFileSync(baselinePath,'utf8')):null;
  for(const model of ['male','playernew']){const old=results[model];assert.ok(old.knees.every(k=>k>150&&k<165)&&old.tip[1]>1.7,'original upright ready pose preserved');if(baseline)assert.deepEqual(old,baseline[model],model+' old pose unchanged');}
  const r=results['playernew-pro'];assert.ok(r.points.Hips[1]>.78&&r.points.Hips[1]<.86,'deepened receiving stance');assert.ok(r.knees.every(k=>k<152&&k>118),'natural athletic flex');assert.ok(r.points.RightLowerArm[1]>r.points.RightUpperArm[1]-.10,'elbow high');assert.ok(r.points.RightLowerArm[0]>r.points.RightUpperArm[0]+.17,'elbow leads laterally');assert.ok(r.points.RightHand[1]<r.points.RightLowerArm[1]-.10,'forearm drops');assert.ok(r.tip[1]<r.points.Head[1]-.24,'racket not raised in front of face');assert.ok(r.points.LeftFoot[2]-r.points.RightFoot[2]>.10,'right shoe ahead');assert.ok(Object.values(r.soles).every(n=>Math.abs(n)<.018),'soles remain on court');
  if(baseline){const old=baseline['playernew-pro'];assert.ok(r.points.Hips[1]<old.points.Hips[1]-.035);assert.deepEqual(r.feet,old.feet);assert.deepEqual(r.root,old.root);}
 }
 console.log('V101 READY STANCE PASS');
 }finally{await browser.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1});
