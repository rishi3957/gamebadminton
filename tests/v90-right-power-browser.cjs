// Actual mobile/desktop Swipe and Buttons, fixed simulation scheduling only
// for stable inspection of live charge. No physics or input mutation.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v90-right-power';
(async()=>{
 fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js'){data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.qaTick=()=>tick(performance.now());';}res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 try{
 for(const [width,height,mobile] of [[320,640,true],[390,844,true],[568,320,true],[844,390,true],[1080,720,false]].filter(x=>!process.env.POWER_WIDTH||x[0]===Number(process.env.POWER_WIDTH))){
  const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--single-process','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});try{
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+srv.address().port+'/?lite=1');await p.waitForFunction(()=>window.ArenaSwipeMode&&window.ArenaCareer&&window.Arena&&window.qaTick);
  await p.evaluate(()=>{window.powerShots=[];Arena.on('shot',e=>powerShots.push(e));});
  const cdp=await ctx.newCDPSession(p),touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const read=()=>p.evaluate(()=>{
   const visible=e=>{if(!e||e.hidden)return false;const c=getComputedStyle(e),r=e.getBoundingClientRect();return c.display!=='none'&&c.visibility!=='hidden'&&r.width>0&&r.height>0;};
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
   const stage=box(document.querySelector('#stage')),dock=box(document.querySelector('#powerDock')),ids=['.power-readout','#chargeGauge','#arena-swipe-power-meter'];
   const tracks=ids.map(id=>document.querySelector(id)).filter(visible).map(e=>({id:e.id||e.className,rect:box(e),text:e.innerText}));
   const obstacles=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#energyDrinkPanel,.mobile-controls button,#joystick,#assist,#arena-swipe-guide')].filter(e=>visible(e)&&!document.querySelector('#powerDock').contains(e)).map(e=>({id:e.id||e.className,rect:box(e)}));
   const shapes=[...document.querySelector('#powerDock').children].map(box).filter(r=>r.width&&r.height);const overlap=obstacles.filter(({rect:r})=>shapes.some(d=>Math.min(r.right,d.right)-Math.max(r.left,d.left)>1&&Math.min(r.bottom,d.bottom)-Math.max(r.top,d.top)>1)).map(x=>x.id);
   return {stage,dock,tracks,overlap,obstacles,power:document.querySelector('#powerValue').textContent,charge:document.querySelector('#chargeGaugeText').textContent,swipe:document.querySelector('#arena-swipe-power-meter').dataset.power,grade:visible(document.querySelector('#shotGrade')),height:visible(document.querySelector('#heightLabel')),hint:visible(document.querySelector('#meterHint')),flight:visible(document.querySelector('#flightMetrics')),shuttle:visible(document.querySelector('#shuttleSpeed'))};
  });
  const verify=(row,id)=>{assert.equal(row.tracks.length,1,JSON.stringify(row));assert.equal(row.tracks[0].id,id);const r=row.tracks[0].rect,s=row.stage;assert.ok(r.left>=(s.left+s.right)/2-1&&r.right<=s.right+1&&r.top>=s.top-1&&r.bottom<=s.bottom+1,JSON.stringify(row));assert.deepEqual(row.overlap,[],JSON.stringify(row));assert(!row.grade&&!row.height&&!row.hint&&!row.flight&&row.shuttle);};
  const start=async input=>{await p.evaluate(input=>{Arena.openMenu();ArenaSwipeMode.set(input);Arena.startMatch({mode:'singles',footwork:'manual',camera:'behind',seed:419,target:7});ArenaCareer.hide();powerShots.length=0;qaTick();},input);await p.waitForFunction(()=>Arena.getStats().phase==='ready');await p.waitForTimeout(100);verify(await read(),'power-readout');};
  // Start on the physical left half. Charge stays on right during swipe.
  await start('swipe');
  const g=await p.evaluate(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),c=document.querySelector('#court');const obs=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,.court-chip,#powerDock,[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')].filter(e=>!e.hidden&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none');for(const fy of [.68,.60,.52,.44,.76,.36])for(const fx of [.32,.25,.42,.46,.18]){const x=s.left+s.width*fx,y=s.top+s.height*fy;if(y-70<s.top+3||document.elementFromPoint(x,y)!==c)continue; if(obs.some(e=>{const r=e.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}))continue;return{x,y,id:1};}return null;});
  assert.ok(g,'free left court gesture');
  if(mobile){await touch('touchStart',[g]);await touch('touchMove',[{...g,y:g.y-70}]);}else{await p.mouse.move(g.x,g.y);await p.mouse.down();await p.mouse.move(g.x,g.y-70,{steps:4});}
  await p.evaluate(()=>qaTick());await p.waitForTimeout(80);let row=await read();verify(row,'arena-swipe-power-meter');assert.ok(Number(row.swipe)>18);await p.screenshot({path:path.join(out,width+'-swipe.png')});
  if(mobile)await touch('touchEnd',[]);else await p.mouse.up();
  await p.waitForFunction(()=>powerShots.some(e=>e.side===0&&e.serve));const swipePower=await p.evaluate(()=>powerShots.find(e=>e.side===0&&e.serve).power);assert.equal(Math.round(swipePower*100),Number(row.swipe));
  await p.waitForFunction(()=>document.querySelector('#arena-swipe-power-meter').hidden);await p.evaluate(()=>qaTick());verify(await read(),'power-readout');
  await start('buttons');
  const b=p.locator(mobile?'.touch-shots [data-smart-button=attack]':'.shot-grid [data-smart-button=attack]'),r=await b.boundingBox();assert.ok(r);
  if(mobile)await touch('touchStart',[{x:r.x+r.width/2,y:r.y+r.height/2,id:2}]);else{await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();}
  await p.waitForTimeout(250);await p.evaluate(()=>qaTick());row=await read();verify(row,'chargeGauge');assert(row.power.startsWith(row.charge));await p.screenshot({path:path.join(out,width+'-buttons.png')});
  if(mobile)await touch('touchEnd',[]);else await p.mouse.up();
  await p.waitForFunction(()=>powerShots.some(e=>e.side===0&&e.serve));await p.evaluate(()=>qaTick());verify(await read(),'power-readout');assert.deepEqual(errors,[]);
  console.log('V90 POWER RIGHT ONLY',JSON.stringify({width,height,mobile,swipePower,buttonPower:row.charge,dock:row.dock}));
  }finally{await browser.close();}
 }
 }finally{srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
