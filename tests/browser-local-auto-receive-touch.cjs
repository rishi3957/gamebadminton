/* Actual emulated multi-touch device, real native tap, no manual movement.
 * Auto receives the seeded Expert wide smash after a normal early input. */
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-auto-touch';
(async()=>{fs.mkdirSync(out,{recursive:true});const svr=http.createServer((req,res)=>{const r=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(r==='/'?'/index.html':r));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise(r=>svr.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']};if(process.env.ARENA_CHROMIUM)launch.executablePath=process.env.ARENA_CHROMIUM;const browser=await chromium.launch(launch);
try{const ctx=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+svr.address().port+'/?timingqa=1&profile=1');await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:60000});const cdp=await ctx.newCDPSession(p);
for(const [seed,side,button] of [[3,'left','backhand'],[4,'right','drive']]){
 await p.evaluate(seed=>{Arena.startMatch({mode:'singles',target:21,difficulty:3,footwork:'auto',camera:'action',graphics:'low',seed});window.__autoTouch=[];document.querySelector('#serve').click();},seed);
 const bbox=await p.locator(`[data-mobile-shot="${button}"]`).boundingBox();assert.ok(bbox);
 await p.evaluate(()=>{for(const type of ['touchstart','touchend'])document.addEventListener(type,e=>{if(e.target.closest?.('[data-mobile-shot]')){const s=Arena.getSnapshot();window.__autoTouch.push({type,button:e.target.closest('[data-mobile-shot]').dataset.mobileShot,tick:s.tick,delta:Arena.getTimingQA().current?.delta,state:s.marker.state});}},{once:true,capture:true});});
 await p.waitForFunction(()=>Arena.getSnapshot().phase==='flight'&&Arena.getSnapshot().flightFrom===1,null,{timeout:20000});
 const before=await p.evaluate(()=>{const s=Arena.getSnapshot();return {marker:s.marker,root:[s.actors[0].x,s.actors[0].z],timing:Arena.getTimingQA().current,energy:s.stamina};});
 const pt={x:bbox.x+bbox.width/2,y:bbox.y+bbox.height/2,id:2};
 const down=cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]}),up=cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await Promise.all([down,up]);
 await p.waitForFunction(()=>{const s=Arena.getSnapshot();return s.phase==='point'||s.flightFrom===0&&s.rally>1},null,{timeout:12000});
 const after=await p.evaluate(()=>{const s=Arena.getSnapshot();return {phase:s.phase,from:s.flightFrom,rally:s.rally,points:s.points,grade:Arena.getTimingQA().last,events:window.__autoTouch,callout:s.message};});
 console.log('NATIVE AUTO TOUCH',JSON.stringify({seed,side,button,before,after}));fs.writeFileSync(path.join(out,side+'.json'),JSON.stringify({before,after}));await p.screenshot({path:path.join(out,side+'.png')});
 assert.ok(after.from===0&&after.rally>1&&after.grade&&after.grade.markerDistance<=.6+1e-8&&after.grade.contactDelta>=-.16-1e-8&&after.grade.contactDelta<=.24+1e-8,'actual touchscreen Auto return');
 assert.ok(after.events.length===2&&after.events.every(e=>e.button===button));
}
assert.deepEqual(errors,[]);await ctx.close();}finally{await browser.close();svr.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
