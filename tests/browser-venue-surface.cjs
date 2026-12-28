/* A/B real 3D visual fixture. Same scene, dimensions, seed, camera, quality.
 * Actual software browser frames are not physical-device benchmarks. */
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-venue-preview';
fs.mkdirSync(out,{recursive:true});const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
(async()=>{const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}
const browser=await chromium.launch(launch);try{
const compare={};
for(const legacy of (process.env.ARENA_AB_REVERSE?[false,true]:[true,false]))for(const [width,height] of [[960,640],[390,844]]){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<400,hasTouch:width<400});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|THREE.WebGLProgram/i.test(m.text()))errors.push(m.text());});
 try{await p.goto('http://127.0.0.1:'+server.address().port+'/?profile=1'+(legacy?'':'&venueDetail=1'));await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:45000});
 await p.evaluate(()=>{Arena.setGraphicsQuality('high');Arena.startMatch({mode:'singles',target:21,footwork:'manual',difficulty:1,camera:'action',seed:5});});
 await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');await p.waitForTimeout(3000);
 const key=(legacy?'legacy':'candidate')+'-'+width;const state=await p.evaluate(()=>({state:Arena.getSnapshot(),camera:Arena.getCameraProfile(),graphics:Arena.getGraphics()}));assert.equal(state.graphics.webgl,true);assert.deepEqual(errors,[]);compare[key]={court:state.state.marker,position:state.camera.position,look:state.camera.look,head:state.camera.head,feet:state.camera.feet,net:state.camera.net,fov:state.camera.fov,graphics:state.graphics};
 await p.screenshot({path:path.join(out,key+'.png')});await p.evaluate(()=>Arena.resetRenderProfile());await p.waitForTimeout(5500);const frames=await p.evaluate(()=>Arena.getRenderProfile());assert.ok(frames.length>6);compare[key].render=frames;console.log('VENUE',key,frames.length,'draws',frames.at(-1).calls,'triangles',frames.at(-1).triangles);
 }finally{await p.close();}
}
for(const width of [960,390]){const a=compare['legacy-'+width],b=compare['candidate-'+width];assert.equal(a.fov,b.fov);assert.ok(Math.hypot(a.net[0]-b.net[0],a.net[1]-b.net[1])<.006,'same venue dimensions/projection');}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(compare,null,2));console.log('VENUE VISUAL A/B PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
