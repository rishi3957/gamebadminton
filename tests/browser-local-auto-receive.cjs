/* Real WebGL local normal Auto, no movement commands or fixture positions.
 * Optional V56 checkout for before/after. Input is ordinary keyboard/DOM
 * button or native mobile CDP tap; hit must occur through real contact. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=process.env.ARENA_BASELINE?path.resolve(process.env.ARENA_BASELINE):null,out=process.env.ARENA_ARTIFACTS||'/tmp/arena-auto-receive';
const roots={candidate:root,...(base?{baseline:base}:{})};
const cases=[{difficulty:2,seed:5,target:1,side:'left'},{difficulty:2,seed:2,target:3,side:'right'},{difficulty:3,seed:3,target:1,side:'left'},{difficulty:3,seed:4,target:1,side:'right'}];
(async()=>{fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const a=new URL(req.url,'http://localhost').pathname.split('/').filter(Boolean),r=roots[a.shift()],f=r&&path.resolve(r,a.join('/')||'index.html');if(!r||!f.startsWith(r+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{return res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']};if(process.env.ARENA_CHROMIUM)launch.executablePath=process.env.ARENA_CHROMIUM;const browser=await chromium.launch(launch);
try{for(const [name] of Object.entries(roots)){
 const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/'+name+'/?timingqa=1&profile=1');await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:60000});
 for(const c of cases){
  const result=await p.evaluate(async c=>{Arena.startMatch({mode:'singles',target:21,difficulty:c.difficulty,footwork:'auto',camera:'action',graphics:'low',seed:c.seed});
   const shotEvents=[],off=Arena.on('shot',e=>shotEvents.push(e));document.querySelector('#serve').click();
   let token='',r=[],record=false,done=false,start=performance.now(),hit=null;
   try{while(performance.now()-start<30000){
    const s=Arena.getSnapshot(),qa=Arena.getTimingQA().current,actor=s.actors[0],d=Math.hypot(s.marker.x-actor.x,s.marker.z-actor.z);
    if(s.phase==='flight'&&s.flightFrom===1&&s.rally===c.target){record=true;r.push({tick:s.tick,marker:s.marker,root:[actor.x,actor.z],energy:s.stamina,ball:s.shuttle.position,remaining:qa?.delta,eligible:qa?.eligible,d,callout:s.message});}
    if(record&&(s.phase==='point'||s.flightFrom===0&&s.rally>c.target)){done=true;hit={phase:s.phase,from:s.flightFrom,rally:s.rally,points:s.points,callout:s.message,grade:Arena.getTimingQA().last};break;}
    if(s.phase==='flight'&&s.flightFrom===1&&s.receiverSlot===0&&s.marker.state!=='out'&&qa?.delta>=-.12&&token!==String(s.rally)){token=String(s.rally);document.querySelector('[data-shot=clear]').click();}
    if(s.phase==='point'&&!record)break;
    await new Promise(requestAnimationFrame);
   }}finally{off();}
   return {rows:r,done,hit,shotEvents,assisted:document.querySelector('#assist').getAttribute('aria-pressed')};
  },c);
  const success=result.hit?.from===0&&result.hit?.rally>c.target,report={name,...c,success,marker:result.rows[0]?.marker,first:result.rows[0],last:result.rows.at(-1),minDist:Math.min(...result.rows.map(x=>x.d)),grade:result.hit?.grade,callout:result.hit?.callout,hit:result.hit,shot:result.shotEvents.at(-1),frames:result.rows.length,assisted:result.assisted};console.log('NATIVE AUTO',JSON.stringify(report));
  fs.writeFileSync(path.join(out,name+'-'+c.difficulty+'-'+c.side+'.json'),JSON.stringify(result));await p.screenshot({path:path.join(out,name+'-'+c.difficulty+'-'+c.side+'.png')});
  assert.ok(result.done&&result.rows.length>1&&result.assisted==='true','real Auto incoming flight observed');
  if(name==='candidate'){assert.ok(success,'actual Auto wide return '+JSON.stringify(c));assert.ok(result.hit.grade.markerDistance<=.60+1e-8&&result.hit.grade.contactDelta>=-.16-1e-8&&result.hit.grade.contactDelta<=.24+1e-8,'unchanged exact real contact gates');}
 }
 assert.deepEqual(errors,[]);await p.close();}
}finally{await browser.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
