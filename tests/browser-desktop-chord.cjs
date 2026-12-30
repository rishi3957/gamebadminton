/* Real desktop mouse serve/chord and keys panel smoke. Install playwright locally; an optional existing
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
  const page=await browser.newPage({viewport:{width:1200,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('arena.shot-input-mode.v1','buttons'));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.Arena?.getGraphics().modelStatus==='ready');
  assert.equal(await page.locator('#lite').innerText(),'LITE MODE');
  await page.evaluate(()=>Arena.startMatch({mode:'singles',target:7,difficulty:0}));
  await page.waitForTimeout(750);
  const box=await page.locator('#court').boundingBox(),x=box.x+box.width*.55,y=box.y+box.height*.63;
  await page.mouse.click(x,y,{button:'left'});await page.waitForFunction(()=>Arena.getSnapshot().phase==='flight');
  assert.match(await page.locator('#callout').innerText(),/SHORT SERVE/);
  const crossing=await page.evaluate(async()=>{let previous=null;const start=performance.now();while(performance.now()-start<15000){const snap=Arena.getSnapshot();if(snap.phase!=='flight'||snap.flightFrom!==0)return null;const [,y,z]=snap.shuttle.position;if(previous&&previous.z>0&&z<=0)return previous.y+(y-previous.y)*previous.z/(previous.z-z);previous={y,z};await new Promise(requestAnimationFrame);}return null;});
  assert.ok(crossing>=1.55&&crossing<=1.73, 'actual short serve clears net narrowly: '+crossing);
  await page.evaluate(()=>Arena.startMatch({mode:'practice',drill:'tutorial',difficulty:0}));
  await page.waitForFunction(()=>{const s=Arena.getSnapshot();return s.phase==='flight'&&s.flightFrom===1});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
  await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'right',buttons:3,clickCount:1});
  await page.waitForTimeout(200);
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',buttons:2,clickCount:1});
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'right',buttons:0,clickCount:1});
  assert.equal(await page.evaluate(()=>Arena.getSnapshot().actors[0].stroke),'smash');
  await page.locator('#desktopControlToggle').click();assert.ok(await page.locator('[data-shot="smash"]').isVisible());assert.deepEqual(errors,[]);
  console.log('DESKTOP MOUSE CHORD PASS');
 }finally{await browser?.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
