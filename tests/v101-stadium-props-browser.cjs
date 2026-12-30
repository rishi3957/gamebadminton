/* Native stadium model validation from the actual game scene. Only stamina
 * is calibrated to enable the real recovery button; shots/points use engine. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v101-stadium-props';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.wav':'audio/wav'};
const fixture=`
window.v101Refs=()=>{const rows=[];scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.name?.startsWith('ArenaReference-'))return;const b=new THREE.Box3().setFromObject(o,true),p=o.getWorldPosition(v());let visible=true;for(let q=o;q;q=q.parent)visible=visible&&q.visible;rows.push({name:o.name,visible,min:b.min.toArray(),max:b.max.toArray(),p:p.toArray(),parent:o.parent?.name});});return rows;};
window.v101Ready=()=>scene.getObjectByName('ArenaReferenceStadium')?.userData.ready===true;
window.v101Camera=(p,look)=>{const size=renderer.getSize(new THREE.Vector2()),cam=new THREE.PerspectiveCamera(40,size.x/size.y,.04,80);cam.position.fromArray(p);cam.lookAt(...look);renderer.render(scene,cam);return canvas.toDataURL();};
window.v101Energy=()=>changeLocalEnergy(human,-55);
window.v101Steps=(until)=>{for(let i=0;i<2400;i++){if(until==='eligible'&&recoveryWindow()||until==='recover'&&recoveryBreak?.elapsed>=1.1||until==='done'&&phase!=='recovery')break;const dt=cinematicDelta(1/60,1/60);if(dt>0)update(dt);}return arenaSnapshot();};
`;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(u.pathname==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\n'+fixture;res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{
 const p=await browser.newPage({viewport:{width:800,height:540},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1&quality=low');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&window.v101Ready?.(),null,{timeout:90000});
 await p.evaluate(()=>Arena.startMatch({mode:'singles',target:7,difficulty:0,footwork:'manual',graphics:'low',broadcastIntro:'off',broadcastReplay:'off',seed:42}));await p.waitForFunction(()=>window.v101Refs().filter(o=>o.visible&&o.name==='ArenaReference-bag').length===2&&window.v101Refs().filter(o=>o.visible&&o.name==='ArenaReference-cooler').length>=2,null,{timeout:45000});
 const capture=async(name,eye,target)=>{const img=await p.evaluate(([eye,target])=>v101Camera(eye,target),[eye,target]);fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(img.split(',')[1],'base64'));};
 const before=await p.evaluate(()=>({refs:v101Refs(),stats:Arena.getSnapshot(),official:Arena.getUmpireProfile()}));
 const names=before.refs.filter(o=>o.visible).map(o=>o.name);
 for(const kind of ['chair','bag','cooler','crate','service','judge','laptop','hoarding'])assert.ok(names.includes('ArenaReference-'+kind),'missing '+kind);
 assert.ok(before.refs.every(r=>[...r.min,...r.max,...r.p].every(Number.isFinite)));
 assert.equal(before.official.model,'native','existing umpire remains native');
 for(const r of before.refs.filter(r=>['ArenaReference-service','ArenaReference-judge'].includes(r.name))){
  assert.ok(r.min[1]>-.015&&r.max[1]<1.55,'seated pose, shoes grounded '+JSON.stringify(r));
  assert.ok(r.min[0]>3.15||r.max[0]<-3.15,'official entirely outside court');
 }
 await capture('service-judge',[-1.25,1.65,1.75],[-3.60,.78,.05]);await capture('bench',[-1.55,1.95,6.80],[-3.83,.75,5.30]);await capture('line-judge',[1.70,1.75,-5.90],[3.78,.75,-7.10]);
 await p.evaluate(()=>{window.drinkEvents=[];Arena.on('boosterComplete',e=>drinkEvents.push(e));});
 await p.keyboard.press('Space');await p.waitForFunction(()=>Arena.getStats().phase==='flight');await p.evaluate(()=>{v101Energy();v101Steps('eligible')});await p.waitForFunction(()=>!document.querySelector('#energyDrinkPanel').hidden&&!document.querySelector('#energyDrink').disabled);const drinkBefore=await p.evaluate(()=>Arena.getSnapshot());await p.locator('#energyDrink').click();await p.evaluate(()=>v101Steps('recover'));await p.waitForFunction(()=>window.v101Refs().filter(o=>o.visible&&o.name==='ArenaReference-cooler').length>=3,null,{timeout:30000});
 const recovery=await p.evaluate(()=>({refs:v101Refs(),snapshot:Arena.getSnapshot(),position:[Arena.getSnapshot().actors[0].x,Arena.getSnapshot().actors[0].z]}));
 const [x,z]=recovery.position,s=x>0?1:-1,f=s>0?1:-1;await capture('recovery',[x+s*1.30,1.80,z+f*2.15],[x+s*.10,1.20,z]);
 await p.evaluate(()=>v101Steps('done'));const after=await p.evaluate(()=>({snapshot:Arena.getSnapshot(),events:drinkEvents}));
 assert.deepEqual(after.snapshot.points,drinkBefore.points);assert.equal(after.events.length,1);assert.ok(after.snapshot.actors[0].energy>drinkBefore.actors[0].energy+15);
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({before:before.refs,recovery:recovery.refs,afterEnergy:after.snapshot.actors[0].energy},null,2));console.log('V101 NATIVE STADIUM PROPS PASS',JSON.stringify({visible:names,officials:before.refs.filter(r=>/service|judge/.test(r.name)),recovery:recovery.refs.filter(r=>r.visible&&/cooler|crate/.test(r.name)),errors}));
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
