/* Exercise actual match intro renderer across every Locker selection. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v120-smooth-walkout';fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));});
const span=a=>Math.max(...a)-Math.min(...a),depth=(a,hand)=>(a[hand][0]-a.root[0])*-Math.sin(a.yaw)+(a[hand][2]-a.root[2])*-Math.cos(a.yaw);
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{
 const p=await browser.newPage({viewport:{width:900,height:600}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(/Match walk-out render failed/.test(e.text()))errors.push(e.text());});await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=low');await p.waitForFunction(()=>window.ArenaIntro&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});
 for(const model of (process.env.ARENA_MODELS||'male,female,court-male,court-female,procedural,mixamo,uploaded-female,uploaded-male').split(',')){
  await p.evaluate(async model=>{Arena.openMenu();if(!await Arena.setAthleteModel(model))throw Error('load '+model);window.armQA=null;const draw=Arena.renderMatchIntro;Arena.renderMatchIntro=function(c,t){Arena.renderMatchIntro=draw;const before=Arena.getSnapshot(),pose=JSON.stringify(Arena.getReplayVisual()),frames=[];for(const sec of [0,.22,.34,.46,.58,.70,.82,.94,1.06,1.18,2.10,2.90,3.10,3.40,3.70,4.00,4.10,4.40,4.70,4.90,5.70,7.30,10.05]){const r=draw(c,sec);if(!r)throw Error('intro draw '+sec);frames.push({sec,r,png:[.22,.34,.46,.58,.70,.82,.94,1.06,3.10,4.00].includes(sec)?c.toDataURL():null});}armQA={before,after:Arena.getSnapshot(),samePose:JSON.stringify(Arena.getReplayVisual())===pose,frames};return draw(c,t);};Arena.startMatch({mode:'singles',target:7,graphics:'low',broadcastIntro:'on'});},model);
  await p.waitForFunction(()=>window.armQA!==null,null,{timeout:90000});const a=await p.evaluate(()=>armQA);assert.ok(a.samePose);assert.equal(a.before.tick,a.after.tick);assert.deepEqual(a.before.points,a.after.points);
  for(const f of a.frames)if(f.png)fs.writeFileSync(path.join(out,model+'-'+f.sec+'.png'),Buffer.from(f.png.split(',')[1],'base64'));
  for(let i=0;i<2;i++){
  const entrances=a.frames.filter(f=>f.sec<=5.7).map(f=>({sec:f.sec,legs:f.r.actors[i].legs}));
  const supporting=entrances.flatMap(f=>f.legs.filter(l=>l.support).map(l=>l.knee));
  const best=entrances.map(f=>Math.min(...f.legs.filter(l=>l.support).map(l=>l.knee)));
  const swing=entrances.flatMap(f=>f.legs.filter(l=>!l.support).map(l=>l.knee)),pitch=entrances.flatMap(f=>f.legs.map(l=>l.pitch));
  console.log('KNEES',model,i,JSON.stringify({best,supporting,swing,pitch}));
  assert(span(best)>8&&best.every(n=>n>=7&&n<=34),model+' varying soft support '+JSON.stringify(entrances));
  assert(supporting.every(n=>n<=48),model+' no deep supporting bend '+JSON.stringify(entrances));
  assert(Math.max(...swing)>=30&&Math.max(...swing)<=65&&span(swing)>15,model+' natural swing knee '+JSON.stringify(entrances));
  assert(Math.min(...pitch)<-.10&&Math.max(...pitch)>.18,model+' heel/toe roll');
  const all=entrances.flatMap(f=>f.legs),hinges=all.map(l=>l.hinge),kneeFacing=all.map(l=>l.facing),widths=entrances.map(({legs:[l,r]})=>(r.foot[0]-l.foot[0])*Math.cos(l.heading)-(r.foot[2]-l.foot[2])*Math.sin(l.heading));
  const soles=all.filter(l=>l.support&&l.sole!==null).map(l=>l.sole);
  assert(Math.min(...hinges)>.985,model+' knee hinge twist: '+Math.min(...hinges));
  assert(Math.min(...kneeFacing)>.78,model+' knee tracks foot heading: '+Math.min(...kneeFacing));
  assert(Math.min(...widths)>.19,model+' ankles cross/stance collapse: '+Math.min(...widths));
  for(let j=0;j<2;j++){const batch=entrances.map(f=>f.legs[j]);assert(span(batch.map(l=>l.upper))<1e-5&&span(batch.map(l=>l.lower))<1e-5,model+' original limb lengths');}
  assert(soles.every(y=>y>=-.025&&y<=.05),model+' grounded support sole: '+JSON.stringify(soles));
  console.log('LEG ALIGNMENT',model,i,JSON.stringify({minHinge:Math.min(...hinges),minKneeFacing:Math.min(...kneeFacing),minWidth:Math.min(...widths),soleRange:soles.length?[Math.min(...soles),Math.max(...soles)]:null}));
  const samples=a.frames.filter(f=>f.sec>=2.9&&f.sec<=4.9).map(f=>f.r.actors[i]),left=samples.map(s=>depth(s,'leftHand')),right=samples.map(s=>depth(s,'rightHand')),cov=left.reduce((n,x,j)=>n+(x-left.reduce((s,v)=>s+v,0)/left.length)*(right[j]-right.reduce((s,v)=>s+v,0)/right.length),0);assert.ok(span(left)>.16&&span(right)>.16,model+' both arms move '+JSON.stringify({left,right}));assert.ok(cov<0,model+' opposing arms');assert.ok(samples.every(s=>s.racketTip[1]>.12),model+' racket above floor');console.log(model,i,JSON.stringify({leftSpan:span(left),rightSpan:span(right),cov}));}
  const skip=p.locator('.arena-walkout [data-bc-skip]');if(await skip.isVisible())await skip.click({timeout:10000}).catch(()=>{});await p.waitForFunction(()=>!Arena.getBroadcastLock()&&!Arena.isPaused(),null,{timeout:30000});assert.equal(await p.evaluate(()=>Arena.getStats().phase),'ready');
 }
 assert.deepEqual(errors,[]);console.log('V120 smooth aligned real walkout PASS');
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
