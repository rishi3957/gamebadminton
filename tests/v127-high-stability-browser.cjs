/* Native WebGL regression of High shadow coherence and needless viewport
 * reallocations. Deterministic simulation stepping; no fake renderer or
 * changed match rules. ARENA_BASELINE=1 reproduces the V126 behavior. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),baseline=process.env.ARENA_BASELINE==='1',mobile=process.env.ARENA_MOBILE==='1';
const inject=`
window.highStep=(n,now)=>{
 for(let i=0;i<n;i++)advanceSimulation(1/60);
 updateCamera(1/60);paintAthleteShadows(now);
 const dirty=renderer.shadowMap.needsUpdate;
 renderer.render(scene,camera);renderer.getContext().finish();
 return {dirty,consumed:!renderer.shadowMap.needsUpdate,phase,simTick:simulationTick,positions:players.map(p=>p.root.position.toArray()),lighting:Arena.getLightingProfile(),shadows:Arena.getGroundShadowProfile(),calls:renderer.info.render.calls};
};
window.highResizeProbe=()=>{
 let calls=0;const orig=renderer.setSize,buffer=renderer.setDrawingBufferSize;renderer.setSize=function(...args){calls++;return orig.apply(this,args)};renderer.setDrawingBufferSize=function(...args){calls++;return buffer.apply(this,args)};
 const before=camera.position.toArray();
 try{for(let i=0;i<5;i++)resize();return {calls,before,after:camera.position.toArray()};}finally{renderer.setSize=orig;renderer.setDrawingBufferSize=buffer;}
};
`;
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{
  let data=baseline&&['/game.js','/assets/player-ground-shadow.js'].includes(route)?cp.execFileSync('git',['show','3a351fa:'+route.slice(1)],{cwd:root}):fs.readFileSync(f);
  if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+inject;
  res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(data);
 }catch(e){res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
 const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:760,height:480},deviceScaleFactor:2,isMobile:mobile,hasTouch:mobile}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+srv.address().port+'/?profile=1&quality=high');
 await page.waitForFunction(()=>window.ArenaCareer&&window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
 for(const mode of ['singles','doubles']){
  await page.evaluate(mode=>{Arena.openMenu();Arena.startMatch({mode,target:7,footwork:'manual',difficulty:0,graphics:'high',seed:31,broadcastIntro:'off'});ArenaCareer.hide()},mode);
  const now=mode==='singles'?1000:2000;await page.evaluate(n=>highStep(1,n),now);
  await page.keyboard.press('Space');await page.keyboard.down('d');
  const rows=[];for(let i=0;i<5;i++)rows.push(await page.evaluate(n=>highStep(4,n),now+100+i*16));await page.keyboard.up('d');
  assert.ok(Math.abs(rows[0].positions[0][0]-rows.at(-1).positions[0][0])>.05,'actual movement during the serve flight');
  assert.ok(rows.every(r=>r.phase==='flight'),'actual serve flight');
  assert.ok(rows.every((r,i)=>!i||r.simTick>rows[i-1].simTick));
  assert.ok(rows.every(r=>r.lighting.physical&&r.lighting.reflection&&r.lighting.normal));
  assert.equal(rows[0].shadows.filter(s=>s.visible).length,mode==='singles'?2:4);
  const updates=rows.map(r=>r.dirty);
  if(baseline)assert.ok(updates.includes(false),'V126 skips poses');
  else{assert.ok(updates.every(Boolean),'all rendered poses have freshly updated depth map');assert.ok(rows.every(r=>r.consumed));assert.ok(rows.every(r=>r.shadows.filter(s=>s.visible).every(s=>s.stats.contactOnly)));assert.equal(rows[0].lighting.map[0],mobile?768:1024);}
  const resize=await page.evaluate(()=>highResizeProbe());
  assert.equal(resize.calls,baseline?5:0);
  if(!baseline)assert.deepEqual(resize.before,resize.after);
  console.log('HIGH RALLY',mode,JSON.stringify({baseline,updates,resize,phase:rows.at(-1).phase,finalTick:rows.at(-1).simTick,shadowMap:rows[0].lighting.map,calls:rows[0].calls}));
 }
 if(!mobile){await page.setViewportSize({width:1440,height:900});
 await page.waitForFunction(()=>Arena.getGraphics().cssWidth>=1400);
 await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
 await page.waitForFunction(()=>{const g=Arena.getGraphics(),c=document.querySelector('#court');return Math.abs(g.backingWidth-c.clientWidth*g.scale)<2&&Math.abs(g.backingHeight-c.clientHeight*g.scale)<2&&c.clientWidth>=1400;});
 const g=await page.evaluate(()=>Arena.getGraphics());
 const pixels=g.backingWidth*g.backingHeight;
 if(!baseline)assert.ok(pixels<=2500000&&pixels>2400000&&g.scale<2&&g.detail==='full'&&g.mode==='high');
 else assert.ok(pixels>2500000);
 console.log('HIGH RETINA',JSON.stringify({baseline,pixels,scale:g.scale,backing:[g.backingWidth,g.backingHeight],css:[g.cssWidth,g.cssHeight]}));}
 assert.deepEqual(errors,[]);console.log('HIGH STABILITY PASS');
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
