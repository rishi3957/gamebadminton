/* Actual normal/manual WebGL matches, comparing paint-only portrait HUD skin.
 * No game branch mutation, real CDP touch movement/serve/charge handlers. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),out=process.env.HUD_ARTIFACTS||'/tmp/arena-sports-hud';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));
});
const intersect=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0])>.5&&Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])>.5;
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);const reports=[];
 for(const [width,height] of [[320,568],[390,844],[844,390]]){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox']});
  try{
   const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');
   await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',{},{timeout:45000});assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true);
   await page.evaluate(()=>{Arena.setGraphicsQuality('low');Arena.startMatch({mode:'doubles',difficulty:1,target:21,games:1,footwork:'manual',camera:'action',seed:5});});
   await page.waitForFunction(()=>Arena.getStats().phase==='ready');
   const inspect=()=>page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
    const isVisible=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'&&!e.hidden;};
    const controls=Array.from(document.querySelectorAll('#joystick,.mobile-controls button,#assist,#pause,#centerCam')).filter(isVisible).map(e=>{const r=rect(e),el=document.elementFromPoint(r[0]+r[2]/2,r[1]+r[3]/2);return {key:e.id||e.dataset.mobileShot,rect:r,hit:!!(el&&(el===e||e.contains(el))),disabled:e.disabled===true};});
    const h=['.scoreboard','.telemetry','.shot-meter','.callout','.formation-hud','.shot-heading'];
    const boxes=Object.fromEntries(h.map(s=>[s,rect(document.querySelector(s))]));
    const labels=['#you','#rival','#targetLabel','#stamina','#rally','#speed','#shotGrade','#powerValue','#meterHint','#flightMetrics'].map(s=>{const e=document.querySelector(s);return {key:s,visible:isVisible(e),text:e.textContent.trim()}});
    const paint=['.scoreboard','.telemetry','.shot-meter','.touch-shot','.joystick'].map(s=>{const c=getComputedStyle(document.querySelector(s));return {key:s,background:c.backgroundImage,backgroundColor:c.backgroundColor,borderColor:c.borderColor,boxShadow:c.boxShadow};});
    const c=Arena.getCameraProfile(),marker=c.marker?[c.marker[0]*innerWidth,c.marker[1]*innerHeight]:null;
    return {phase:Arena.getStats().phase,controls,boxes,labels,paint,marker,graphics:Arena.getGraphics()};
   });
   const ready=await inspect();await page.screenshot({path:path.join(out,width+'-ready.png')});
   const joy=await page.locator('#joystick').boundingBox(),serve=await page.locator('[data-mobile-shot="forehand"]').boundingBox();
   const cdp=await ctx.newCDPSession(page),first={x:joy.x+joy.width*.78,y:joy.y+joy.height*.5,id:1},second={x:serve.x+serve.width*.5,y:serve.y+serve.height*.5,id:2};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first]});await page.waitForTimeout(60);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[first,second]});await page.waitForTimeout(80);
   if(process.env.HUD_CHARGE_ONLY==='1'){
    await page.waitForFunction(()=>!document.querySelector('#chargeGauge').hidden,{},{timeout:8000});
    const held=await page.evaluate(()=>{const g=document.querySelector('#chargeGauge'),r=g.getBoundingClientRect();return {gauge:!g.hidden,text:document.querySelector('#chargeGaugeText').textContent,power:document.querySelector('#powerValue').textContent,rect:[r.x,r.y,r.width,r.height]};});
    assert.ok(held.gauge&&held.text.includes('%')&&held.power.startsWith(held.text));
    assert.ok(held.rect[0]>=0&&held.rect[1]>=0&&held.rect[0]+held.rect[2]<=width+.5&&held.rect[1]+held.rect[3]<=height+.5);
    await page.screenshot({path:path.join(out,width+'-charge.png')});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(()=>Arena.getStats().phase==='flight');
    await page.waitForFunction(()=>document.querySelector('#chargeGauge').hidden);
    reports.push({width,height,held});console.log('NATIVE TOUCH CHARGE',width,height,held);assert.deepEqual(errors,[]);continue;
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>Arena.getStats().phase==='flight');assert.equal(await page.locator('#joyKnob').evaluate(e=>e.style.transform),'translate(-50%, -50%)');
   await page.waitForFunction(()=>{const s=Arena.getSnapshot();return s.phase==='flight'&&s.flightFrom===1&&s.marker.visible;},{},{timeout:30000});
   const flight=await inspect();await page.screenshot({path:path.join(out,width+'-rally.png')});
   for(const r of [ready,flight]){
    assert.ok(r.labels.every(v=>v.visible&&v.text),'no hidden score/charge/stamina/stat label');
    assert.ok(r.controls.filter(x=>!x.disabled).every(x=>x.hit),'visible active controls hit-test');
    assert.ok(!intersect(r.boxes['.scoreboard'],r.boxes['.telemetry']),'score/telemetry separated');
    assert.ok(!intersect(r.boxes['.shot-meter'],r.boxes['.callout']),'timing/callout separated');
   }
   assert.ok(flight.controls.filter(c=>['backhand','forehand','drop','net','drive','smash'].includes(c.key)).length===6);
   if(width===320&&flight.marker)assert.ok(flight.marker[1]<=flight.boxes['.shot-heading'][1]-12+1,'compact marker safe zone');
   // A real court shot hold exercises dynamic charge feedback; no timing/charge hidden by skin.
   await page.waitForFunction(()=>{const s=Arena.getSnapshot();return s.phase==='flight'&&s.flightFrom===1;},{},{timeout:30000});
   const hit=await page.locator('[data-mobile-shot="forehand"]').boundingBox();
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:hit.x+hit.width*.5,y:hit.y+hit.height*.5,id:3}]});
   await page.waitForTimeout(130);const charge=await page.evaluate(()=>({power:document.querySelector('#powerValue').textContent,gauge:!document.querySelector('#chargeGauge').hidden}));
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.ok(charge.power.includes('%'),'live charge value present');
   assert.deepEqual(errors,[]);
   const report={width,height,ready,flight,charge};reports.push(report);console.log('HUD',width,height,'controls',ready.controls.length,flight.controls.length,'charge',charge,'marker',flight.marker);
  }finally{await browser.close();}
 }
 fs.writeFileSync(path.join(out,process.env.HUD_CHARGE_ONLY==='1'?'charge-report.json':'report.json'),JSON.stringify(reports,null,2));
 if(process.env.HUD_BASELINE_REPORT){
  const baseline=JSON.parse(fs.readFileSync(process.env.HUD_BASELINE_REPORT,'utf8'));
  for(let i=0;i<reports.length;i++){
   const a=reports[i],b=baseline[i];assert.equal(a.width,b.width);
   for(const phase of ['ready','flight']){
    const controls=x=>Object.fromEntries(x[phase].controls.map(c=>[c.key,c.rect]));
    const x=controls(a),y=controls(b);assert.deepEqual(Object.keys(x).sort(),Object.keys(y).sort());
    for(const k of Object.keys(y))for(let j=0;j<4;j++)assert.ok(Math.abs(x[k][j]-y[k][j])<.6,k+' target geometry changed');
    if(a.width===844)assert.deepEqual(a[phase].paint,b[phase].paint,'landscape paint must remain unchanged');
   }
  }
 }
 console.log('SPORTS HUD BROWSER PASS: real WebGL labels, touch hitboxes, charge and ring safe zone');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
