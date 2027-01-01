const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const srv=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=high&profile=1');await p.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready'&&window.ArenaCareer&&document.querySelector('#arena-career')?.hidden===false&&!document.body.classList.contains('arena-booting'),null,{timeout:90000});
  assert.ok(await p.evaluate(()=>Arena.getGraphics().webgl));
  await p.waitForTimeout(3600);const first=await p.evaluate(()=>Arena.getRuntimeStatus());await p.waitForTimeout(1400);const second=await p.evaluate(()=>Arena.getRuntimeStatus());
  assert.ok(second.frames>first.frames+5);assert.equal(second.presentedFrames,first.presentedFrames,'opaque menu must not paint hidden court continuously');
  const preview=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=180;c.height=220;return Arena.drawAvatarPreview(c)&&c.getContext('2d').getImageData(0,0,180,220).data.some(x=>x!==0)});assert(preview,'separate live 3D avatar still renders');
  await p.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,footwork:'assist',graphics:'high',broadcastIntro:'off'});ArenaCareer.hide()});await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
  await p.waitForFunction(n=>Arena.getRuntimeStatus().presentedFrames>n+3,second.presentedFrames,{timeout:30000});const active=await p.evaluate(()=>({r:Arena.getRuntimeStatus(),g:Arena.getGraphics()}));assert.equal(active.g.mode,'high');assert.equal(active.r.contextLosses,0);assert.equal(active.r.recovering,false);
  assert.deepEqual(errors,[]);console.log('V158 covered menu GPU idle, native Locker render, High match resume PASS',JSON.stringify({idleFrames:second.frames-first.frames,idleCourtDraws:second.presentedFrames-first.presentedFrames,matchCourtDraws:active.r.presentedFrames-second.presentedFrames}));
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
