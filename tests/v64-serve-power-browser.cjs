/* Actual free-court touch, held buttons, keyboard and mouse. The test-only
 * read-only launch trace observes real flight, scoring and DOM power. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v64-serve-power',native=process.env.ARENA_NATIVE==='1';
const [width,height]=(process.env.ARENA_SIZE||'844x390').split('x').map(Number);
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const anchor="arenaEmit('shot',{stroke,speed:";
const observation="if(serve&&from===0&&p===human){const cross=netCrossing(flight);window.__serveTrace={power,stroke,depth:Math.abs(b.z),startX:start.x,x:b.x,z:b.z,peak:Math.max(...Array.from({length:101},(_,i)=>sample(flight,i/100).y)),netHeight:cross?.p.y,legal:legalLanding(flight),missed:flight.missed,duration};}"+anchor;
(async()=>{fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');let data=fs.readFileSync(f);if(route==='/game.js'){const src=data.toString();assert.ok(src.includes(anchor));data=src.replace(anchor,observation);}res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
try{const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?contactqa=1&profile=1'+(native?'':'&lite=1'));await p.waitForFunction(()=>window.ArenaSwipeMode&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),native);
await p.evaluate(()=>{window.events=[];Arena.on('shot',e=>events.push({name:'shot',...e}));Arena.on('point',e=>events.push({name:'point',winner:e.winner,points:e.points}));Arena.on('shuttleLand',e=>events.push({name:'land',...e}));});
const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
const cases=[['short-net','singles','short',.21],['short-line','singles','short',.30],['short-normal','singles','short',.58],['short-high','singles','short',.96],['flick-low','singles','flick',.24],['flick-normal','singles','flick',.58],['flick-high','singles','flick',.96],['flick-75-single','singles','flick',.75],['flick-75-double','doubles','flick',.75],['short-double','doubles','short',.58]];
const chosen=process.env.ARENA_CONTROLS_ONLY==='1'?[]:process.env.ARENA_CASES?cases.filter(c=>process.env.ARENA_CASES.split(',').includes(c[0])):cases,reports=[];
const start=async(mode,input='swipe')=>{await p.evaluate(({mode,input})=>{Arena.openMenu();ArenaSwipeMode.set(input);Arena.startMatch({mode,footwork:'auto',difficulty:0,seed:31,target:7,graphics:'low'});events.length=0;window.__serveTrace=null;},{mode,input});await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');};
const liveMeter=()=>p.evaluate(()=>{const m=document.querySelector('#arena-swipe-power-meter'),r=m.getBoundingClientRect(),stage=document.querySelector('#stage').getBoundingClientRect();return {hidden:m.hidden,power:m.dataset.power,caption:m.querySelector('.swipe-power-caption').textContent,captionAria:m.getAttribute('aria-label'),aria:m.getAttribute('aria-valuenow'),fill:m.querySelector('i').style.width,inside:r.left>=stage.left-1&&r.right<=stage.right+1&&r.top>=stage.top-1&&r.bottom<=stage.bottom+1,main:document.querySelector('#powerValue').textContent,grade:document.querySelector('#shotGrade').textContent};});
const gesture=async(kind,power)=>{
 const geom=await p.evaluate(({kind,power})=>{const s=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court'),edge=Math.min(s.width,s.height),dead=Math.max(10,Math.min(18,edge*.028)),max=Math.max(160,edge*.55),d=dead+(max-dead)*(power-.18)/.82;
 const hud=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,.court-chip,#chargeGauge,[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')];for(const fy of [.68,.60,.52,.44,.76,.36])for(const fx of [.64,.55,.46,.73,.37,.82]){const x=s.left+s.width*fx,y=s.top+s.height*fy,tx=x-(kind==='short'?d:0),ty=y-(kind==='flick'?d:0);if(tx<s.left+3||ty<s.top+3||tx>s.right-3||ty>s.bottom-3||document.elementFromPoint(x,y)!==court)continue;if(hud.some(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return !e.hidden&&c.display!=='none'&&c.visibility!=='hidden'&&r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}))continue;return {origin:{x,y,id:3},end:{x:tx,y:ty,id:3},d};}return null;},{kind,power});
 assert.ok(geom,'free stroke area');await send('touchStart',[geom.origin]);await send('touchMove',[geom.end]);await p.waitForFunction(()=>!document.querySelector('#arena-swipe-power-meter').hidden,null,{timeout:9000});const meter=await liveMeter();assert.ok(meter.caption==='POWER'&&meter.captionAria==='Serve power'&&meter.inside&&meter.aria===meter.power&&meter.fill===meter.power+'%',JSON.stringify(meter));await send('touchEnd',[]);return {meter,geom};
};
const finish=async(name,kind,expected,mode,meta)=>{
 await p.waitForFunction(()=>window.__serveTrace&&events.some(e=>e.name==='shot'&&e.side===0&&e.serve),null,{timeout:12000});
 const first=await p.evaluate(()=>({trace:__serveTrace,event:events.find(e=>e.name==='shot'&&e.side===0&&e.serve),main:document.querySelector('#powerValue').textContent,impact:Arena.getContactQA()?.[0]?.impacts.at(-1)??null}));
 assert.equal(first.event.stroke,kind==='short'?'shortServe':'flickServe');assert.ok(Math.abs(first.trace.power-first.event.power)<1e-9);assert.ok(Math.abs(first.trace.power-expected)<.018,JSON.stringify(first.trace));assert.ok(first.main.startsWith(Math.round(first.trace.power*100)+'%'),first.main);
 if(meta?.meter)assert.equal(meta.meter.power,String(Math.round(first.trace.power*100)));
 if(native)assert.ok(first.impact&&first.impact.error<.006,'real native racket contact');
 await p.waitForFunction(()=>events.some(e=>e.name==='point')||events.some(e=>e.name==='shot'&&e.side===1),null,{timeout:30000});
 const outcome=await p.evaluate(()=>({point:events.find(e=>e.name==='point'),landing:events.find(e=>e.name==='land'&&e.side===0),reply:events.find(e=>e.name==='shot'&&e.side===1),msg:Arena.getSnapshot().message,hint:document.querySelector('#meterHint').textContent}));
 const fault=first.trace.netHeight<=1.55||!first.trace.legal;if(fault){assert.equal(outcome.point?.winner,1,JSON.stringify(outcome));assert.ok(!outcome.reply);if(first.trace.netHeight<=1.55)assert.match(outcome.msg,/NET FAULT/);else assert.equal(outcome.landing?.reason,'SERVICE FAULT');}else{assert.ok(outcome.point?.winner===0||outcome.reply,'a legal serve landed or was returned');}
 const row={name,mode,kind,expected,meta,trace:first.trace,event:first.event,impact:first.impact?{stroke:first.impact.stroke,visualStroke:first.impact.visualStroke,error:first.impact.error}:null,outcome};
 reports.push(row);console.log('ACTUAL SERVE',JSON.stringify(row));fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(reports,null,2));
};
for(const [name,mode,kind,expected] of chosen){await start(mode);const meta=await gesture(kind,expected);await finish(name,kind,expected,mode,meta);}
const get=n=>reports.find(x=>x.name===n);
if(get('short-net'))assert.ok(get('short-net').trace.netHeight<=1.55);
if(get('short-line'))assert.ok(get('short-line').trace.netHeight>1.55&&get('short-line').trace.depth<1.958);
if(get('flick-high'))assert.ok(!get('flick-high').trace.legal);
if(get('short-high')&&get('flick-low'))assert.ok(get('short-high').trace.depth<get('flick-low').trace.depth&&get('short-high').trace.peak<get('flick-low').trace.peak);
if(get('flick-75-single')&&get('flick-75-double')){assert.ok(get('flick-75-single').trace.legal);assert.ok(!get('flick-75-double').trace.legal);}
if(!native&&!process.env.ARENA_CASES){
 // Actual held touch buttons and keyboard hold use the same final submitted
 // scalar as their live gauge. A deliberate quick tap is not forced to .58.
 for(const [name,kind,selector,ms] of [['button-short-low','short','[data-mobile-shot=backhand]',45],['button-short-normal','short','[data-mobile-shot=backhand]',320],['button-flick-high','flick','[data-mobile-shot=forehand]',700]]){
  await start('singles','buttons');const r=await p.locator(selector).boundingBox();assert.ok(r);const t={x:r.x+r.width/2,y:r.y+r.height/2,id:4};await send('touchStart',[t]);await p.waitForTimeout(ms);const gauge=await p.evaluate(()=>({power:document.querySelector('#powerValue').textContent,grade:document.querySelector('#shotGrade').textContent}));await send('touchEnd',[]);
  await p.waitForFunction(()=>window.__serveTrace);const power=await p.evaluate(()=>__serveTrace.power);assert.ok(power>=.18&&power<=1);if(ms===45)assert.ok(power<.45);if(ms===320)assert.ok(power>.45&&power<.85);if(ms===700)assert.ok(power>.9);await finish(name,kind,power,'singles',{gauge});
 }
 await start('singles','buttons');await p.keyboard.down('q');await p.waitForTimeout(320);await p.keyboard.up('q');await p.waitForFunction(()=>window.__serveTrace);let power=await p.evaluate(()=>__serveTrace.power);assert.ok(power>.45&&power<.85);await finish('keyboard-short','short',power,'singles');
 for(const [name,kind,button,ms] of [['mouse-short','short','left',320],['mouse-flick-high','flick','right',700]]){
  await start('singles','buttons');const point=await p.evaluate(()=>{const r=document.querySelector('#stage').getBoundingClientRect(),c=document.querySelector('#court');for(const y of [.42,.5,.6])for(const x of [.45,.55,.65]){const a=r.left+r.width*x,b=r.top+r.height*y;if(document.elementFromPoint(a,b)===c)return {x:a,y:b}}return null});assert.ok(point);
  await p.mouse.move(point.x,point.y);await p.mouse.down({button});await p.waitForTimeout(ms);await p.mouse.up({button});await p.waitForFunction(()=>window.__serveTrace);const power=await p.evaluate(()=>__serveTrace.power);assert.ok(ms===700?power>.9:power>.45&&power<.85);await finish(name,kind,power,'singles');
 }
 await start('singles','buttons');await p.keyboard.press('Space');await finish('space-shortcut','flick',.58,'singles');
 // Cancel playable swipe without submission; resume and serve.
 await start('singles');const cancel=await p.evaluate(()=>{const r=document.querySelector('#stage').getBoundingClientRect();return {x:r.left+r.width*.55,y:r.top+r.height*.52,id:8}});await send('touchStart',[cancel]);await send('touchMove',[{...cancel,y:cancel.y-60}]);await send('touchCancel',[]);assert.equal(await p.evaluate(()=>__serveTrace),null);assert.equal((await liveMeter()).hidden,true);
}
assert.deepEqual(errors,[]);await ctx.close();console.log('REAL SERVE POWER PASS',native,width,height,reports.length);
}finally{await browser.close();srv.close()}})().catch(e=>{console.error(e);process.exitCode=1});
