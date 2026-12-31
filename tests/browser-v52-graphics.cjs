/* Native WebGL visual comparison on the same seeded court, camera and render quality.
 * Run with ARENA_ROOT set to either baseline or candidate. Frame timing from
 * software Chromium is a controlled comparison, not a phone-hardware benchmark. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),out=process.env.ARENA_ARTIFACTS||'/tmp/arena-graphics-v52';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
(async()=>{fs.mkdirSync(out,{recursive:true});const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}
const browser=await chromium.launch(launch),report={};try{
const cases=[['desktop-high',1200,800,1,'high'],['portrait-high',390,844,2,'high'],['landscape-auto',844,390,2,'auto']];
for(const [name,width,height,dpr,quality] of cases){if(process.env.ARENA_GRAPHICS_CASE&&!process.env.ARENA_GRAPHICS_CASE.split(',').includes(name))continue;
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,isMobile:width<900,hasTouch:width<900});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|THREE.WebGLProgram/i.test(m.text()))errors.push(m.text());});
if(process.env.ARENA_BLOCK_ATLAS==='1')await page.route('**/arena-crowd-v52.*',route=>route.abort());
await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');await page.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:90000});
await page.evaluate(quality=>{Arena.setGraphicsQuality(quality);Arena.startMatch({mode:'singles',target:21,footwork:'manual',difficulty:1,camera:'action',seed:5})},quality);await page.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
await page.waitForTimeout(2000);const info=await page.evaluate(()=>({graphics:Arena.getGraphics(),camera:Arena.getCameraProfile(),state:Arena.getSnapshot().phase,venue:Arena.getVenue(),lighting:Arena.getLightingProfile?.()??null}));assert.ok(info.graphics.webgl);assert.equal(info.state,'ready');if(info.lighting){assert.ok(info.lighting.courtPBR&&info.lighting.normal);if(process.env.ARENA_EXPECT_ATLAS==='1')assert.equal(info.lighting.crowdAtlas,true);if(process.env.ARENA_BLOCK_ATLAS==='1')assert.equal(info.lighting.crowdAtlas,false);assert.equal(info.lighting.physical,quality==='high');if(quality==='high')assert.ok(info.lighting.map&&info.lighting.casters>0); }await page.screenshot({path:path.join(out,name+'-ready.png')});
await page.evaluate(()=>Arena.resetRenderProfile());await page.waitForTimeout(3800);const frames=await page.evaluate(()=>Arena.getRenderProfile());assert.ok(frames.length>=5,'real frames collected');report[name]={...info,frames};console.log('V52 GRAPHICS',name,'frames',frames.length,'last',JSON.stringify(frames.at(-1)).slice(0,800));assert.deepEqual(errors,[]);await page.close();
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
