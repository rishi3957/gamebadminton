// Standard gamepad API fixture in a real Chromium game entry point. Fixed
// schedule only: actual contacts, service rules, movement and flight solver.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out='/tmp/v158-controller';fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.wav':'audio/wav'};
(async()=>{
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(path.basename(f)==='game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+`
window.padPoll=(n=0)=>{for(let i=0;i<n;i++){gamepadInput.poll(performance.now());if(!paused)advanceSimulation(1/60);}gamepadInput.poll(performance.now());};
window.padContact=()=>({eligible:!!flight&&flight.from===1&&legalLanding(flight)&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration),x:human.x,z:human.z,h:shuttle.position.y,shot:flight?.shot,landing:flight?.b?{x:flight.b.x,z:flight.b.z}:null,phase,paused,queue:queuedSmartIntent?.action??null});
window.padDraw=()=>{if(renderer)renderer.render(scene,camera);else drawSoftware();};`;res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
try{
 for(const config of [{width:1280,height:800,mobile:false},{width:844,height:390,mobile:true},{width:390,height:844,mobile:true}]){
 const ctx=await browser.newContext({viewport:{width:config.width,height:config.height},hasTouch:config.mobile,isMobile:config.mobile}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
 await page.addInitScript(()=>{window.qaPad={index:0,id:'QA Controller',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>qaPad.connected?[qaPad]:[]});window.padPress=(i,down)=>{qaPad.buttons[i]={pressed:down,value:+down};};});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?lite=1&timingqa=1');await page.waitForFunction(()=>window.Arena&&window.ArenaCareer&&window.ArenaController&&window.padPoll);
 const start=async(o={})=>page.evaluate(o=>{Arena.openMenu();qaPad.connected=true;qaPad.axes.fill(0);for(let i=0;i<17;i++)padPress(i,false);ArenaSwipeMode.set('swipe');window.events=[];if(!window.bound){Arena.on('shot',e=>events.push(e));window.bound=true;}Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off',camera:'behind',footwork:'manual',...o});ArenaCareer.hide();padPoll();},o);
 const press=async(i,down)=>page.evaluate(([i,down])=>{padPress(i,down);padPoll();},[i,down]);
 const axes=async(arr,n=0)=>page.evaluate(([arr,n])=>{qaPad.axes=arr;padPoll(n)},[arr,n]);
 const read=()=>page.evaluate(()=>({contact:padContact(),input:ArenaController.getState(),events:[...events]}));
 await start();assert.equal((await read()).input.connected,true);
 await axes([.09,.09,0,0],6);const idle=await read();assert.equal(idle.input.move.x,0);
 await axes([-.85,0,0,0],12);const moving=await read();assert.ok(Math.hypot(moving.contact.x-idle.contact.x,moving.contact.z-idle.contact.z)>.25,JSON.stringify({idle,moving}));await axes([0,0,0,0]);
 // Hold does not serve yet, disconnect cancels release, Start pauses/resumes only once.
 await press(2,true);assert.equal((await read()).input.charging,'defend');assert.equal((await read()).events.length,0);await page.evaluate(()=>{qaPad.connected=false;padPoll();});assert.equal((await read()).input.charging,null);await page.evaluate(()=>{padPress(2,false);qaPad.connected=true;padPoll();});assert.equal((await read()).events.length,0);
 await press(9,true);assert.equal((await read()).contact.paused,true);await page.evaluate(()=>padPoll());assert.equal((await read()).contact.paused,true);await press(9,false);await press(9,true);assert.equal((await read()).contact.paused,false);await press(9,false);
 await axes([0,0,-1,0]);await press(2,true);await page.waitForTimeout(250);await press(2,false);const left=await read();assert.equal(left.contact.phase,'flight');assert.equal(left.events.at(-1).stroke,'shortServe');
 await start();await axes([0,0,1,0]);await press(2,true);await page.waitForTimeout(250);await press(2,false);const right=await read();assert.equal(right.events.at(-1).stroke,'shortServe');assert.ok(Math.abs(right.contact.landing.x-left.contact.landing.x)>1.2,JSON.stringify({left,right}));
 // Practice feed must be physically reachable. Controller smash uses the
 // same high/low contextual gate and cannot manufacture a hit from the menu.
 await start({mode:'practice',drill:'lift',shotTraining:true,footwork:'auto'});
 const reach=await page.evaluate(()=>{for(let i=0;i<800;i++){if(padContact().eligible&&padContact().h<1.45)return padContact();padPoll(1);}return null;});assert.ok(reach,'actual reachable feed');
 await press(1,true);await press(1,false);const low=await read();const returned=low.events.find(e=>e.slot===0&&!e.serve);assert.ok(returned,'controller hit actual low feed');assert.notEqual(returned.stroke,'smash');assert.notEqual(returned.stroke,'jumpSmash');
 if(!config.mobile){await start();await page.keyboard.press('Space');assert.equal((await read()).events.at(-1).stroke,'flickServe');}
 if(config.mobile){
  await start();await page.evaluate(()=>{Arena.openMenu();ArenaSwipeMode.set('buttons');ArenaController.setTouchAim(true);Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off',camera:'behind',footwork:'manual'});ArenaCareer.hide();padPoll();});
  const stick=page.locator('#aimStick');await stick.waitFor({state:'visible'});const rect=await stick.boundingBox();assert(rect.width>50&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=config.width+1&&rect.y+rect.height<=config.height+1,JSON.stringify(rect));
  const overlaps=await page.evaluate(()=>{const a=document.querySelector('#aimStick').getBoundingClientRect();return [...document.querySelectorAll('.mobile-controls button,#assist,#joystick')].filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width&&r.height&&c.display!=='none'&&c.visibility!=='hidden'&&r.left<a.right-1&&r.right>a.left+1&&r.top<a.bottom-1&&r.bottom>a.top+1}).map(e=>e.id||e.dataset.smartButton);});assert.deepEqual(overlaps,[],'Optional AIM must not intercept existing buttons');
  const cdp=await ctx.newCDPSession(page),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const pt={x:rect.x+rect.width*.50,y:rect.y+rect.height*.50,id:44};await send('touchStart',[pt]);await send('touchMove',[{...pt,x:pt.x-rect.width*.33}]);await send('touchEnd',[]);
  const aim=await page.evaluate(()=>ArenaController.getState().touchAim);assert.ok(aim.x<-.5,JSON.stringify({config,rect,aim}));assert.equal(await stick.getAttribute('data-aim-latched'),'true');
  await page.locator('.touch-shot[data-smart-button=defend]').tap();const touch=await read();assert.equal(touch.events.at(-1).stroke,'shortServe');assert.equal(touch.input.touchAim.x,0);assert.ok(touch.contact.landing.x!==right.contact.landing.x);
  await page.evaluate(()=>padDraw());await page.screenshot({path:out+'/'+config.width+'-touch.png'});
  await page.evaluate(()=>{Arena.openMenu();ArenaSwipeMode.set('swipe');});assert.equal(await stick.isVisible(),false);
 }
 // Guest packet contains bounded independent aim (no fabricated swipe or
 // automatic shot); actual host gate remains authoritative.
 await start();await page.evaluate(()=>{window.sent=[];Arena.connectNetwork({role:'guest',localSlot:1,sendInput:e=>sent.push(e)});const s=Arena.getSnapshot();Arena.applySnapshot({...s,phase:'ready',serverSlot:1,server:1,seq:900});padPoll();});
 await axes([0,0,1,-.4]);await press(2,true);await press(2,false);
 const packet=await page.evaluate(()=>sent.find(e=>e.action==='shot'));assert.ok(packet?.stickAim&&Math.abs(packet.stickAim.x)>.5&&!packet.swipe,JSON.stringify(packet));
 const remote=await page.evaluate(pkt=>{Arena.disconnectNetwork();Arena.openMenu();qaPad.axes.fill(0);for(let i=0;i<17;i++)padPress(i,false);Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:42,graphics:'low',broadcastIntro:'off',camera:'behind',footwork:'auto'});events.length=0;padPoll();const id=Arena.getSnapshot().matchId;Arena.receiveInput(1,{...pkt,matchId:id,seq:1});padPoll(2);return {phase:padContact().phase,events:events.length};},packet);assert.equal(remote.phase,'ready');assert.equal(remote.events,0);
 await page.keyboard.press('Space');
 const host=await page.evaluate(pkt=>{const id=Arena.getSnapshot().matchId;let sent=false;for(let i=0;i<800;i++){const s=Arena.getSnapshot();if(s.phase==='flight'&&s.flightFrom===0){Arena.receiveInput(1,{moveX:0,moveZ:0,assist:true});if(!sent){sent=Arena.receiveInput(1,{...pkt,matchId:id,seq:2});}}if(events.some(e=>e.slot===1&&!e.serve))return {sent,event:events.find(e=>e.slot===1&&!e.serve),landing:padContact().landing};padPoll(1);}return null;},packet);assert.ok(host?.sent&&host?.event&&host.landing,JSON.stringify(host));
 assert.deepEqual(errors,[]);console.log('V158 REAL BROWSER CONTROLLER',config.width,config.height,JSON.stringify({move:moving.contact.x-idle.contact.x,left:left.contact.landing,right:right.contact.landing,return:returned.stroke,packet}));await ctx.close();
 }
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
