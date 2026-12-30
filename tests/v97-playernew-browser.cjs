/* Select the actual PlayerNew Locker entry, inspect its native posed model and
 * perform real fixed-step gameplay using the canonical rig and racket. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v97-playernew';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const diagnostic=`
window.playerNewQA=()=>{let mesh;human.pro?.rig.traverse(o=>{if(o.isSkinnedMesh&&o.material.name==='PlayerNewOriginal')mesh=o;});const hand=human.pro.bones.RightHand,grip=human.pro.racket;return {id:humanVariant,mesh:!!mesh,vertices:mesh?.geometry.attributes.position.count,bones:Object.keys(human.pro.bones),skinned:mesh?.skeleton.bones.length,hand:hand.getWorldPosition(v()).toArray(),grip:grip.getWorldPosition(v()).toArray(),gripDistance:hand.getWorldPosition(v()).distanceTo(grip.getWorldPosition(v())),stroke:human.stroke,phase,position:human.root.position.toArray(),rootVisible:human.pro.group.visible,texture:mesh?.material.map?.image?.width||0}};
window.playerNewStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);updateCamera(0,true);};
window.playerNewRender=()=>{updateCamera(0,true);renderer.render(scene,camera);};
`;
const srv=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(u.pathname==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+diagnostic;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(data)}catch{res.writeHead(404).end()}}); 
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
try{const ctx=await browser.newContext({viewport:{width:1000,height:740}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=low&profile=1');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&window.ArenaCareer,null,{timeout:90000});
await p.locator('#arena-career [data-view=locker]').click();assert.equal(await p.locator('[data-athlete-model]').count(),6);
await p.locator('[data-athlete-model=playernew]').click();await p.waitForFunction(()=>Arena.getGraphics().modelStatus==='ready'&&Arena.getAthleteModel()==='playernew',null,{timeout:90000});
assert.equal(await p.locator('[data-athlete-model=playernew]').getAttribute('aria-pressed'),'true');
const initial=await p.evaluate(()=>playerNewQA());assert.equal(initial.mesh,true);assert.equal(initial.vertices,47310);assert.equal(initial.skinned,17);assert.ok(initial.texture>=512);assert.ok(initial.gripDistance<.25,JSON.stringify(initial));
const data=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=520;c.height=680;if(!Arena.drawAvatarPreview(c))throw Error('blank Locker');return c.toDataURL();});fs.writeFileSync(path.join(out,'locker.png'),Buffer.from(data.split(',')[1],'base64'));
await p.evaluate(()=>{Arena.startMatch({mode:'singles',difficulty:0,target:7,footwork:'manual',seed:42,broadcastIntro:'off',broadcastReplay:'on'});ArenaCareer.hide();playerNewRender();});
const ready=await p.evaluate(()=>playerNewQA());assert.equal(ready.phase,'ready');assert.equal(ready.id,'playernew');assert.ok(ready.gripDistance<.25);
await p.screenshot({path:path.join(out,'ready.png')});
await p.keyboard.press('Space');await p.evaluate(()=>{playerNewStep(18);playerNewRender();});const serve=await p.evaluate(()=>playerNewQA());assert.equal(serve.phase,'flight');assert.ok(serve.gripDistance<.25,JSON.stringify(serve));assert.notDeepEqual(serve.hand,ready.hand);await p.screenshot({path:path.join(out,'serve.png')});
await p.evaluate(()=>{for(let i=0;i<600&&Arena.getStats().phase==='flight';i++)playerNewStep(1);});assert.ok(await p.evaluate(()=>Arena.getStats().points.some(n=>n>0)));
await p.locator('[data-last-point-replay]').waitFor({state:'visible'});await p.locator('[data-last-point-replay]').click();await p.locator('.arena-replay').waitFor({state:'visible'});assert.ok(await p.evaluate(()=>ArenaReplay.getInfo().visualFrames>0));await p.locator('[data-rp-close]').click();
await p.evaluate(()=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill:'smash',shotTraining:true,footwork:'auto',seed:42,broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();window.playerNewHits=[];Arena.on('shot',e=>{if(e.side===0&&!e.serve)playerNewHits.push(e.stroke);});});
const contact=await p.evaluate(()=>{for(let i=0;i<900;i++){playerNewStep(1);const s=Arena.getSnapshot();if(s.phase==='flight'&&s.flightFrom===1&&s.marker.state==='hit')return true;}return false;});assert.equal(contact,true,'actual smash drill reached legal contact');
await p.keyboard.press('5');await p.evaluate(()=>{for(let i=0;i<20&&!playerNewHits.length;i++)playerNewStep(1);playerNewRender();});assert.ok(await p.evaluate(()=>playerNewHits.some(s=>s==='smash'||s==='backhandSmash')),'actual model smash');
const smash=await p.evaluate(()=>playerNewQA());assert.ok(smash.gripDistance<.25);await p.screenshot({path:path.join(out,'smash.png')});
await p.evaluate(()=>Arena.openMenu());await p.reload();await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&Arena.getAthleteModel()==='playernew',null,{timeout:90000});assert.equal(await p.evaluate(()=>playerNewQA().mesh),true);assert.deepEqual(errors,[]);
console.log('PLAYERNEW LOCKER + NATIVE SERVE + SMASH + REPLAY + RELOAD PASS',JSON.stringify({initial,ready,serve,smash}));
}finally{await browser.close();srv.close()}})().catch(e=>{console.error(e);process.exitCode=1});
