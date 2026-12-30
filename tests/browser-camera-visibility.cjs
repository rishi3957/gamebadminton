/* Camera switch WebGL screenshot regression (all six camera presets).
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
try{const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text())});await page.goto('http://127.0.0.1:'+server.address().port);
await page.locator('.ac-primary[data-action="start"]').waitFor({state:'visible',timeout:60000});await page.waitForFunction(()=>!document.querySelector('.ac-primary[data-action="start"]').disabled,null,{timeout:60000});
await page.locator('[data-pref="camera"]').selectOption('behind');await page.locator('[data-pref="graphics"]').selectOption('low');await page.locator('.ac-primary[data-action="start"]').click();
for(const [i,name] of ['behind','action','pro-court','tv','high','free'].entries()){
 if(i){await page.locator('#pause').click();await page.locator('#cameraToggle').click();await page.locator('#resume').click();}
 await page.waitForTimeout(200);
 const buf=await capture(page,name),{data,info}=await require('sharp')(buf).removeAlpha().raw().toBuffer({resolveWithObject:true});let green=0;
 for(let y=165;y<565;y++)for(let x=220;x<740;x++){const j=(y*info.width+x)*3,r=data[j],g=data[j+1],b=data[j+2];if(g>r*1.3&&g>b*1.25&&g>65&&r<110&&g<200)green++;}
 console.log('CAMERA VISIBLE COURT',name,green);assert.ok(green>5000,name+' must show the court, not an opaque shell');
}
assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
