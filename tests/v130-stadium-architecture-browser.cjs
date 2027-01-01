/* Actual native WebGL (or explicit Lite) and Quick Play UI for original distinct stadiums. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const focus=process.env.ARENA_FOCUS==='1',focusQuality=process.env.ARENA_FOCUS_QUALITY||'high',newVenues=process.env.ARENA_NEW_VENUES==='1';
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v130-venue-evidence',lite=process.env.ARENA_LITE==='1',mobile=process.env.ARENA_MOBILE==='1';
const inject=`
window.venueQA=()=>{
 updateCamera(0,true);if(renderer){paintAthleteShadows(performance.now(),true);renderer.render(scene,camera);renderer.getContext().finish();}else drawSoftware();
 const s=Arena.getSnapshot();return {venue:Arena.getVenue(),graphics:Arena.getGraphics(),actor:s.actors.map(a=>[a.x,a.z,a.visible]),phase:s.phase,net:Arena.getCameraProfile().net,calls:renderer?.info.render.calls,triangles:renderer?.info.render.triangles,light:Arena.getLightingProfile(),shells:originalStadium.map(o=>o.visible),groups:stadiumArchitecture?.groups.map(g=>g.parent?.uuid??null)};
};
window.venueStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return venueQA();};
window.venueToReady=()=>{for(let i=0;i<1440;i++){advanceSimulation(1/60);if(phase==='ready'||phase==='result')break;}return Arena.getSnapshot();};
window.venueDiag=()=>({id:matchId,venue:activeVenue,pending:nextStadium,phase,points:points.slice(),tick:simulationTick,serviceWait,mode:qualityMode,scale:renderScale,photo:stadiumArchitecture?.stats.portraitPeople??0});
`;
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+inject;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 fs.mkdirSync(out,{recursive:true});const page=await browser.newPage({viewport:process.env.ARENA_PORTRAIT==='1'?{width:390,height:844}:mobile||lite?{width:844,height:390}:{width:960,height:640},isMobile:mobile||lite,hasTouch:mobile||lite,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 await page.addInitScript(()=>{localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify({matchDefaultsVersion:60,broadcastIntro:'off',cueSound:'off',graphics:'low',target:7}));});
 await page.goto('http://127.0.0.1:'+srv.address().port+'/?profile=1'+(lite?'&lite=1':''));
 await page.waitForFunction(l=>window.ArenaCareer&&Arena.getGraphics().modelStatus===(l?'lite':'ready'),lite,{timeout:90000});console.log('MODEL READY',lite);
 const start=async(id,quality='low',mode='singles',source='quick')=>page.evaluate(({id,quality,mode,source})=>{Arena.openMenu();Arena.startMatch({mode,target:7,footwork:'assist',difficulty:0,graphics:quality,seed:31,broadcastIntro:'off',source,stadium:id,venue:id});ArenaCareer.hide();return venueQA();},{id,quality,mode,source});
 if(process.env.ARENA_SWITCH==='1'){
  // Actual user workflow: enter Quick Match and change stadium from header,
  // both before serve (immediate) and during an actual rally (queued).
  await page.locator('[data-pref="stadium"]').selectOption('delhi');await page.locator('#arena-career [data-action="start"]').click();
  const picker=page.locator('#courtStadiumSelect');assert.ok(await picker.isVisible());
  const first=await page.evaluate(()=>venueDiag());assert.equal(first.venue,'delhi');assert.equal(first.phase,'ready');
  await picker.selectOption('alpine');const changed=await page.evaluate(()=>venueDiag());assert.equal(changed.venue,'alpine');assert.equal(changed.id,first.id);assert.deepEqual(changed.points,first.points);assert.equal(changed.tick,first.tick);assert.equal(changed.serviceWait,first.serviceWait);assert.equal(changed.scale,first.scale);
  await page.keyboard.press('Space');const served=await page.evaluate(()=>{venueStep(3);window.recordedVenueFrame=Arena.getReplayVisual();return venueDiag()});assert.equal(served.phase,'flight');assert.equal(served.venue,'alpine');
  await picker.selectOption('tokyo');const pending=await page.evaluate(()=>venueDiag());assert.equal(pending.phase,'flight');assert.equal(pending.venue,'alpine');assert.equal(pending.pending,'tokyo');assert.equal(await page.locator('#stadiumPickerStatus').textContent(),'NEXT POINT');
  const after=await page.evaluate(()=>{venueToReady();venueQA();return venueDiag()});assert.equal(after.phase,'ready');assert.equal(after.venue,'tokyo');assert.equal(after.pending,null);assert.equal(after.id,first.id);assert.equal(after.points.reduce((a,b)=>a+b,0),1);assert.equal(after.mode,first.mode);assert.equal(after.scale,first.scale);assert.equal(await page.locator('#stadiumPickerStatus').textContent(),'');
  if(!lite){const replay=await page.evaluate(()=>{const id=Arena.getSnapshot().matchId,c=document.createElement('canvas');c.width=640;c.height=360;const v=recordedVenueFrame,opened=Arena.setBroadcastLock('replay',true,id),draw=opened&&Arena.renderReplayVisual(c,v,v,0,'broadcast'),showing=Arena.getVenue().id;Arena.setBroadcastLock('replay',false,id);return {opened,draw,showing,restored:Arena.getVenue().id,match:venueDiag()};});assert.ok(replay.opened&&replay.draw);assert.equal(replay.showing,'alpine');assert.equal(replay.restored,'tokyo');assert.deepEqual(replay.match.points,after.points);assert.equal(replay.match.id,after.id);}
  await page.evaluate(()=>venueQA());await page.screenshot({path:path.join(out,'court-picker-'+(lite?'lite':mobile?'mobile':'desktop')+'.png')});
  const limits=await page.evaluate(()=>{const nodes=['courtStadiumSelect','centerCam','pause'].map(i=>document.getElementById(i).getBoundingClientRect());return nodes.every((r,i)=>r.left>=0&&r.right<=innerWidth&&r.width>0&&(!i||r.left>=nodes[i-1].right));});assert.ok(limits,'header picker, CAM and pause remain on screen');
  await page.evaluate(()=>{Arena.openMenu();ArenaCareer.show();});assert.equal(await page.locator('[data-pref="stadium"]').inputValue(),'tokyo');assert.ok(!(await picker.isVisible()));
  await start('delhi','low','singles','cup');assert.ok(!(await picker.isVisible()),'circuit host city stays fixed');
  await page.evaluate(()=>{Arena.openMenu();Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1],sendSnapshot:()=>{}});Arena.startMatch({mode:'singles',target:7,graphics:'low',multiplayer:true,source:'online'});ArenaCareer.hide();});assert.ok(!(await picker.isVisible()),'online stadium remains shared Centre Court');
  assert.deepEqual(errors,[]);console.log('V131 COURT PICKER PASS',JSON.stringify({first,changed,served,pending,after}));return;
 }
 if(process.env.ARENA_PRESENTATION==='1'){
  for(const id of focus?['delhi','tokyo']:['jakarta','coast']){
   const initial=await start(id,'high');
   const result=await page.evaluate(()=>{const id=Arena.getSnapshot().matchId,c=document.createElement('canvas');c.width=640;c.height=360;Arena.setBroadcastLock('intro',true,id);const pose=JSON.stringify(Arena.getReplayVisual());const intro=Arena.renderMatchIntro(c,.7),image=c.toDataURL(),mid=Arena.renderMatchIntro(c,5.1);const restored=JSON.stringify(Arena.getReplayVisual())===pose;const v=Arena.getReplayVisual();const replays=['courtside','overhead','player-pov'].map(angle=>Arena.renderReplayVisual(c,v,v,.5,angle));Arena.setBroadcastLock('intro',false,id);return {intro:!!intro,mid:!!mid,restored,replays,venue:Arena.getVenue().id,graphics:Arena.getGraphics(),image};});
   console.log('PRESENTATION',id,JSON.stringify({...result,image:undefined}));assert.ok(result.intro&&result.mid&&result.restored&&result.replays.every(Boolean));assert.equal(result.venue,id);assert.ok(result.graphics.locked);assert.equal(result.graphics.mode,'high');
   fs.writeFileSync(path.join(out,id+'-intro.png'),Buffer.from(result.image.split(',')[1],'base64'));console.log('PRESENTATION PASS',id,result.replays);assert.deepEqual(errors,[]);
  }
  return;
 }
 const rows=[],base=await start('centre',(focus||newVenues)&&!lite?focusQuality:'low');assert.equal(base.venue.id,'centre');assert.ok(base.shells.every(Boolean));await page.screenshot({path:path.join(out,(lite?'lite-':mobile?'mobile-':'')+'centre.png')});console.log('CENTRE',base.calls,base.triangles);
 for(const id of newVenues?['malaysia','birmingham','copenhagen','hangzhou']:focus?['delhi','tokyo']:['delhi','jakarta','seoul','tokyo','alpine','coast','malaysia','birmingham','copenhagen','hangzhou']){
  const row=await start(id,(focus||newVenues)&&!lite?focusQuality:'low');console.log(id,JSON.stringify({venue:row.venue,calls:row.calls,triangles:row.triangles}));
  assert.equal(row.venue.id,id);assert.notEqual(row.venue.style,'centre');assert.deepEqual(row.actor,base.actor);assert.deepEqual(row.net,base.net);
  if(!lite){assert.ok(row.venue.architecture.people>10);if(focus){assert.ok(row.venue.architecture.people>550);assert.ok(row.venue.architecture.portraitPeople===row.venue.architecture.people);}assert.ok(row.shells.every(v=>!v));assert.ok(row.groups.every(Boolean));assert.notEqual(row.triangles,base.triangles);assert.ok(row.calls<base.calls+100);}
  assert.equal(row.graphics.locked,true);await page.screenshot({path:path.join(out,(lite?'lite-':mobile?'mobile-':'')+id+'.png')});rows.push(row);
  if(!lite){await page.keyboard.press('Space');const rally=await page.evaluate(()=>venueStep(4));assert.equal(rally.phase,'flight');assert.equal(rally.graphics.mode,row.graphics.mode);assert.equal(rally.venue.id,id);}
 }
 const reset=await start('centre',(focus||newVenues)&&!lite?focusQuality:'low');assert.equal(reset.venue.id,'centre');assert.deepEqual(reset.shells,base.shells);if((focus||newVenues)&&!lite){assert.ok(Math.abs(reset.triangles-base.triangles)<=24,'Centre unchanged apart from one transient cue');assert.ok(Math.abs(reset.calls-base.calls)<=2);}else{assert.equal(reset.triangles,base.triangles);assert.equal(reset.calls,base.calls);}
 // Quick Play is an actual user-visible saved preference, not a QA-only API.
 await page.evaluate(()=>{Arena.openMenu();ArenaCareer.show();});await page.locator('[data-pref="stadium"]').selectOption(newVenues?'hangzhou':'seoul');await page.locator('#arena-career [data-action="start"]').click();const selected=await page.evaluate(()=>venueQA());assert.equal(selected.venue.id,newVenues?'hangzhou':'seoul');assert.equal(selected.phase,'ready');
 if(!lite&&!focus){for(const mode of ['auto','high']){const r=await start('tokyo',mode,'doubles','quick');assert.equal(r.venue.id,'tokyo');assert.equal(r.actor.filter(a=>a[2]).length,4);assert.equal(r.graphics.mode,mode);assert.ok(r.graphics.locked);await page.screenshot({path:path.join(out,(mobile?'mobile-':'')+'tokyo-'+mode+'.png')});}}
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,(lite?'lite':mobile?'mobile':'native')+'.json'),JSON.stringify({base,rows,reset,selected},null,2));console.log('V130 STADIUM PASS: all venues, actual Quick Play selection, cup, fixed graphics, original court, and return to Centre.');
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
