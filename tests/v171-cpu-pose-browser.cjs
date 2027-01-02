/* Actual full-detail Android browser rig; compare exact visible pose and
   authoritative state with V170 on an identical seeded replay of input.
   A deliberately delayed RAF verifies bounded catch-up, not phone FPS. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..'));
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const fixture=`
window.cpuAudit=async()=>{
 const out={};
 for(const model of ['blender-male','blender-female','uploaded-female','mixamo']){
  Arena.openMenu();await Arena.setAthleteModel(model);Arena.startMatch({mode:'practice',drill:'tutorial',guided:false,target:21,difficulty:1,footwork:'assist',graphics:'high',broadcastIntro:'off',broadcastReplay:'off',seed:42});ArenaCareer.hide();
  const rows=[];
  let elapsed=0;
  const sample=()=>{const p=human,pose=Arena.getReplayVisual().actors[0];rows.push({root:pose.root,group:pose.group,bones:pose.bones,racket:pose.racketHand,footTargets:p.footTargets?.map(f=>[f.position.x,f.position.y,f.position.z,f.swing]),stroke:p.stroke,impact:p.pro.impact?.error??null,shuttle:shuttle.position.toArray(),point:points.slice(),phase});};
  for(let i=0;i<130;i++){const st=performance.now();advanceSimulation(1/60);elapsed+=performance.now()-st;if(i%10===0)sample();}
  for(const kind of ['smash','net']){beginStroke(human,kind,human.root.localToWorld(kind==='smash'?v(.48,2.36,-.45):v(.42,.86,-.57)),v(0,0,-1),v(0,0,-1));sample();for(let i=0;i<18;i++)advanceSimulation(1/60);sample();}
  out[model]={rows,elapsed};
 }
 return out;
};
window.catchupAudit=()=>{Arena.openMenu();Arena.startMatch({mode:'singles',target:7,difficulty:1,footwork:'assist',graphics:'high',broadcastIntro:'off',seed:42});ArenaCareer.hide();const initial=simulationTick;simulationAccumulator=0;const first=advanceSimulation(.1,true),debt=simulationAccumulator,rest=advanceSimulation(0,true),last=advanceSimulation(0,true);return {first,debt,rest,last,steps:simulationTick-initial,graphics:Arena.getGraphics()};};
`;
(async()=>{const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://x').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{const p=await browser.newPage({viewport:{width:393,height:780},hasTouch:true,isMobile:true,deviceScaleFactor:3,userAgent:'Mozilla/5.0 (Linux; Android 14; 23090RA98I) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=high');await p.waitForFunction(()=>window.cpuAudit&&window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready'&&!document.body.classList.contains('arena-booting'),null,{timeout:120000});
 const r=await p.evaluate(()=>cpuAudit());const catchup=await p.evaluate(()=>catchupAudit());assert.deepEqual(errors,[]);if(process.env.ARENA_BASELINE!=='1'){assert.ok(catchup.first>=1&&catchup.first<=3);assert.ok(catchup.debt>=.049&&catchup.debt<=.084);assert.equal(catchup.steps,6);assert.equal(catchup.graphics.mode,'high');assert.equal(catchup.graphics.detail,'full');}
 for(const [model,{rows,elapsed}] of Object.entries(r)){console.log(model,'fixed update CPU ms',elapsed.toFixed(1),'contacts',rows.filter(x=>x.impact!==null).map(x=>x.impact));assert.ok(rows.every(x=>x.impact===null||x.impact<.006));}
 const output=process.env.ARENA_REPORT||'/tmp/v171-pose-current.json';fs.writeFileSync(output,JSON.stringify({r,catchup}));
 if(process.env.ARENA_COMPARE){const prior=JSON.parse(fs.readFileSync(process.env.ARENA_COMPARE)).r;let max=0;function compare(a,b,key){if(typeof a==='number'&&typeof b==='number'){const d=Math.abs(a-b);max=Math.max(max,d);assert.ok(d<1e-5,key+': '+a+' != '+b);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),key);for(const k of Object.keys(a))compare(a[k],b[k],key+'.'+k);return;}assert.equal(a,b,key);}for(const m of Object.keys(r))compare(r[m].rows,prior[m].rows,m);console.log('V171 pose parity PASS, max numeric difference',max);}
 console.log('Full-detail CPU audit PASS',catchup.first,catchup.debt,catchup.steps);
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
