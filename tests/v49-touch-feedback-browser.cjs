/* Original V49 control hierarchy and contextual cues from actual offline gameplay.
   No invented contact states or direct manipulation of game internals. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-v49-feedback';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'application/javascript','.mjs':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json'})[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');
  await p.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',null,{timeout:60000});
  assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),true);
  const read=()=>p.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
   const shots=Object.fromEntries([...document.querySelectorAll('[data-mobile-shot]')].map(e=>[e.dataset.mobileShot,{r:box(e),label:e.querySelector('strong').textContent,labelRect:box(e.querySelector('strong')),pressed:e.classList.contains('chosen'),border:getComputedStyle(e).borderColor,shadow:getComputedStyle(e).boxShadow}]));
   const c=Arena.getCameraProfile(),s=Arena.getSnapshot();
   return {phase:s.phase,from:s.flightFrom,marker:c.markerState,height:c.shuttleWorld[1],cue:document.querySelector('.touch-shots').dataset.contactCue,heading:document.querySelector('#touchLabel').textContent,stamina:s.stamina,energy:document.querySelector('#stamina').textContent,energyZone:document.querySelector('#stamina').dataset.energyZone,shots,gauge:!document.querySelector('#chargeGauge').hidden};
  });
  await p.evaluate(()=>Arena.startMatch({mode:'singles',target:21,difficulty:1,footwork:'auto',camera:'action',graphics:'low',seed:5}));
  await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');const ready=await read();
  assert.equal(ready.shots.backhand.label,'SHORT SERVE');assert.equal(ready.shots.forehand.label,'FLICK SERVE');assert.equal(ready.cue,'none');
  await p.locator('[data-mobile-shot=forehand]').tap();
  await p.waitForFunction(()=>Arena.getSnapshot().phase==='flight');
  const flight=await read(),{smash,forehand,backhand}=flight.shots;
  assert.ok(smash.r.w*smash.r.h>1.15*forehand.r.w*forehand.r.h,'larger Smash target');
  assert.ok(forehand.r.bottom<=smash.r.y&&backhand.r.right<smash.r.x&&backhand.r.bottom===smash.r.bottom);
  for(const x of Object.values(flight.shots))assert.ok(x.labelRect.x>=x.r.x-.5&&x.labelRect.right<=x.r.right+.5,'label inside hit target: '+x.label);
  assert.equal(flight.cue,'none');
  await p.locator('#bhToggle').tap();await p.waitForFunction(()=>document.querySelector('[data-mobile-shot=smash] strong').textContent==='BH SMASH');
  await p.locator('#bhToggle').tap();await p.waitForFunction(()=>document.querySelector('[data-mobile-shot=smash] strong').textContent==='SMASH');
  await p.locator('#jump').tap();await p.waitForFunction(()=>Arena.getSnapshot().actors[0].motion.jump>0&&document.querySelector('[data-mobile-shot=smash] strong').textContent==='JUMP SMASH');
  const jumping=await read();assert.ok(jumping.stamina<ready.stamina&&jumping.energy.endsWith('%'));
  await p.waitForFunction(()=>Arena.getSnapshot().actors[0].motion.jump===0);
  await p.waitForFunction(()=>document.querySelector('[data-mobile-shot=smash] strong').textContent==='SMASH');
  // Real automatic footwork gets into contact; capture live contact states
  // over several natural feeds without fabricating coordinates or timing.
  const sampleContact=async drill=>{await p.evaluate(drill=>Arena.startMatch({mode:'practice',drill,footwork:'auto',camera:'action',difficulty:1,graphics:'low',seed:5}),drill);
  const rows=await p.evaluate(async()=>{let hit=null,reset=null,wrong=[],started=performance.now();let last=-1;while(performance.now()-started<60000){
   const s=Arena.getSnapshot(),c=Arena.getCameraProfile(),shots=document.querySelector('.touch-shots'),cue=shots.dataset.contactCue;
   if(s.tick!==last){last=s.tick;const row={tick:s.tick,phase:s.phase,from:s.flightFrom,marker:c.markerState,height:c.shuttleWorld[1],cue,heading:document.querySelector('#touchLabel').textContent};
    if(cue&&cue!=='none'&&s.phase==='flight'&&s.flightFrom===1&&c.markerState==='hit'){if(!hit)hit=row;}
    else if(cue!=='none'&&s.phase!=='flight')wrong.push(row);
    if(hit&&cue==='none'){reset=row;break;}
   }await new Promise(requestAnimationFrame);
  }return {hit,reset,wrong};});
  assert.ok(rows.hit,'actual contact window generates contextual cue');assert.ok(rows.reset,'cue clears after actual contact window');
  assert.ok(rows.hit.height<1.8?['soft','net'].includes(rows.hit.cue):rows.hit.cue==='attack');
  assert.equal(rows.hit.heading,rows.hit.cue==='attack'?'HIT NOW':'SOFT NOW');
  assert.deepEqual(rows.wrong,[]);return rows;};
  const rows=await sampleContact('defense'),netRows=await sampleContact('net');
  assert.ok(netRows.hit.height<1.8&&['soft','net'].includes(netRows.hit.cue),'low contact soft cue');
  await p.locator('#pause').tap();assert.equal((await read()).cue,'none');assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'feedback.json'),JSON.stringify({ready,flight,jumping,rows,netRows},null,2));console.log('V49 NATIVE FEEDBACK PASS',JSON.stringify({jumping:jumping.energy,rows,netRows}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
