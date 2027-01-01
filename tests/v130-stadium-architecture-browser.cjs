/* Actual native WebGL (or explicit Lite) and Quick Play UI for original distinct stadiums. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v130-venue-evidence',lite=process.env.ARENA_LITE==='1',mobile=process.env.ARENA_MOBILE==='1';
const inject=`
window.venueQA=()=>{
 updateCamera(0,true);if(renderer){paintAthleteShadows(performance.now(),true);renderer.render(scene,camera);renderer.getContext().finish();}else drawSoftware();
 const s=Arena.getSnapshot();return {venue:Arena.getVenue(),graphics:Arena.getGraphics(),actor:s.actors.map(a=>[a.x,a.z,a.visible]),phase:s.phase,net:Arena.getCameraProfile().net,calls:renderer?.info.render.calls,triangles:renderer?.info.render.triangles,light:Arena.getLightingProfile(),shells:originalStadium.map(o=>o.visible),groups:stadiumArchitecture?.groups.map(g=>g.parent?.uuid??null)};
};
window.venueStep=n=>{for(let i=0;i<n;i++)advanceSimulation(1/60);return venueQA();};
`;
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+inject;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 fs.mkdirSync(out,{recursive:true});const page=await browser.newPage({viewport:mobile||lite?{width:844,height:390}:{width:960,height:640},isMobile:mobile||lite,hasTouch:mobile||lite,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 await page.addInitScript(()=>{localStorage.setItem('onlybadminton.preferences.v1',JSON.stringify({matchDefaultsVersion:60,broadcastIntro:'off',cueSound:'off',graphics:'low',target:7}));});
 await page.goto('http://127.0.0.1:'+srv.address().port+'/?profile=1'+(lite?'&lite=1':''));
 await page.waitForFunction(l=>window.ArenaCareer&&Arena.getGraphics().modelStatus===(l?'lite':'ready'),lite,{timeout:90000});console.log('MODEL READY',lite);
 const start=async(id,quality='low',mode='singles',source='quick')=>page.evaluate(({id,quality,mode,source})=>{Arena.openMenu();Arena.startMatch({mode,target:7,footwork:'assist',difficulty:0,graphics:quality,seed:31,broadcastIntro:'off',source,stadium:id,venue:id});ArenaCareer.hide();return venueQA();},{id,quality,mode,source});
 if(process.env.ARENA_PRESENTATION==='1'){
  for(const id of ['jakarta','coast']){
   const initial=await start(id,'high');
   const result=await page.evaluate(()=>{const id=Arena.getSnapshot().matchId,c=document.createElement('canvas');c.width=640;c.height=360;Arena.setBroadcastLock('intro',true,id);const pose=JSON.stringify(Arena.getReplayVisual());const intro=Arena.renderMatchIntro(c,.7),image=c.toDataURL(),mid=Arena.renderMatchIntro(c,5.1);const restored=JSON.stringify(Arena.getReplayVisual())===pose;const v=Arena.getReplayVisual();const replays=['courtside','overhead','player-pov'].map(angle=>Arena.renderReplayVisual(c,v,v,.5,angle));Arena.setBroadcastLock('intro',false,id);return {intro:!!intro,mid:!!mid,restored,replays,venue:Arena.getVenue().id,graphics:Arena.getGraphics(),image};});
   console.log('PRESENTATION',id,JSON.stringify({...result,image:undefined}));assert.ok(result.intro&&result.mid&&result.restored&&result.replays.every(Boolean));assert.equal(result.venue,id);assert.ok(result.graphics.locked);assert.equal(result.graphics.mode,'high');
   fs.writeFileSync(path.join(out,id+'-intro.png'),Buffer.from(result.image.split(',')[1],'base64'));console.log('PRESENTATION PASS',id,result.replays);assert.deepEqual(errors,[]);
  }
  return;
 }
 const rows=[],base=await start('centre');assert.equal(base.venue.id,'centre');assert.ok(base.shells.every(Boolean));await page.screenshot({path:path.join(out,(lite?'lite-':mobile?'mobile-':'')+'centre.png')});console.log('CENTRE',base.calls,base.triangles);
 for(const id of ['delhi','jakarta','seoul','tokyo','alpine','coast']){
  const row=await start(id);console.log(id,JSON.stringify({venue:row.venue,calls:row.calls,triangles:row.triangles}));
  assert.equal(row.venue.id,id);assert.notEqual(row.venue.style,'centre');assert.deepEqual(row.actor,base.actor);assert.deepEqual(row.net,base.net);
  if(!lite){assert.ok(row.venue.architecture.people>10);assert.ok(row.shells.every(v=>!v));assert.ok(row.groups.every(Boolean));assert.notEqual(row.triangles,base.triangles);assert.ok(row.calls<base.calls+100);}
  assert.equal(row.graphics.locked,true);await page.screenshot({path:path.join(out,(lite?'lite-':mobile?'mobile-':'')+id+'.png')});rows.push(row);
  if(!lite){await page.keyboard.press('Space');const rally=await page.evaluate(()=>venueStep(4));assert.equal(rally.phase,'flight');assert.equal(rally.graphics.mode,row.graphics.mode);assert.equal(rally.venue.id,id);}
 }
 const reset=await start('centre');assert.equal(reset.venue.id,'centre');assert.deepEqual(reset.shells,base.shells);assert.equal(reset.triangles,base.triangles);assert.equal(reset.calls,base.calls);
 // Quick Play is an actual user-visible saved preference, not a QA-only API.
 await page.evaluate(()=>{Arena.openMenu();ArenaCareer.show();});await page.locator('[data-pref="stadium"]').selectOption('seoul');await page.locator('#arena-career [data-action="start"]').click();const selected=await page.evaluate(()=>venueQA());assert.equal(selected.venue.id,'seoul');assert.equal(selected.phase,'ready');
 if(!lite){for(const mode of ['auto','high']){const r=await start('tokyo',mode,'doubles','quick');assert.equal(r.venue.id,'tokyo');assert.equal(r.actor.filter(a=>a[2]).length,4);assert.equal(r.graphics.mode,mode);assert.ok(r.graphics.locked);await page.screenshot({path:path.join(out,(mobile?'mobile-':'')+'tokyo-'+mode+'.png')});}}
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,(lite?'lite':mobile?'mobile':'native')+'.json'),JSON.stringify({base,rows,reset,selected},null,2));console.log('V130 STADIUM PASS: all venues, actual Quick Play selection, cup, fixed graphics, original court, and return to Centre.');
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
