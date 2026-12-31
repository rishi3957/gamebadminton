/* Exercise actual match intro renderer across every Locker selection. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v122-gait-baseline';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));});
const denseTimes=process.env.ARENA_TIMES?.split(',').map(Number)??[...Array.from({length:35},(_,i)=>i*.045),...Array.from({length:9},(_,i)=>1.55+i*.05),...Array.from({length:11},(_,i)=>2.18+i*.05),...Array.from({length:10},(_,i)=>5.20+i*.05),...Array.from({length:10},(_,i)=>5.90+i*.05),7.1,7.35,7.60,7.85,...Array.from({length:10},(_,i)=>8.40+i*.05),9.20,10.05];
const span=a=>Math.max(...a)-Math.min(...a),depth=(a,hand)=>(a[hand][0]-a.root[0])*-Math.sin(a.yaw)+(a[hand][2]-a.root[2])*-Math.cos(a.yaw);
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{
 const p=await browser.newPage({viewport:{width:900,height:600}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(/Match walk-out render failed/.test(e.text()))errors.push(e.text());});await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=low');await p.waitForFunction(()=>window.ArenaIntro&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});
 for(const model of (process.env.ARENA_MODELS||'male,female,court-male,court-female,procedural,mixamo,uploaded-female,uploaded-male').split(',')){
  await p.evaluate(async ({model,denseTimes})=>{Arena.openMenu();if(!await Arena.setAthleteModel(model))throw Error('load '+model);window.armQA=null;const draw=Arena.renderMatchIntro;Arena.renderMatchIntro=function(c,t){Arena.renderMatchIntro=draw;c.width=540;c.height=304;const before=Arena.getSnapshot(),pose=JSON.stringify(Arena.getReplayVisual()),frames=[];for(const sec of denseTimes){const r=draw(c,sec);if(!r)throw Error('intro draw '+sec);frames.push({sec,r,png:c.toDataURL()});}armQA={before,after:Arena.getSnapshot(),samePose:JSON.stringify(Arena.getReplayVisual())===pose,frames};return draw(c,t);};Arena.startMatch({mode:'singles',target:7,graphics:'low',broadcastIntro:'on'});},{model,denseTimes});
  await p.waitForFunction(()=>window.armQA!==null,null,{timeout:90000});const a=await p.evaluate(()=>armQA);assert.ok(a.samePose);assert.equal(a.before.tick,a.after.tick);assert.deepEqual(a.before.points,a.after.points);
  for(const f of a.frames)if(f.png)fs.writeFileSync(path.join(out,model+'-'+f.sec.toFixed(3)+'.png'),Buffer.from(f.png.split(',')[1],'base64'));
  fs.writeFileSync(path.join(out,model+'-metrics.json'),JSON.stringify(a.frames.map(f=>({sec:f.sec,r:f.r}))));
  for(let slot=0;slot<2;slot++){
   const frames=a.frames.filter(f=>f.sec<9.74),rows=frames.flatMap(f=>f.r.actors[slot].legs);
   assert(rows.every(l=>l.hinge>.985&&l.facing>.75&&l.knee>=7&&l.knee<68),model+' anatomical motion');
   assert(rows.filter(l=>l.support).every(l=>l.sole>=-.025&&l.sole<=.045),model+' planted sole');
   for(let j=0;j<2;j++){const ls=frames.map(f=>f.r.actors[slot].legs[j]);assert(span(ls.map(l=>l.upper))<1e-5&&span(ls.map(l=>l.lower))<1e-5,model+' preserved original segment lengths');}
   let slip=0,hipSpeed=0,minWidth=Infinity;
   for(let i=0;i<frames.length;i++){
    const x=frames[i],l=x.r.actors[slot].legs;
    minWidth=Math.min(minWidth,Math.hypot(l[0].foot[0]-l[1].foot[0],l[0].foot[2]-l[1].foot[2]));
    if(i===0)continue;const prev=frames[i-1],dt=x.sec-prev.sec;if(dt>.061||dt<=0)continue;const b=prev.r.actors[slot].legs;
    for(let j=0;j<2;j++)if(l[j].support&&b[j].support)slip=Math.max(slip,Math.hypot(l[j].foot[0]-b[j].foot[0],l[j].foot[2]-b[j].foot[2])/dt);
    hipSpeed=Math.max(hipSpeed,Math.abs((l[0].hip[1]+l[1].hip[1]-b[0].hip[1]-b[1].hip[1])*.5)/dt);
   }
   assert(minWidth>.18,model+' no crossed shoes in turns or travel: '+minWidth);
   assert(slip<.075,model+' actual planted-foot drift too high: '+slip);
   assert(hipSpeed<.80,model+' sudden pelvis jump: '+hipSpeed);
   console.log('V122 MOTION',model,slot,{minWidth,slip,hipSpeed});
  }
  const tap=a.frames.find(f=>Math.abs(f.sec-5.70)<.001);
  if(tap){const [l,r]=tap.r.actors;assert(Math.hypot(...l.racketTip.map((v,i)=>v-r.racketTip[i]))<.18,'racket salute retained');}

  const skip=p.locator('.arena-walkout [data-bc-skip]');if(await skip.isVisible())await skip.click({timeout:10000}).catch(()=>{});await p.waitForFunction(()=>!Arena.getBroadcastLock()&&!Arena.isPaused(),null,{timeout:30000});assert.equal(await p.evaluate(()=>Arena.getStats().phase),'ready');
 }
 assert.deepEqual(errors,[]);console.log('DENSE GAIT CAPTURE PASS');
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
