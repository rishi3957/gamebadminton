/* Actual software-WebGL render backing resolution on desktop Retina and
 * mobile high DPR, plus explicit quality controls. Frame timings are
 * software cloud diagnostics, not physical-device performance claims. */
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-render-clarity',strict=process.env.ARENA_EXPECT_SHARP==='1';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'};
(async()=>{fs.mkdirSync(out,{recursive:true});const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}
const results=[];try{for(const [width,height,dpr] of [[960,640,2],[390,844,3]]){
 const browser=await chromium.launch(launch);try{const p=await browser.newPage({viewport:{width,height},isMobile:width<400,hasTouch:width<400,deviceScaleFactor:dpr});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:60000});
 const snapshot=()=>p.evaluate(()=>{const c=document.querySelector('#court'),r=c.getBoundingClientRect(),profiles=Arena.getRenderProfile()||[],z=profiles.map(x=>x.frame).sort((a,b)=>a-b);return {g:Arena.getGraphics(),dpr:devicePixelRatio,css:[r.width,r.height],buffer:[c.width,c.height],ratio:[c.width/r.width,c.height/r.height],profile:{samples:z.length,p50:z[Math.floor(z.length*.5)]??null,p90:z[Math.floor(z.length*.9)]??null,calls:profiles.at(-1)?.calls,triangles:profiles.at(-1)?.triangles}}});
 await p.evaluate(()=>{Arena.setGraphicsQuality('auto');Arena.startMatch({mode:'singles',target:21,footwork:'manual',difficulty:1,camera:'action',seed:5});});await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
 await p.waitForTimeout(1500);const initial=await snapshot();await p.screenshot({path:path.join(out,width+'-initial.png'),scale:'css'});
 await p.evaluate(()=>Arena.resetRenderProfile());await p.waitForTimeout(18000);const auto=await snapshot();await p.screenshot({path:path.join(out,width+'-auto.png'),scale:'css'});
 assert.equal(auto.g.webgl,true);assert.ok(auto.ratio[0]>.5);assert.ok(auto.profile.samples>=5);
 if(strict){assert.ok(auto.ratio[0]>=1.19&&auto.ratio[1]>=1.19,'default high-DPR adaptive floor must remain sharp');assert.ok(auto.g.scale>=1.2-1e-6);assert.equal(auto.g.backingWidth,Math.round(auto.buffer[0]));}
 await p.evaluate(()=>Arena.setGraphicsQuality('high'));await p.waitForTimeout(1200);const high=await snapshot();await p.screenshot({path:path.join(out,width+'-high.png'),scale:'css'});
 if(strict)assert.ok(high.ratio[0]>=1.99&&high.ratio[1]>=1.99,'explicit High gives 2x backing pixels on Retina');
 await p.evaluate(()=>Arena.setGraphicsQuality('low'));await p.waitForTimeout(1200);const low=await snapshot();await p.screenshot({path:path.join(out,width+'-low.png'),scale:'css'});
 assert.ok(low.ratio[0]<=.72,'explicit performance mode remains intentionally lower');
 assert.deepEqual(errors,[]);const row={width,height,dpr,initial,auto,high,low};results.push(row);console.log('RENDER CLARITY',JSON.stringify(row));
 }finally{await browser.close();}}
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));console.log('ACTUAL RENDER CLARITY PASS');
}finally{server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
