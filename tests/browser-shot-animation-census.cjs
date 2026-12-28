/* Actual input-driven WebGL shot census. The query-only audit captures actual
 * fixed-pose samples, never injecting a hit or altering simulation timing.
 * A failed/missing shot is reported, not replaced by a synthetic contact. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),output=process.env.ARENA_ARTIFACTS??'/tmp/arena-shot-census';
const cases=[
 ['shortServe','serve','q'],['flickServe','serve','Space'],
 ['clear','smash',null,1],['smash','smash','5'],['drop','smash','1'],
 ['drive','defense','3'],['net','net','2'],['forehand','defense','4'],
 ['backhand','smash','6'],['backhandSmash','smash','bhSmash'],['backhandDrop','smash','bhDrop'],
 ['jumpSmash','smash','jumpSmash'],['lungeNet','net','c'],['diveNet','net','z'],
 ['forehandLift','net','4',0,'forehand'],['backhandLift','net','6',0,'backhand']
];
const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i])),local=(p,r)=>{const x=p[0]-r.root[0],z=p[2]-r.root[1];return [x*Math.cos(r.yaw)-z*Math.sin(r.yaw),p[1],-x*Math.sin(r.yaw)-z*Math.cos(r.yaw)];};
const hand=r=>local(r.bones.RightHand,r),racket=r=>local(r.racket,r),angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((s,n,i)=>s+n*b[i],0)/(Math.hypot(...a)*Math.hypot(...b)))))*180/Math.PI;
function describe(rows,hit){const prep=[];for(let i=rows.indexOf(hit)-1;i>=0;i--){const r=rows[i];if(r.preview===hit.stroke&&r.swing<=0)prep.unshift(r);else if(prep.length)break;}const post=rows.slice(rows.indexOf(hit)).filter(r=>r.stroke===hit.stroke&&r.swingMode==='contact'&&r.impact?.seq===hit.impact.seq),recover=rows.slice(rows.indexOf(hit)).find(r=>r.swing<=0&&!r.reach);
 const clean=[...prep,...post],shoulderYaw=r=>{const right=local(r.bones.RightUpperArm,r),left=local(r.bones.LeftUpperArm,r);return Math.atan2(right[2]-left[2],right[0]-left[0])*180/Math.PI;},maxHandGap=Math.max(0,...clean.slice(1).map((r,i)=>distance(hand(r),hand(clean[i])))),maxRacketGap=Math.max(0,...clean.slice(1).map((r,i)=>distance(racket(r),racket(clean[i])))),elbow=angle(hit.bones.RightUpperArm.map((x,i)=>x-hit.bones.RightLowerArm[i]),hit.bones.RightHand.map((x,i)=>x-hit.bones.RightLowerArm[i]));
 return {prep,post,recover,metrics:{prepSamples:prep.length,postSamples:post.length,contactError:hit.impact.error,contactHeight:hit.contact[1],postDuration:post.at(-1)?.swingAge??0,contactElbowAngle:elbow,feetMin:Math.min(...clean.flatMap(r=>[r.bones.LeftFoot[1],r.bones.RightFoot[1]])),maxHandGap,maxRacketGap,prepToImpact:prep.length?distance(hand(prep.at(-1)),hand(hit)):null,prepToImpactRacket:prep.length?distance(racket(prep.at(-1)),racket(hit)):null,visualStroke:hit.visualStroke??hit.stroke,prepVisualStrokes:[...new Set(prep.map(r=>r.visualStroke??r.preview))],prepShoulderYawMax:Math.max(0,...prep.map(r=>Math.abs(shoulderYaw(r)))),impactShoulderYaw:shoulderYaw(hit),contactToFirstPost:post[1]?distance(hand(hit),hand(post[1])):null,contactRacket:hit.racket,contactHand:hit.bones.RightHand,recovered:!!recover}};
}
(async()=>{const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))}catch{res.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu')}const browser=await chromium.launch(launch);
try{const p=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1}),errors=[],results=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});await p.goto('http://127.0.0.1:'+server.address().port+'/?shotqa=1&contactqa=1');await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:45000});fs.mkdirSync(output,{recursive:true});const selected=process.env.ARENA_SHOTS?.split(',');
 for(const [name,drill,key,slot=0,physical=name] of cases){if(selected&&!selected.includes(name))continue;
  console.log('START',name);await p.evaluate(({drill})=>{Arena.resetShotQA();window.events=[];window.off?.();window.off=Arena.on('shot',e=>events.push(e));Arena.startMatch({mode:drill==='serve'?'singles':'practice',drill,assist:true,graphics:'low',seed:42,difficulty:0,target:7,camera:'action'});},{drill});
  let holding=false,seq=null,attempt=-1,deadline=Date.now()+45000;
  const press=async()=>{if(key==='bhSmash'||key==='bhDrop'){const bb=await p.locator('canvas').first().boundingBox();await p.mouse.move(bb.x+bb.width*.48,bb.y+bb.height*.42);await p.mouse.down({button:'left'});await p.keyboard.press(key==='bhSmash'?'Space':'q');}else if(key==='jumpSmash'){await p.keyboard.press('Space');await p.keyboard.down('5');}else await p.keyboard.down(key);};
  const release=async()=>{if(key==='bhSmash'||key==='bhDrop')await p.mouse.up({button:'left'});else await p.keyboard.up(key==='jumpSmash'?'5':key);};
  if(drill==='serve'){await p.waitForFunction(()=>Arena.getStats().phase==='ready');await p.waitForTimeout(150);await p.keyboard.press(key);}
  while(Date.now()<deadline){const {s,g,v,events}=await p.evaluate(()=>({s:Arena.getSnapshot(),g:Arena.getStats(),v:Arena.getVisualStats(),events:window.events}));const a=s.actors[slot],vis=v[slot];
   if(events.some(e=>e.stroke===physical&&e.side===slot)&&a.stroke===physical&&a.swingMode==='contact'&&vis.impact?.stroke===physical&&(physical===name||vis.impact?.visualStroke===name)){seq=vis.impact.seq;break;}
   if(drill!=='serve'&&slot===0&&key&&s.phase==='flight'&&s.flightFrom===1&&s.receiverSlot===0){
    if(['c','z'].includes(key)){if(attempt!==g.practiceFeeds&&['hit','late'].includes(s.marker.state)){attempt=g.practiceFeeds;await p.keyboard.press(key);}}
    else if(key==='jumpSmash'){if(attempt!==g.practiceFeeds&&['reach','hit'].includes(s.marker.state)){attempt=g.practiceFeeds;await press();holding=true;}if(holding&&(name.endsWith('Lift')?s.marker.state==='late':['hit','late'].includes(s.marker.state))){await release();holding=false;}}
    else if(attempt!==g.practiceFeeds&&['wait','move','reach','hit'].includes(s.marker.state)){attempt=g.practiceFeeds;await press();holding=true;}
    if(holding&&(name.endsWith('Lift')?s.marker.state==='late':['hit','late'].includes(s.marker.state))){await release();holding=false;}
   } else if(holding){await release();holding=false;}
   await p.waitForTimeout(20);
  }
  if(holding)await release();
  if(seq===null){results.push({name,missing:true});console.log('MISSING',name,await p.evaluate(()=>({events:window.events,stats:Arena.getStats()})));continue;}
  await p.waitForFunction(({slot,seq})=>{const v=Arena.getVisualStats()[slot];return v.swing<=0||v.impact?.seq!==seq;},{slot,seq},{timeout:12000}).catch(()=>{});
  if(!await p.evaluate(()=>Arena.isPaused()))await p.locator('#pause').click();await p.waitForFunction(()=>Arena.isPaused());
  const rows=(await p.evaluate(()=>Arena.getShotQA())).filter(r=>r.slot===slot),hit=rows.find(r=>r.stroke===physical&&r.impact?.seq===seq&&r.swingMode==='contact'&&r.swingAge===0);
  if(!hit){results.push({name,missing:true,reason:'actual impact row absent'});console.log('MISSING POSE',name);continue;}
  const {prep,post,recover,metrics}=describe(rows,hit),stages=[['prep',prep[Math.floor(prep.length*.60)]],['last-prep',prep.at(-1)],['impact',hit],['follow',post[Math.floor(post.length*.30)]],['finish',post[Math.floor(post.length*.70)]],['recover',recover]].filter(([,r])=>r?.pose);
  const imgs=await p.evaluate(stages=>stages.map(([label,r])=>{const c=document.createElement('canvas');c.width=960;c.height=640;if(!Arena.renderReplayVisual(c,r.pose,null,0,'courtside'))throw Error('Replay capture failed');return {label,image:c.toDataURL('image/png')};}),stages);
  for(const img of imgs)fs.writeFileSync(path.join(output,name+'-'+img.label+'.png'),Buffer.from(img.image.split(',')[1],'base64'));
  fs.writeFileSync(path.join(output,name+'-samples.json'),JSON.stringify({name,slot,metrics,prep:prep.map(({pose,...r})=>r),post:post.map(({pose,...r})=>r),recover:recover?(({pose,...r})=>r)(recover):null}));results.push({name,...metrics});console.log('SHOT AUDIT',JSON.stringify(results.at(-1)));
 }
 fs.writeFileSync(path.join(output,'summary.json'),JSON.stringify(results,null,2));console.log('SHOT CENSUS',JSON.stringify(results));assert.deepEqual(errors,[]);assert.ok(results.every(r=>!r.missing),'Missing actual shot coverage is not a pass');assert.ok(results.every(r=>r.contactError<.18&&r.postSamples>=3&&r.feetMin>.02),'Actual contact, recovery and floor sanity');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
