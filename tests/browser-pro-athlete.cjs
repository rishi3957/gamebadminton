/* Actual normal-mode WebGL player, physical keyboard input, marker and visible
 * rig tests. No automated access to other sites; serves the local game. */
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{let server,browser;try{
 server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname;const file=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}browser=await chromium.launch(launch);
 const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text());});
 const shotImage=async(tag)=>{if(process.env.ARENA_ARTIFACTS){fs.mkdirSync(process.env.ARENA_ARTIFACTS,{recursive:true});await page.screenshot({path:path.join(process.env.ARENA_ARTIFACTS,tag+'.png')});}};
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:45000});await page.waitForFunction(()=>!!window.ArenaCareer);
 await page.locator('[data-pref="mode"]').selectOption(process.env.ARENA_MODE||'singles');await page.locator('[data-pref="target"]').selectOption(process.env.ARENA_TARGET||'7');await page.locator('[data-pref="difficulty"]').selectOption('1');await page.locator('[data-pref="footwork"]').selectOption('manual');await page.locator('.ac-primary[data-action="start"]').click();await page.waitForFunction(()=>Arena.getSnapshot().phase==='ready');await shotImage('ready');
 let held=new Set(),serve='',serveAt=0,shot='',seen='',start=Date.now(),moves=0,colors=new Set(),clips=new Set(),contactErrors=[],frames=0,lastContact='',heightBounds=[Infinity,-Infinity],intentionalMiss=false;
 const setKeys=async(keys)=>{for(const k of held)if(!keys.includes(k)){await page.keyboard.up(k);held.delete(k);}for(const k of keys)if(!held.has(k)){await page.keyboard.down(k);held.add(k);}};
 while(Date.now()-start<(process.env.ARENA_TARGET==='21'?720000:420000)){
  const {s,vis}=await page.evaluate(()=>({s:Arena.getSnapshot(),vis:Arena.getVisualStats()[0]})),a=s.actors[0],sum=s.points[0]+s.points[1];frames++;
  if(s.points.join(':')!==seen){seen=s.points.join(':');console.log('PRO score',seen);}
  assert(vis&&vis.head.every(Number.isFinite)&&vis.feet.flat().every(Number.isFinite),'finite visible model');heightBounds=[Math.min(heightBounds[0],vis.head[1]-vis.hips[1]),Math.max(heightBounds[1],vis.head[1]-vis.hips[1])];
  if(vis.impact&&String(vis.impact.seq)!==lastContact){const impact=vis.impact;lastContact=String(impact.seq);const error=Math.hypot(...impact.racket.map((x,i)=>x-impact.target[i]));assert.equal(impact.age,0,'local impact measured at launch, not follow-through');assert.ok(Math.abs(error-impact.error)<1e-8);contactErrors.push(error);clips.add(impact.stroke);if(contactErrors.length<=3||error>.18){if(error>.18)console.log('CONTACT MISS',impact);await shotImage('contact-'+contactErrors.length);}}
  if(s.phase==='result')break;
  if(s.phase==='ready'&&s.serverSlot===0&&(serve!==String(sum)||Date.now()-serveAt>1800)){serve=String(sum);serveAt=Date.now();await setKeys([]);await page.keyboard.press(sum%2?'q':'Space');}
  let keys=[];
  if(s.phase==='flight'&&s.flightFrom===1&&s.receiverSlot===0&&s.marker.visible){const state=s.marker.state;if(!colors.has(state)){colors.add(state);console.log('MARKER',state,s.marker.color);await shotImage('marker-'+state);}
   const dx=s.marker.x-a.x,dz=s.marker.z-a.z,dist=Math.hypot(dx,dz);if(Math.abs(dx)>.18)keys.push(dx>0?'d':'a');if(Math.abs(dz)>.18)keys.push(dz>0?'s':'w');if(dist>1.15&&keys.length&&a.energy>35)keys.push('Shift');if(keys.length)moves++;
   const token=sum+':'+s.rally;if(!colors.has('hit')&&state!=='hit'&&sum<4){/* Observe an unqueued, physically valid contact window. */}else if(shot!==token&&s.rally<Number(process.env.ARENA_MAX_RALLY||100)&&(state==='hit'||dist<.62&&state==='reach')){shot=token;await setKeys([]);await page.keyboard.press(colors.has('hit')?['k','q','6','5','f'][sum%5]:'q');keys=[];}
  }
  await setKeys(keys);await page.waitForTimeout(25);
 }
 await setKeys([]);const res=await page.evaluate(()=>({stats:Arena.getStats(),graphics:Arena.getGraphics(),fps:document.querySelector('#fps').textContent,resultVisible:!document.querySelector('#result').classList.contains('hidden')}));await shotImage('result');
 console.log('PRO NORMAL ACTUAL QA',JSON.stringify({...res,moves,frames,colors:[...colors],clips:[...clips],contactErrors,heightBounds}));assert.equal(res.stats.phase,'result');assert.ok(res.resultVisible);assert.ok(res.stats.totalHits>0);assert.ok(moves>0);assert.ok(colors.has('move')&&colors.has('hit'),'both move and hit marker reached');assert.ok(contactErrors.length>2&&contactErrors.every(e=>Number.isFinite(e)&&e<.18));assert.deepEqual(errors,[]);
 }finally{await browser?.close();server?.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
