/* Real local browser at DPR 2: actual court buffer, settings, resize, persistence, Lite.
 * No fake renderer, network account or hardware/FPS claim. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});let errors=[];page.on('pageerror',e=>errors.push(e.message));
  const report={};
  const ready=()=>page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',null,{timeout:60000});
  const settings=()=>page.getByRole('button',{name:'Settings',exact:true}).tap();
  const pref=v=>page.locator('[data-pref="graphics"]').selectOption(v);
  const sample=async(name)=>{
   // Independent calculation from native canvas properties and browser devicePixelRatio.
   await page.waitForFunction(()=>{const c=document.querySelector('#court'),r=c.getBoundingClientRect(),d=devicePixelRatio,w=Math.round(r.width*d),h=Math.round(r.height*d);return document.querySelector('[data-clarity=buffer]')?.textContent===c.width+' × '+c.height+' px'&&document.querySelector('[data-clarity=target]')?.textContent===w+' × '+h+' px'&&document.querySelector('[data-clarity=density]')?.textContent===Math.round(Math.min(c.width/w,c.height/h)*100)+'% of display density';},null,{timeout:15000});
   const s=await page.evaluate(()=>{const c=document.querySelector('#court'),r=c.getBoundingClientRect();return {mode:Arena.getGraphics().mode,webgl:Arena.getGraphics().webgl,graphics:Arena.getGraphics(),actual:[c.width,c.height],target:[Math.round(r.width*devicePixelRatio),Math.round(r.height*devicePixelRatio)],dpr:devicePixelRatio,labels:Object.fromEntries([...document.querySelectorAll('[data-clarity]')].map(e=>[e.dataset.clarity,e.textContent])),fps:document.querySelector('[data-performance]').textContent};});
   assert.equal(s.dpr,2);assert.equal(s.labels.buffer,s.actual.join(' × ')+' px');assert.equal(s.labels.target,s.target.join(' × ')+' px');
   const ratio=Math.min(s.actual[0]/s.target[0],s.actual[1]/s.target[1]);assert.equal(s.labels.density,Math.round(ratio*100)+'% of display density');
   if(s.webgl&&s.actual[0]<s.target[0]-1)assert.match(s.labels.detail,/softer/);
   if(!s.webgl){assert.match(s.labels.detail,/Lite uses simpler 2D/);assert.match(s.labels.limits,/Not applicable/);assert.equal(s.labels.scene,'Lite / 2D');}
   else if(Number.isFinite(s.graphics.nativeDpr)){
    const g=s.graphics,scale=n=>Number(n.toFixed(2))+'×';
    assert.equal(g.nativeDpr,s.dpr);assert.deepEqual([g.backingWidth,g.backingHeight],s.actual);
    assert.deepEqual([Math.round(g.cssWidth*g.nativeDpr),Math.round(g.cssHeight*g.nativeDpr)],s.target);
    assert.match(s.labels.limits,new RegExp(scale(g.maxScale)+' High cap'));assert.match(s.labels.limits,new RegExp(scale(g.autoStartScale??g.clarityFloor)+' Auto start'));
    assert.ok(typeof g.detail==='string'&&g.detail.length);assert.equal(s.labels.scene,g.detail.replace(/[-_]/g,' '));
   }else if(process.env.ARENA_REQUIRE_CLARITY_API)throw Error('V46 renderer clarity API unavailable');
   if(out){fs.mkdirSync(out,{recursive:true});await page.locator('.ac-clarity').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,name+'.png')});}
   report[name]=s;return s;
  };
  await page.goto('http://127.0.0.1:'+server.address().port);await ready();await settings();
  const auto=await sample('auto');assert.equal(auto.mode,'auto');
  await pref('low');const low=await sample('low');assert.equal(low.mode,'low');assert.equal(low.webgl,true);
  await pref('high');const high=await sample('high');assert.equal(high.mode,'high');assert.ok(high.actual[0]>low.actual[0],'high must produce a larger court buffer than low');
  await page.reload();await ready();await settings();assert.equal(await page.locator('[data-pref="graphics"]').inputValue(),'high');await sample('high-reload');
  await page.setViewportSize({width:844,height:390});const resized=await sample('high-landscape');assert.notDeepEqual(resized.target,high.target);
  await page.locator('#arena-career [data-action="use-lite"]').tap();await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().webgl===false);await page.waitForSelector('[data-clarity=buffer]');
  const lite=await sample('lite');assert.equal(lite.webgl,false);assert.equal(await page.locator('[data-pref="graphics"]').inputValue(),'high');
  await page.locator('#arena-career [data-action="reset-prefs"]').tap();assert.equal(await page.locator('[data-pref="graphics"]').inputValue(),'auto');
  assert.deepEqual(errors,[]);console.log('REAL CLARITY SETTINGS PASS',JSON.stringify(report,null,2));if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
