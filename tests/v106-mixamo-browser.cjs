/* Full Arena entry point; the frame pump is the only simulation substitution.
 * Uploaded mesh is selected through the real Locker. Actual keyboard input
 * and original service/shot physics are exercised, never fabricated points. */
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v106-mixamo-browser';
const fixture=`
window.v106Step=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);};
window.v106Draw=()=>{updateCamera(0,true);renderer.render(scene,camera);};
window.v106Native=()=>{const v=human.pro,parts=[];v.rig.traverse(o=>{if(o.isSkinnedMesh)parts.push({vertices:o.geometry.attributes.position.count,bones:o.skeleton.bones.length,colors:o.geometry.attributes.color?.count||0});});return {rig:Arena.getMixamoRigQA(),parts,contact:v.impact??null,shot:v.visualStroke,head:v.bones.Head.getWorldPosition(new THREE.Vector3()).toArray(),tip:v.racket.localToWorld(new THREE.Vector3(0,.63,0)).toArray(),phase,actor:human.stroke,root:human.root.position.toArray(),motion:human.motion};};
window.v106WaitContact=()=>{for(let i=0;i<1450;i++){advanceSimulation(1/60);const s=Arena.getSnapshot();if(s.phase==='flight'&&s.flightFrom===1&&s.marker.state==='hit')return true;}return false;};
window.v106Replay=()=>getReplayVisual();
`;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
function invariant(a,b){assert.equal(a.bones.length,b.bones.length);const lookup=new Map(a.bones.map(x=>[x.actual,x]));for(const x of b.bones){const y=lookup.get(x.actual);assert(y,x.actual);assert.deepEqual(x.position,y.position,x.actual+' bind position');assert.deepEqual(x.scale,y.scale,x.actual+' bind scale');}}
(async()=>{fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\n'+fixture;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{const p=await browser.newPage({viewport:{width:1000,height:690},deviceScaleFactor:1}),errs=[],requests=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=low&rigdebug=1&contactqa=1&shotqa=1&timingqa=1');
 await p.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
 await p.locator('[data-view=locker]').click();const models=await p.locator('[data-athlete-model]').evaluateAll(e=>e.map(x=>x.dataset.athleteModel));assert.deepEqual(models,['male','female','court-male','court-female','procedural','mixamo','playernew-fbx']);
 await p.locator('[data-athlete-model=mixamo]').click();await p.waitForFunction(()=>Arena.getAthleteModel()==='mixamo'&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});
 const qa=()=>p.evaluate(()=>v106Native()),initial=await qa();assert(initial.rig.bones.length>=52);assert(initial.parts.some(m=>m.bones===52&&m.vertices===227200&&m.colors===227200));assert.match(initial.rig.racketParent,/mixamorig:?RightHand/i);assert.equal(initial.rig.model,'mixamo');
 const debug=p.locator('.mixamo-grip-debug');await debug.waitFor({state:'visible'});const grip=initial.rig.grip;await debug.locator('[data-mgd-axis=rx]').fill('20');await debug.locator('[data-mgd-axis=rx]').press('Enter');assert(Math.abs((await qa()).rig.grip.rx-Math.PI/9)<.002);await debug.getByLabel('Show skeleton').check();assert((await qa()).rig.grip.skeleton);await debug.getByLabel('Show skeleton').uncheck();await debug.getByRole('button',{name:'Reset calibration'}).click();const reset=(await qa()).rig.grip;assert(Math.abs(reset.rx-grip.rx)<.002);await debug.getByRole('button',{name:'Close grip debug panel'}).click();
 await p.locator('canvas[data-avatar-preview]').scrollIntoViewIfNeeded();await p.locator('canvas[data-avatar-preview]').screenshot({path:path.join(out,'locker.png')});
 await p.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off',footwork:'manual'});ArenaCareer.hide();v106Draw();});
 const ready=await qa();invariant(initial.rig,ready.rig);await p.screenshot({path:path.join(out,'ready.png')});
 await p.keyboard.down('ArrowRight');await p.evaluate(()=>{v106Step(30);v106Draw();});const moving=await qa();await p.keyboard.up('ArrowRight');invariant(ready.rig,moving.rig);assert(Math.hypot(moving.root[0]-ready.root[0],moving.root[2]-ready.root[2])>.1,'movement reaches the athlete root');assert(moving.rig.bones.some((b,i)=>b.quaternion.some((q,j)=>Math.abs(q-ready.rig.bones[i].quaternion[j])>.02)),'walking changed rotations');
 await p.evaluate(()=>{v106Step(30);v106Draw();});invariant(initial.rig,(await qa()).rig);
 await p.keyboard.press('Space');const serve=await qa();assert.equal(serve.phase,'flight');invariant(initial.rig,serve.rig);assert(serve.contact&&Number.isFinite(serve.contact.error),'visible serve contact diagnostic');await p.evaluate(()=>{v106Step(18);v106Draw();});await p.screenshot({path:path.join(out,'serve.png')});
 await p.evaluate(()=>{for(let i=0;i<600&&Arena.getSnapshot().phase==='flight';i++)v106Step(1);});
 assert.ok(await p.evaluate(()=>Arena.getSnapshot().points.some(n=>n>0)));const frame=await p.evaluate(()=>v106Replay());await p.evaluate(()=>{if(!Arena.isPaused())document.querySelector('#pause').click();});const beforeReplay=await qa();assert(await p.evaluate(f=>Arena.renderReplayVisual(Object.assign(document.createElement('canvas'),{width:420,height:280}),f,null,0,'courtside'),frame));invariant(beforeReplay.rig,(await qa()).rig);
 assert(serve.contact.error<.03,'serve contact close');const results=[{stroke:serve.actor,error:serve.contact.error}];
 for(const bh of [false,true]){
  await p.evaluate(()=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill:'smash',shotTraining:true,footwork:'auto',difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();});
  if(bh)await p.keyboard.press('b');
  assert(await p.evaluate(()=>v106WaitContact()),'incoming hit window reached');await p.keyboard.press('5');await p.evaluate(()=>{v106Step(1);v106Draw();});
  const hit=await qa();assert(hit.contact&&Number.isFinite(hit.contact.error),'native impact diagnostic');assert.equal(hit.actor,bh?'backhandSmash':'smash');assert(hit.contact.error<.03,'smash contact close');invariant(initial.rig,hit.rig);results.push({stroke:hit.actor,error:hit.contact.error});await p.screenshot({path:path.join(out,bh?'backhand-smash.png':'smash.png')});
 }
 for(const [drill,key,expected] of [['clear','4',['forehand','clear']],['net','2',['net','drop']],['backhand','6',['backhand']],['drop','1',['drop','backhandDrop']]]){
  await p.evaluate(drill=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill,shotTraining:true,footwork:'auto',difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();},drill);
  assert(await p.evaluate(()=>v106WaitContact()),drill+' incoming window reached');await p.keyboard.press(key);await p.evaluate(()=>{v106Step(1);v106Draw();});const h=await qa();assert(expected.includes(h.actor),drill+' got '+h.actor);assert(h.contact&&Number.isFinite(h.contact.error)&&h.contact.error<.03,drill+' impact close');invariant(initial.rig,h.rig);results.push({stroke:h.actor,error:h.contact.error});
 }
 await p.evaluate(()=>{Arena.openMenu();Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();});const introReady=await qa();
 assert(await p.evaluate(()=>{const id=Arena.getSnapshot().matchId;const c=document.createElement('canvas');c.width=800;c.height=450;if(!Arena.setBroadcastLock('intro',true,id))return false;let good=true;for(const t of [.7,2.1,5.7,7.3,9.5])good=!!Arena.renderMatchIntro(c,t)&&good;Arena.setBroadcastLock('intro',false,id);return good;}));invariant(initial.rig,(await qa()).rig);
 await p.evaluate(()=>Arena.openMenu());assert.equal(await p.evaluate(()=>localStorage.getItem('arena.athleteModel')),'mixamo');await p.reload();await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&Arena.getAthleteModel()==='mixamo',null,{timeout:90000});invariant(initial.rig,(await qa()).rig);
 assert(!requests.some(s=>/badmintongo\.live|reference-engine|playernew|stadium-reference/i.test(s)));assert.deepEqual(errs,[]);console.log('V106 MIXAMO LIVE INPUT, REPLAY, INTRO, GRIP, RELOAD AND BIND INVARIANCE PASS',JSON.stringify({models,results}));
 }finally{await browser.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
