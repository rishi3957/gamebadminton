/* Real 3D UI match smoke. Install playwright locally; an optional existing
 * Chromium executable may be supplied in ARENA_CHROMIUM. No external traffic
 * or real account actions are required. */
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 let server, browser;
 try {
  server=http.createServer((req,res)=>{
   const route=new URL(req.url,'http://localhost').pathname;const name=path.resolve(root,'.'+(route==='/'?'/index.html':route));
   if(!name.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
   try{const body=fs.readFileSync(name);res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html'})[path.extname(name)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};
  if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox');}
  browser=await chromium.launch(launch);
  const page=await browser.newPage({viewport:{width:1200,height:800}});const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>!!window.Arena);
  assert.equal(await page.locator('#lite').innerText(),'LITE MODE','actual WebGL renderer');
  const target=process.env.ARENA_TARGET==='21'?'21':'7';
  await page.locator('[data-pref="target"]').selectOption(target);
  await page.locator('[data-pref="footwork"]').selectOption('assist');
  await page.locator('.ac-primary[data-action="start"]').click();
  let served=-1,shotToken='',start=Date.now(),prev='';
  while(Date.now()-start<(target==='21'?600000:240000)){
   const v=await page.evaluate(()=>Arena.getSnapshot()),sum=v.points[0]+v.points[1];
   if(v.points.join(':')!==prev){prev=v.points.join(':');console.log('3D score',prev);}
   if(v.phase==='result')break;
   if(v.phase==='ready'&&v.serverSlot===0&&served!==sum){served=sum;await page.keyboard.press('Space');}
   const token=sum+':'+v.rally;
   if(v.phase==='flight'&&v.receiverSlot===0&&v.marker.visible&&v.rally<3+sum%3&&shotToken!==token){shotToken=token;await page.keyboard.press(v.rally%2?'2':'3');}
   await page.waitForTimeout(130);
  }
  const final=await page.evaluate(()=>({stats:Arena.getStats(),fps:document.querySelector('#fps').textContent,resultVisible:!document.querySelector('#result').classList.contains('hidden')}));
  assert.equal(final.stats.phase,'result');assert.ok(final.stats.totalHits>0);assert.ok(final.resultVisible);assert.deepEqual(errors,[]);
  console.log('3D UI MATCH PASS',JSON.stringify(final));
 }finally{await browser?.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
