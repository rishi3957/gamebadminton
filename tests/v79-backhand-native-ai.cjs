/* Actual software-WebGL rival receives a controlled incoming clear.
 * Test-only initial actor positions and player launch isolate the receive;
 * the AI then moves, prepares, chooses its own attack and physically hits
 * via normal update() and Three.js contact IK. No AI stroke, contact,
 * score or outgoing path injection. Natural full-match AI covered separately. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v79-native-ai';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const srv=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');let body=fs.readFileSync(f);
   if(route==='/game.js'){const js=body.toString();assert.equal(js.split('requestAnimationFrame(tick)').length,3);
    body=js.replaceAll('requestAnimationFrame(tick)','void 0')+`
     window.v79Clock={step:()=>advanceSimulation(1/60),draw:()=>tick(last),
      start:(seed,depth,T)=>{Arena.startMatch({mode:'singles',target:7,difficulty:3,seed,assist:true,graphics:'low'});Arena.resetShotQA();window.v79Hit=null;human.x=0;human.z=2.5;cpu.x=0;cpu.z=-1.3;human.footTargets=cpu.footTargets=null;animatePlayer(human,1/60);animatePlayer(cpu,1/60);shuttle.position.set(0,2.24,2.1);launch(0,'clear',false,human,1,.58,{x:1.2,z:-depth,duration:T},'clear');},
      observe:e=>{if(e.serve||e.side!==1||e.stroke!=='backhandSmash')return;const f=flight,actor=players[e.slot],cross=netCrossing(f);window.v79Hit={...e,localX:(f.a.x-actor.x)*actor.side,height:f.a.y,angle:-Math.atan2(f.vy,Math.hypot(f.vx,f.vz))*180/Math.PI,net:cross?.p.y??null,landing:f.b.toArray(),legal:legalLanding(f),tick:simulationTick,energy:energyOf(actor)};},
      batch:n=>{for(let i=0;i<n&&!window.v79Hit&&phase==='flight';i++)advanceSimulation(1/60);return {hit:window.v79Hit,stats:Arena.getStats(),tick:simulationTick};}
     };Arena.on('shot',window.v79Clock.observe);`;
   }res.end(body);
  }catch(e){console.error(e);res.writeHead(404).end();}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await b.newPage({viewport:{width:1100,height:740},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
  await page.goto('http://127.0.0.1:'+srv.address().port+'/?shotqa=1&contactqa=1&timingqa=1&profile=1');
  await page.waitForFunction(()=>window.v79Clock&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true);
  let hit=null,used=null;
  for(const scenario of [[1,2.7,1.2],[2,2.7,1.2],[3,3.2,1.45],[7,4,1.8],[42,3.2,1.45]]){await page.evaluate(([seed,depth,T])=>v79Clock.start(seed,depth,T),scenario);
   const r=await page.evaluate(()=>v79Clock.batch(240));console.log('CONTROLLED FEED',scenario,r.tick,r.stats.phase,r.hit);
   if(r.hit){hit=r.hit;used=scenario;break;}
  }
  assert.ok(hit,'rival chose a high-left attack on the actual incoming feed');
  assert.equal(hit.slot,1);assert.ok(hit.localX<-.20&&hit.height>=1.65&&hit.legal&&hit.net>1.55&&hit.angle>=0&&hit.speed>0);
  const impact=await page.evaluate(()=>Arena.getContactQA()[1].impacts.at(-1));assert.equal(impact.stroke,'backhandSmash');assert.equal(impact.visualStroke,'rearBackhandSmash');assert.ok(impact.error<.006,'actual racket contact under 6mm: '+impact.error);
  await page.evaluate(()=>v79Clock.draw());await page.screenshot({path:path.join(out,'ai-contact.png')});
  const prep=await page.evaluate(()=>Arena.getShotQA().filter(r=>r.slot===1));
  await page.evaluate(()=>{for(let i=0;i<26;i++)v79Clock.step();v79Clock.draw()});
  const rows=await page.evaluate(()=>Arena.getShotQA().filter(r=>r.slot===1));
  await page.screenshot({path:path.join(out,'ai-recovery.png')});
  fs.writeFileSync(path.join(out,'pose-samples.json'),JSON.stringify(rows));
  const relevant=prep.filter(r=>r.tick>=hit.tick-30&&r.tick<=hit.tick&&(r.visualStroke==='rearBackhandSmash'||r.stroke==='backhandSmash'));
  const rightSwing=relevant.filter(r=>r.footTargets?.[1]?.swing).length;
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((n,x,i)=>n+x*b[i],0)/(Math.hypot(...a)*Math.hypot(...b)))))*180/Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),load=relevant.filter(r=>r.swingAge===0&&r.swingMode!=='contact');
  const elbow=load.map(r=>angle(sub(r.bones.RightUpperArm,r.bones.RightLowerArm),sub(r.bones.RightHand,r.bones.RightLowerArm)));
  const shoulder=load.map(r=>{const dx=r.bones.RightUpperArm[0]-r.bones.LeftUpperArm[0],dz=r.bones.RightUpperArm[2]-r.bones.LeftUpperArm[2];return Math.atan2(-dx*Math.sin(r.yaw)-dz*Math.cos(r.yaw),dx*Math.cos(r.yaw)-dz*Math.sin(r.yaw))*180/Math.PI;});
  const closestElbow=elbow.reduce((best,a)=>Math.abs(a-70)<Math.abs(best-70)?a:best,Infinity),turn=Math.max(...shoulder);
  const contact=prep.find(r=>r.tick===hit.tick&&r.swingMode==='contact'&&r.stroke==='backhandSmash');
  assert.ok(rightSwing>0&&contact?.footTargets?.[1]?.swing===false,'dominant foot swung and planted before actual hit');
  assert.ok(closestElbow>=50&&closestElbow<=90&&turn>=110&&turn<=130,'real compact elbow, positive leftward shoulder coil');
  const leftX=(j,r)=>(j[0]-r.root[0])*Math.cos(r.yaw)-(j[2]-r.root[1])*Math.sin(r.yaw);
  assert.ok(leftX(contact.bones.RightLowerArm,contact)<-.04&&leftX(contact.bones.RightHand,contact)<-.04,'right arm actually reaches non-racket side');
  assert.ok(Math.min(...shoulder)>-5,'no rightward load during backhand');
  assert.ok(impact.diagnostics?.face?.impulseProjection>.9,'actual racket face aligned to impact');
  const visible=rows.filter(r=>r.ribbon?.visible),face=impact.diagnostics.face;
  const oriented=face.normal.reduce((n,x,i)=>n+x*face.aim[i],0)>=0?1:-1;
  assert.ok(face.closed&&face.normal[1]*oriented<.025,'rival closed string face at actual impact');
  assert.ok(visible.length>=3&&visible.every(r=>r.whip.progress>=.35&&r.whip.progress<=.60&&r.ribbon.count<=11&&Math.hypot(...r.ribbon.head.map((n,i)=>n-r.ribbon.last[i]))<.009),'rival ribbon samples real head');

  const report={scenario:used,hit,biomechanics:{closestElbow,turn,rightSwing,ribbonSamples:visible.length},impact:{stroke:impact.stroke,visualStroke:impact.visualStroke,error:impact.error,face:impact.diagnostics?.face,nativeGrip:impact.diagnostics?.nativeGrip},prepSamples:relevant.length,rightSwingSamples:rightSwing,message:await page.evaluate(()=>Arena.getSnapshot().message)};
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));fs.writeFileSync(path.join(out,'pose-samples.json'),JSON.stringify(rows));
  console.log('V79 ACTUAL NATIVE AI BACKHAND PASS',JSON.stringify(report));assert.deepEqual(errors,[]);
 }finally{await b.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
