/* Native touch events through the free-court surface; real drill feed,
 * actual eligible contact, live native model, and observed landing.
 * No simulation/position/time injection. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v119-swipe-velocity-native',native=process.env.ARENA_NATIVE!=='0';
const [width,height]=(process.env.ARENA_SIZE||'844x390').split('x').map(Number);
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
(async()=>{fs.mkdirSync(out,{recursive:true});const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});
try{const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?timingqa=1&contactqa=1&profile=1'+(native?'':'&lite=1'));await p.waitForFunction(()=>window.ArenaSwipeMode&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),native);
await p.evaluate(()=>{ArenaSwipeMode.set('swipe');window.events=[];Arena.on('shot',e=>events.push(e));window.lastPreview=null;
 const court=document.querySelector('#court');
 court.addEventListener('pointermove',()=>{const f=document.querySelector('#arena-swipe-feedback'),m=document.querySelector('#arena-swipe-power-meter');if(!f.hidden)window.lastPreview={label:f.querySelector('.swipe-name').textContent,aim:f.dataset.aim,power:m.dataset.power,hidden:f.hidden,velocity:f.dataset.velocity,tempo:f.dataset.tempo,trail:document.querySelector('#arena-swipe-trail').dataset.visible,points:document.querySelector('.swipe-trail-core').getAttribute('points')};});
});
const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
const cases=[['down-soft','smash',true,0,1],['down-fast','smash',false,0,1],['up-soft','smash',true,0,-1],['up-fast','smash',false,0,-1],['right-soft','smash',true,1,0],['right-fast','smash',false,1,0]].filter(c=>!process.env.ARENA_CASES||process.env.ARENA_CASES.split(',').includes(c[0]));const reports=[];
for(const [name,drill,slow,dx,dy] of cases){
 await p.evaluate(drill=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill,footwork:'auto',difficulty:0,seed:42,target:7,graphics:'low'});events.length=0;lastPreview=null;},drill);
 
 await p.waitForFunction(()=>Arena.getTimingQA().current?.delta<-.75,null,{timeout:30000});
 const start=await p.evaluate(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court'),hud=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,.court-chip,#chargeGauge,[data-last-point-replay]')];for(const fy of [.38,.44,.50,.56])for(const fx of [.50,.42,.58,.32,.68]){const x=s.left+s.width*fx,y=s.top+s.height*fy;if(document.elementFromPoint(x,y)!==court||hud.some(e=>{const r=e.getBoundingClientRect();return !e.hidden&&getComputedStyle(e).display!=='none'&&r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}))continue;return {x,y,id:3};}return null;});
 assert.ok(start,'unobstructed court start');
 console.log('START',name,await p.evaluate(()=>Arena.getTimingQA().current));const d=Math.min(width,height)*.20,target=(fraction)=>({...start,x:start.x+d*dx*fraction,y:start.y+d*dy*fraction});
 await send('touchStart',[start]);
 if(slow){const steps=6;for(let i=1;i<=steps;i++){await p.waitForTimeout(66);await send('touchMove',[target(i/steps)]);}}
 else await send('touchMove',[target(1)]);
 // Capture the visible preview in the pointer handler, not a rendering
 // round trip that would unnecessarily consume a short feed's contact window.
 await send('touchEnd',[]);
 await p.waitForFunction(()=>events.some(e=>e.side===0&&!e.serve),null,{timeout:30000}).catch(async e=>{console.log('MISSED',name,await p.evaluate(()=>({preview:lastPreview,stats:Arena.getStats(),timing:Arena.getTimingQA(),msg:Arena.getSnapshot().message,events})));throw e;});
 const preview=await p.evaluate(()=>lastPreview);
 const result=await p.evaluate(()=>({shot:events.find(e=>e.side===0&&!e.serve),timing:Arena.getTimingQA().last,impact:Arena.getContactQA()?.[0]?.impacts.at(-1)??null,message:Arena.getSnapshot().message}));
 if(native){assert.ok(result.impact&&result.impact.error<.006,'actual 3D racket contact');assert.equal(result.impact.stroke,result.shot.stroke);}
 assert.ok(result.timing.markerDistance<=.60&&result.timing.contactDelta>=-.16&&result.timing.contactDelta<=.24,'physical contact gates');
 assert.equal(result.timing.swipeIntent.soft,slow,JSON.stringify({name,preview,result}));
 assert.equal(result.timing.shot,slow?'drop':dy===1?'smash':dy===-1?'clear':'drive',JSON.stringify({name,preview,result}));
 assert.ok(preview.trail==='true'&&preview.points.split(' ').length>=2,JSON.stringify(preview));
 assert.ok(Math.abs(+preview.power-result.timing.swipePower*100)<1.1);
 await p.waitForFunction(()=>document.querySelector('#arena-swipe-trail').dataset.visible==='false',null,{timeout:5000});
 const row={name,preview,shot:result.shot,timing:result.timing,impact:result.impact?{stroke:result.impact.stroke,visualStroke:result.impact.visualStroke,error:result.impact.error}:null};
 reports.push(row);console.log('ACTUAL VELOCITY SWIPE',JSON.stringify(row));fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(reports,null,2));
 await p.screenshot({path:path.join(out,name+'.png')});
}
for(const d of ['down','up','right']){const slow=reports.find(r=>r.name===d+'-soft'),fast=reports.find(r=>r.name===d+'-fast');if(slow&&fast){assert.ok(fast.timing.swipePower>slow.timing.swipePower+.09);assert.ok(fast.timing.swipeIntent.velocity>slow.timing.swipeIntent.velocity);assert.notEqual(fast.shot.stroke,slow.shot.stroke);}}
assert.deepEqual(errors,[]);await ctx.close();console.log('VELOCITY SWIPE REAL CONTACT PASS',native,width,height);
}finally{await b.close();srv.close()}})().catch(e=>{console.error(String(e).slice(0,5000));process.exitCode=1});
