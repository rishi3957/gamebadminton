/* Real 3D mobile two-thumb and viewport smoke. Install playwright locally; an optional existing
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
  for(const [width,height] of [[390,844],[844,390]]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port);
   await page.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready',null,{timeout:45000});
   await page.locator('[data-pref="mode"]').selectOption('doubles');
   await page.locator('[data-pref="target"]').selectOption('7');
   await page.locator('.ac-primary[data-action="start"]').tap();
   await page.waitForFunction(()=>Arena.getStats().phase==='ready');await page.waitForTimeout(750);
   assert.equal(await page.locator('#lite').innerText(),'LITE MODE');
   const joy=await page.locator('#joystick').boundingBox(),shot=await page.locator('[data-mobile-shot="backhand"]').boundingBox();
   for(const box of [joy,shot])assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width+.5&&box.y+box.height<=height+.5,'control is accessible within mobile viewport');
   const cdp=await ctx.newCDPSession(page);
   const first={x:joy.x+joy.width*.78,y:joy.y+joy.height*.5,id:1},second={x:shot.x+shot.width*.5,y:shot.y+shot.height*.5,id:2};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]});await page.waitForTimeout(60);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first,second]});await page.waitForTimeout(60);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>Arena.getStats().phase==='flight',null,{timeout:5000});const phase=await page.evaluate(()=>Arena.getStats().phase);assert.equal(phase,'flight');
   assert.equal(await page.locator('#joyKnob').evaluate(e=>e.style.transform),'translate(-50%, -50%)');
   assert.deepEqual(errors,[]);
   console.log('MOBILE WEBGL TOUCH PASS',{width,height,phase});
   await ctx.close();
  }
 }finally{await browser?.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
