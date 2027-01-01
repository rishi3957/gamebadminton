// Real gameplay + native mobile touch editor and desktop Settings.
// Verifies visibility, accessibility, styling, persistence and no input changes.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),remote=process.env.ARENA_LIVE_URL;
(async()=>{
const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-webgl'],...(remote&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
try{
 const url=(remote||'http://127.0.0.1:'+srv.address().port+'/')+'?lite=1&timingqa=1&v=129',errors=[];
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,ignoreHTTPSErrors:true}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 const boot=async()=>{await p.goto(url);await p.waitForFunction(()=>window.ArenaCareer&&ArenaSwipeMode?.getTrailSettings&&window.ArenaTouchLayout,null,{timeout:90000})};
 const start=async(mode='swipe')=>p.evaluate(mode=>{Arena.openMenu();ArenaSwipeMode.set(mode);Arena.startMatch({mode:'practice',drill:'smash',target:7,seed:42,difficulty:0,footwork:'auto',graphics:'low'});ArenaCareer.hide();window.hits=[];if(!window.hitListener){window.hitListener=true;Arena.on('shot',e=>hits.push(e));}},mode);
 const hidden=()=>p.locator('#bhToggle').evaluate(el=>({hidden:el.dataset.layoutHidden==='true',vis:getComputedStyle(el).visibility,inert:el.inert,aria:el.getAttribute('aria-hidden')}));
 const editor=p.locator('#arena-layout-editor'),entry=p.locator('#arena-career .arena-layout-menu-entry'),pref=editor.locator('.arena-trail-settings');
 const open=async()=>{await p.evaluate(()=>Arena.openMenu());await p.locator('[data-view=settings]').first().tap();await entry.tap();await editor.waitFor({state:'visible'});};
 const close=async action=>{await editor.locator('[data-layout-action='+action+']').tap();await editor.waitFor({state:'hidden'});};
 const setField=async (parent,sel,val)=>parent.locator(sel).evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));},String(val));
 await boot();await start();assert.deepEqual(await hidden(),{hidden:true,vis:'hidden',inert:true,aria:'true'});
 assert.deepEqual(await p.evaluate(()=>ArenaSwipeMode.getTrailSettings()),{visible:true,color:'#a6eaff',opacity:42,width:2.3});
 await open();await editor.locator('[data-layout-select]').selectOption('bhToggle');assert.equal(await editor.locator('[data-key=bhToggle]').getAttribute('data-ghosted'),'true');await editor.locator('[data-layout-visibility]').tap();assert.equal(await editor.locator('[data-key=bhToggle]').getAttribute('data-ghosted'),'false');
 await pref.locator('summary').tap();await setField(pref,'[data-trail-color]','#fd89d4');await setField(pref,'[data-trail-opacity]',25);await setField(pref,'[data-trail-width]',4.1);
 assert.equal(await pref.locator('[data-trail-opacity-output]').textContent(),'25%');assert.equal(await pref.locator('[data-trail-width-output]').textContent(),'4.1 px');
 await close('save');await start();assert.equal((await hidden()).vis,'visible');
 const custom={visible:true,color:'#fd89d4',opacity:25,width:4.1};assert.deepEqual(await p.evaluate(()=>ArenaSwipeMode.getTrailSettings()),custom);
 // Real curved finger gesture. The visual trace must follow the samples,
 // not just a chord. The gameplay release still commits a real shot.
 const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const origin=async()=>p.evaluate(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),c=document.querySelector('#court');for(const fy of [.40,.47,.55])for(const fx of [.5,.4,.6]){const x=s.x+s.width*fx,y=s.y+s.height*fy;if(document.elementFromPoint(x,y)===c)return {x,y,id:3};}return null;});
 await p.waitForFunction(()=>Arena.getTimingQA().current?.delta<-.75);let from=await origin();assert.ok(from);await send('touchStart',[from]);for(const [dx,dy] of [[-6,12],[-10,26],[-4,40],[6,58],[0,78]]){await p.waitForTimeout(65);await send('touchMove',[{...from,x:from.x+dx,y:from.y+dy}]);}
 // Native touch dispatch can coalesce until the next rendered frame.
 await p.waitForFunction(from=>{const t=document.querySelector('#arena-swipe-trail'),r=t.getBoundingClientRect(),tip=t.querySelector('.swipe-trail-tip');return t.dataset.visible==='true'&&Math.abs(+tip.getAttribute('cx')-(from.x-r.left))<1&&Math.abs(+tip.getAttribute('cy')-(from.y+78-r.top-Math.min(148,Math.max(96,Math.min(r.width,r.height)*.35))))<1;},from);
 const trace=await p.evaluate(()=>{const t=document.querySelector('#arena-swipe-trail'),line=t.querySelector('.swipe-trail-core');return {enabled:t.dataset.trailEnabled,opacity:+getComputedStyle(t).opacity,color:getComputedStyle(line).stroke,width:getComputedStyle(line).strokeWidth,path:line.getAttribute('d'),points:t.dataset.points,pointer:getComputedStyle(t).pointerEvents,rect:{left:t.getBoundingClientRect().left,top:t.getBoundingClientRect().top},tip:{x:+t.querySelector('.swipe-trail-tip').getAttribute('cx'),y:+t.querySelector('.swipe-trail-tip').getAttribute('cy')}};});
 assert.equal(trace.enabled,'true');assert.equal(trace.opacity,.25);assert.equal(trace.color,'rgb(253, 137, 212)');assert.equal(trace.pointer,'none');assert.ok(parseFloat(trace.width)>3.3);assert.ok(trace.path.includes(' C')&&new Set(trace.points.split(' ').map(v=>v.split(',')[0])).size>=4);
 const lift=from.y+78-trace.rect.top-trace.tip.y;
 assert.ok(lift>=96&&lift<=148,'tip should float above the touch: '+lift);
 assert.ok(Math.abs(trace.tip.x-(from.x-trace.rect.left))<1);
 const drawn=trace.points.split(' ').map(pair=>pair.split(',').map(Number));
 assert.ok(Math.abs(drawn[0][1]+lift-(from.y-trace.rect.top))<.2);
 assert.ok(Math.abs(drawn.at(-1)[1]-drawn[0][1]-78)<.2);
 await p.screenshot({path:'/tmp/v129-actual-trail.png'});await send('touchEnd',[]);await p.waitForFunction(()=>hits.some(e=>e.side===0&&!e.serve));await p.waitForFunction(()=>document.querySelector('#arena-swipe-trail').dataset.visible==='false');
 // Editor cancel does not persist visual changes; reload restores values.
 await open();await pref.locator('summary').tap();await setField(pref,'[data-trail-opacity]',71);await close('cancel');assert.deepEqual(await p.evaluate(()=>ArenaSwipeMode.getTrailSettings()),custom);
 await p.reload();await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode?.getTrailSettings);await start();assert.equal((await hidden()).hidden,false);assert.deepEqual(await p.evaluate(()=>ArenaSwipeMode.getTrailSettings()),custom);
 await open();await pref.locator('summary').tap();await pref.locator('[data-trail-visible]').uncheck();await close('save');await start();await p.waitForFunction(()=>Arena.getTimingQA().current?.delta<-.75);from=await origin();await send('touchStart',[from]);await send('touchMove',[{...from,y:from.y+78}]);assert.equal(await p.locator('#arena-swipe-trail').getAttribute('data-visible'),'false');await send('touchEnd',[]);await p.waitForFunction(()=>hits.some(e=>e.side===0&&!e.serve));
 await open();await editor.locator('[data-layout-action=reset]').tap();assert.equal(await editor.locator('[data-key=bhToggle]').getAttribute('data-ghosted'),'true');await close('save');await start();assert.equal((await hidden()).hidden,true);assert.equal(await p.evaluate(()=>ArenaSwipeMode.getTrailSettings().opacity),42);
 await start('buttons');assert.equal(await p.locator('#bhToggle').isVisible(),false);
 await p.setViewportSize({width:844,height:390});await start('swipe');assert.equal((await hidden()).hidden,true);await open();await editor.locator('[data-layout-select]').selectOption('bhToggle');assert.equal(await editor.locator('[data-key=bhToggle]').getAttribute('data-ghosted'),'true');await close('cancel');
 await ctx.close();
 // Desktop gets its own optional BH toggle and the same visual settings.
 const desk=await b.newContext({viewport:{width:1100,height:700},ignoreHTTPSErrors:true}),q=await desk.newPage();q.on('pageerror',e=>errors.push(e.message));await q.goto(url);await q.waitForFunction(()=>window.ArenaCareer&&window.ArenaSwipeMode?.getTrailSettings);assert.equal(await q.locator('#desktopBhToggle').isVisible(),false);await q.locator('[data-view=settings]').first().click();const settings=q.locator('#arena-career .arena-desktop-bh-pref input');await settings.check();await q.evaluate(()=>{Arena.startMatch({mode:'singles',footwork:'auto',seed:42});ArenaCareer.hide()});assert.equal(await q.locator('#desktopBhToggle').isVisible(),true);await q.locator('#desktopBhToggle').click();assert.equal(await q.locator('#desktopBhToggle').getAttribute('aria-pressed'),'true');
 await q.evaluate(()=>Arena.openMenu());await q.locator('[data-view=settings]').first().click();await q.locator('#arena-career .arena-desktop-bh-pref input').uncheck();await q.evaluate(()=>{Arena.startMatch({mode:'singles',footwork:'auto',seed:42});ArenaCareer.hide()});assert.equal(await q.locator('#desktopBhToggle').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('V120 BH hidden-default, reveal/reset, trail color/width/opacity/hidden/cancel/reload and real contact PASS',JSON.stringify(trace));await desk.close();
}finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
