/* Actual recorded 3D replay on desktop and mobile emulated viewports.
 * Requires locally installed playwright and sharp; optional ARENA_CHROMIUM
 * and ARENA_ARTIFACTS. This is not human reaction-time or device QA. */
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),output=process.env.ARENA_ARTIFACTS||null;
if(output)fs.mkdirSync(output,{recursive:true});
async function capture(page,name){return page.screenshot(output?{path:path.join(output,name+'.png')}:{});}
(async()=>{const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}const browser=await chromium.launch(launch);
try{for(const [width,height,mobile] of [[960,640,false],[390,844,true]]){
const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
await page.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:60000});
await page.evaluate(()=>Arena.startMatch({mode:'practice',drill:'tutorial',footwork:'manual',guided:false,difficulty:1}));
await page.waitForFunction(()=>window.ArenaReplay?.getInfo().visualFrames>0,null,{timeout:30000});
await page.locator('#pause').click();await page.locator('#pauseOverlay [data-arena-replay]').click();const before=await page.evaluate(()=>Arena.getSnapshot());assert.equal(await page.evaluate(()=>ArenaReplay.getInfo().view),'cinematic');assert.ok(await page.locator('[data-rp-cinema]').isVisible());
const visible=await page.locator('[data-rp-cinema]').evaluate(c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let green=0;for(let i=0;i<data.length;i+=4)if(data[i+1]>data[i]*1.3&&data[i+1]>data[i+2]*1.2&&data[i+1]>60)green++;return green;});assert.ok(visible>1500,'3D actual court pixels visible');await capture(page,'cinematic-'+width);
await page.locator('[data-rp-view="behind"]').click();await page.locator('[data-rp-view="tactical"]').click();assert.ok(await page.locator('[data-rp-tactical]').isVisible());await page.locator('[data-rp-view="cinematic"]').click();await page.locator('[data-rp-play]').click();await page.waitForTimeout(450);
await page.locator('[data-rp-close]').click();const after=await page.evaluate(()=>Arena.getSnapshot());assert.deepEqual(after.points,before.points);assert.equal(after.elapsedGame,before.elapsedGame);assert.deepEqual(after.actors.map(a=>[a.x,a.z]),before.actors.map(a=>[a.x,a.z]));assert.deepEqual(errors,[]);console.log('CINEMATIC REPLAY PASS',{width,height,visible,frames:await page.evaluate(()=>ArenaReplay.getInfo().visualFrames)});await context.close();
}
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
