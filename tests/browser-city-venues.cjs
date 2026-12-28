/* Real cup UI and actual WebGL venue dressing; clean local synthetic career. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),evidence=process.env.ARENA_ARTIFACTS||path.join(root,'tests/evidence/city-venues');
const lite=process.env.ARENA_LITE==='1',cities={delhi:'Riverfront Open',jakarta:'Equator Classic',seoul:'Skyline Invitational',tokyo:'Pacific Rally Masters'};
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{return res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM)launch.executablePath=process.env.ARENA_CHROMIUM;
 const browser=await chromium.launch(launch);
 try{
 const page=await browser.newPage({viewport:lite?{width:390,height:844}:{width:1160,height:760},deviceScaleFactor:1,hasTouch:lite,isMobile:lite}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port+'/?profile=1'+(lite?'&lite=1':'');
 const opened=()=>page.waitForFunction(lite=>window.ArenaCareer&&Arena.getGraphics().modelStatus===(lite?'lite':'ready'),lite,{timeout:45000});
 await page.goto(url);await opened();fs.mkdirSync(evidence,{recursive:true});
 const nav=async id=>{await page.locator('.ac-nav [data-view="'+id+'"]').click();};
 const button=async name=>page.locator('#arena-career [data-action="'+name+'"]').click();
 const snapshot=()=>page.evaluate(()=>{const s=Arena.getSnapshot(),p=Arena.getCameraProfile();return {venue:Arena.getVenue(),graphics:Arena.getGraphics(),matchId:s.matchId,mode:s.mode,games:s.gamesMax,target:s.target,score:s.points,actors:s.actors.map(a=>[a.x,a.z,a.visible]),court:{net:p.net,nearCorners:p.nearCorners},cue:s.marker}});
 const sameCourt=(a,b)=>{const x=[...a.net,...a.nearCorners.flat()],y=[...b.net,...b.nearCorners.flat()];const delta=Math.max(...x.map((v,i)=>Math.abs(v-y[i])));assert.ok(delta<.025,'resting court projection within camera settling tolerance: '+delta);return delta;};
 const ready=()=>page.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
 const capture=async(name)=>{
  await ready();await page.waitForTimeout(lite?200:700);await page.evaluate(()=>Arena.resetRenderProfile());
  await page.waitForTimeout(lite?500:1500);
  const state=await snapshot();const timings=await page.evaluate(()=>{const a=Arena.getRenderProfile(),median=x=>{x=x.slice().sort((a,b)=>a-b);return x[Math.floor(x.length/2)]};return {frames:a.length,calls:[...new Set(a.map(r=>r.calls))],triangles:[...new Set(a.map(r=>r.triangles))],medianFrame:median(a.map(r=>r.frame)),medianRender:median(a.map(r=>r.render))}});
  await page.screenshot({path:path.join(evidence,name+'.png')});return {...state,timings};
 };
 await page.locator('[data-pref="graphics"]').selectOption('low');
 await page.locator('[data-pref="games"]').selectOption('3');await page.locator('[data-pref="difficulty"]').selectOption('0');
 await button('start');const before=await capture(lite?'lite-quick-before':'quick-before');assert.equal(before.venue.id,'centre');
 await page.locator('#pause').click();await page.locator('#quit').click();
 const rows=[];
 for(const id of (lite?['tokyo']:Object.keys(cities))){
  await nav('cup');await page.locator('[data-pref="cupVenue"]').selectOption(id);await page.locator('[data-pref="cupClass"]').selectOption('club');await button('cup-new');
  const draw=await page.evaluate(()=>ArenaCareer.getState().cup);assert.equal(draw.venue,id);assert.equal(draw.target,21);assert.equal(draw.games,3);
  if(id==='tokyo'){await page.reload();await opened();await nav('cup');assert.deepEqual(await page.evaluate(()=>ArenaCareer.getState().cup),draw);}
  await button('cup-match');let row=await capture(lite?'lite-tokyo':id);assert.equal(row.venue.id,id);assert.equal(row.venue.name,cities[id]);assert.equal(row.venue.visual,lite?'lite':'3d');assert.equal(row.games,3);assert.equal(row.target,21);assert.deepEqual(row.actors,before.actors);
  assert.match(await page.locator('#court').getAttribute('aria-label'),new RegExp(cities[id]));
  if(!lite){
   assert.deepEqual(row.timings.calls,before.timings.calls,'draw-call topology unchanged');assert.deepEqual(row.timings.triangles,before.timings.triangles,'triangle topology unchanged');
   row.courtProjectionDelta=sameCourt(row.court,before.court);
  }
  // User-visible pause/restart, then an authentic new serve on the selected venue.
  const matchId=row.matchId;await page.locator('#pause').click();await page.locator('#restart').click();await ready();assert.equal(await page.evaluate(()=>Arena.getVenue().id),id);assert.notEqual(await page.evaluate(()=>Arena.getSnapshot().matchId),matchId);
  if(lite)await page.locator('[data-mobile-shot="forehand"]').tap();else await page.keyboard.press('Space');
  await page.waitForFunction(()=>Arena.getSnapshot().phase==='flight');row.restartedServe=true;
  if(!lite){
   row.flight=await snapshot();await page.screenshot({path:path.join(evidence,id+'-rally.png')});
  }
  await page.locator('#pause').click();await page.locator('#quit').click();
  assert.equal(await page.evaluate(()=>Arena.getVenue().id),'centre');
  assert.deepEqual(await page.evaluate(()=>ArenaCareer.getState().cup),draw,'quit/restart must not advance cup');
  await nav('cup');await button('cup-reset');await button('cup-confirm');rows.push(row);
 }
 await nav('home');await button('start');const after=await capture(lite?'lite-quick-reset':'quick-reset');assert.equal(after.venue.id,'centre');assert.deepEqual(after.actors,before.actors);if(!lite)after.courtProjectionDelta=sameCourt(after.court,before.court);assert.deepEqual(after.timings.calls,before.timings.calls);assert.deepEqual(after.timings.triangles,before.timings.triangles);
 assert.deepEqual(errors,[]);const report={before,rows,after,errors};fs.writeFileSync(path.join(evidence,lite?'lite.json':'webgl.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
