/* Real game logic + render transforms, official singles/doubles service
 * court parity. Test-only score fixtures do not change gameplay stance,
 * serve planning, movement, guest snapshot handling or replay renderer. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),native=process.env.ARENA_SERVICE_NATIVE==='1',out=process.env.ARENA_ARTIFACTS||'/tmp/v94-service-diagonal-'+(native?'native':'lite');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp'};
const fixture=`
window.qaServiceState=()=>{const snap=arenaSnapshot();return {phase,mode,server,points:[...points],gameNumber,courtEnd,serving:players.indexOf(serverActor()),receiver:players.indexOf(readyReceiverActor()),right:rightServer.map(p=>players.indexOf(p)),logical:players.map(p=>({x:p.x,z:p.z,side:p.side,visible:p.root.visible})),roots:players.map(p=>p.root.position.toArray()),feet:players.map(p=>p.pro&&p.root.visible?['LeftFoot','RightFoot'].map(k=>p.pro.bones[k].getWorldPosition(v()).toArray()):null),targets:players.map(p=>p.footTargets?.map(t=>t?.position?[t.position.x,t.position.y,t.position.z]:null)??null),ring:serverRing.position.toArray(),zone:serviceZone.position.toArray(),origin:serviceOrigin.position.toArray(),shuttle:shuttle.position.toArray(),snap};};
window.qaServiceReady=(m,score,side,right=[0,1],game=1,end=0)=>{
 Arena.startMatch({mode:m,target:21,difficulty:0,graphics:'low',broadcastIntro:'off',broadcastReplay:'off',games:3,footwork:'manual',seed:42});
 // Deliberately leave render roots in old rally positions before the
 // production ready() transition; no simulated tick may hide a stale pose.
 for(const p of players)if(p.root.visible){p.x=2.35;p.z=p.side*5.6;animatePlayer(p,0)}
 points=score.slice();server=side;rightServer=right.map(i=>players[i]);gameNumber=game;courtEnd=end;ready();return qaServiceState();
};
window.qaServiceServe=()=>{const s=serverActor(),r=readyReceiverActor(),p=players.indexOf(r);let replay=null;const off=Arena.on('replayFrame',e=>{if(e.anchor)replay={frame:e.frame,visual:e.visual?.actors.map(a=>({root:a.root.p,visible:a.visible}))}});launch(server,'drop',true,s,1,.58);off();return {phase,serverSlot:players.indexOf(s),receiver:p,flightReceiver:players.indexOf(flight?.receiver),serviceReceiver:flight?.serviceReceiverSlot,legal:flight?.serviceLegal,landingLegal:flight&&legalLanding(flight),landing:flight?.b.toArray(),start:flight?.a.toArray(),replay}};
window.qaServiceAward=winner=>{if(phase==='ready')launch(server,'drop',true,serverActor(),1,.58);finishPoint(winner,'fixture rally');pointTimer=0;update(1/60);return qaServiceState()};
window.qaGuestBoot=slot=>{Arena.openMenu();Arena.connectNetwork({role:'guest',localSlot:slot});Arena.startMatch({mode:'doubles',target:21,difficulty:0,graphics:'low',multiplayer:true});return qaServiceState()};
window.qaGuestApply=s=>{Arena.applySnapshot(s);return qaServiceState()};
window.qaHostPartners=()=>{Arena.openMenu();Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1,2,3]});Arena.startMatch({mode:'doubles',target:21,difficulty:0,graphics:'low',multiplayer:true});
 const seq=[0,0,0,0];for(let i=0;i<100;i++){if(i%5===0)for(const slot of [1,2,3])Arena.receiveInput(slot,{seq:++seq[slot],moveX:slot===1?-1:1,moveZ:-1,assist:false});update(1/60)}const near=qaServiceState();
 for(let i=0;i<142;i++){if(i%5===0)for(const slot of [1,2,3])Arena.receiveInput(slot,{seq:++seq[slot],moveX:slot===1?-1:0,moveZ:1,assist:false});update(1/60)}const far=qaServiceState(),serve=qaServiceServe();Arena.disconnectNetwork();return {near,far,serve}};
window.qaServiceSightline=()=>{
 Arena.openMenu();Arena.connectNetwork({role:'host',localSlot:0,remoteSlots:[1,2,3]});Arena.startMatch({mode:'doubles',target:21,difficulty:0,graphics:'low',multiplayer:true});
 const serving=serverActor(),receiving=readyReceiverActor(),s={x:serving.x+.12,z:serving.z-serving.side*.37},place=(p,t)=>{p.x=s.x+(receiving.x-s.x)*t;p.z=s.z+(receiving.z-s.z)*t;animatePlayer(p,0)};
 place(partner,.20);place(cpu2,.80);
 const blocked=()=>[partner,cpu2].map(p=>servicePartnerObstructs(p,serving,receiving));
 const before=blocked();Arena.receiveInput(2,{seq:1,action:'jump'});const jumpedBefore=remoteControls.get(2).jumpUntil>clock;update(1/60);const free=blocked();
 keyboardCharge={key:'q',type:'drop',started:performance.now(),token:'serve'};update(1/60);const clear=blocked(),calm=remoteControls.get(2).jumpUntil<=clock;
 Arena.receiveInput(2,{seq:2,action:'jump'});Arena.receiveInput(2,{seq:3,action:'sprint'});const blockedAction=remoteControls.get(2).jumpUntil<=clock&&remoteControls.get(2).boostUntil<=clock;
 const old=partner.x;for(let i=0;i<12;i++){if(i%4===0)Arena.receiveInput(2,{seq:4+i,moveX:1,moveZ:0,assist:false});update(1/60)}const blockedIntoLine=!blocked()[0];const clearX=partner.x;for(let i=0;i<12;i++){if(i%4===0)Arena.receiveInput(2,{seq:20+i,moveX:-1,moveZ:0,assist:false});update(1/60)}const moved=Math.abs(partner.x-clearX)>.05;
 keyboardCharge=null;const serve=qaServiceServe();Arena.receiveInput(2,{seq:100,action:'jump'});const rallyJump=remoteControls.get(2).jumpUntil>clock;Arena.disconnectNetwork();return {before,jumpedBefore,free,clear,calm,blockedAction,blockedIntoLine,moved,serve,rallyJump};
};
window.qaServiceImage=()=>{updateCamera(0,true);paintCourtWorld();if(renderer){const cam=new THREE.PerspectiveCamera(42,canvas.width/canvas.height,.1,80);cam.position.set(0,15,11);cam.lookAt(0,0,0);renderer.render(scene,cam)}else drawSoftware();return canvas.toDataURL('image/png')};
`;
const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let b=fs.readFileSync(f);if(route==='/game.js')b=b.toString().replaceAll('requestAnimationFrame(tick)','void 0')+'\n'+fixture;res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(b)}catch{res.writeHead(404).end()}});
const near=(a,b,t=1e-6)=>Math.abs(a-b)<t;
function legal(s,a,parity=s.points[s.server]){const p=s.logical[a],sign=p.side*(parity%2===0?1:-1),w=s.mode==='doubles'?3.05:2.59,back=s.mode==='doubles'?5.94:6.70;return p.x*sign>.02&&p.x*sign<w-.02&&p.z*p.side>2&&p.z*p.side<back-.02;}
function check(s,label,initial=true){
 assert.equal(s.phase,'ready',label);assert.ok(s.serving>=0&&s.receiver>=0&&s.serving!==s.receiver,label+' roles');assert.equal(s.logical[s.serving].side,s.server===0?1:-1,label+' serving team');assert.equal(s.logical[s.receiver].side,-s.logical[s.serving].side,label+' receiving team');
 assert.ok(legal(s,s.serving)&&legal(s,s.receiver),label+' serve and receiver legal');assert.equal(Math.sign(s.logical[s.serving].x),-Math.sign(s.logical[s.receiver].x),label+' diagonal');
 for(const [i,a]of s.logical.entries())if(a.visible){assert.ok(a.z*a.side>0,label+' correct end');assert.ok(near(s.roots[i][0],a.x)&&near(s.roots[i][2],a.z),label+' immediate visible root '+i);
  if(i===s.serving||i===s.receiver){const parity=s.points[s.server],sign=a.side*(parity%2===0?1:-1);for(const foot of s.feet[i]||[])assert.ok(foot[0]*sign>0&&foot[2]*a.side>1.98,label+' actual visible foot diagonal '+i+' '+foot);}
 }
 const p=s.logical[s.serving];assert.ok(near(s.ring[0],p.x)&&near(s.ring[2],p.z),label+' service ring follows actual server');assert.equal(Math.sign(s.zone[0]),Math.sign(s.logical[s.receiver].x),label+' target service zone');assert.equal(Math.sign(s.origin[0]),Math.sign(p.x),label+' origin zone');if(initial)assert.ok(s.shuttle[0]*p.x>0&&s.shuttle[2]*p.side>0,label+' shuttle held in correct court');
}
(async()=>{fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:native?['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']:['--no-sandbox','--disable-webgl']});try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/THREE\.WebGLProgram|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 await p.goto('http://127.0.0.1:'+server.address().port+'/?quality=low&profile=1'+(native?'':'&lite=1'));await p.waitForFunction(()=>window.qaServiceState&&window.ArenaCareer&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
 const capture=async name=>{const data=await p.evaluate(()=>qaServiceImage());fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));};
 for(const mode of ['singles','doubles'])for(const side of [0,1])for(const parity of [0,1]){
  const score=side===0?[parity,3]:[3,parity],s=await p.evaluate(({mode,score,side})=>qaServiceReady(mode,score,side),{mode,score,side});check(s,mode+' '+side+' '+parity);if(side===0)await capture(mode+'-'+(parity?'odd':'even'));const serve=await p.evaluate(()=>qaServiceServe());assert.equal(serve.phase,'flight');assert.equal(serve.flightReceiver,s.receiver);if(mode==='doubles')assert.equal(serve.serviceReceiver,s.receiver);assert.equal(serve.legal,true);assert.ok(serve.start[0]*serve.landing[0]<0&&serve.start[2]*serve.landing[2]<0,'actual serve aims diagonally');if(serve.landingLegal)assert.ok(Math.abs(serve.landing[2])>=1.98-.022&&Math.abs(serve.landing[2])<=(mode==='doubles'?5.94:6.70)+.022,'actual legal service depth');if(native){assert.ok(serve.replay?.visual);for(const [i,a]of serve.replay.frame.actors.entries())if(a.visible)assert.ok(near(serve.replay.visual[i].root[0],a.x)&&near(serve.replay.visual[i].root[2],a.z),'exact replay service anchor');}
 }
 // Actual score progression and doubles right/left rotation; server stays
 // same athlete on retained service but changes box on every point.
 let s=await p.evaluate(()=>qaServiceReady('doubles',[0,0],0));check(s,'doubles start');const same=s.serving;s=await p.evaluate(()=>qaServiceAward(0));check(s,'retain odd');assert.equal(s.serving,same);s=await p.evaluate(()=>qaServiceAward(1));check(s,'side out odd');assert.equal(s.serving,3);s=await p.evaluate(()=>qaServiceAward(1));check(s,'rival retain even');assert.equal(s.serving,3);s=await p.evaluate(()=>qaServiceAward(0));check(s,'side out even');assert.equal(s.serving,2);
 // Game change and deciding-game interval: the world remains normalized
 // to the local athlete near camera; parity and actual roles remain legal.
 s=await p.evaluate(()=>qaServiceReady('doubles',[20,8],0));s=await p.evaluate(()=>qaServiceAward(0));check(s,'Game 2');assert.equal(s.gameNumber,2);assert.equal(s.courtEnd,1);assert.deepEqual(s.points,[0,0]);
 s=await p.evaluate(()=>qaServiceReady('doubles',[10,8],0,[0,1],3,0));s=await p.evaluate(()=>qaServiceAward(0));check(s,'deciding-game change ends');assert.equal(s.gameNumber,3);assert.equal(s.courtEnd,1);assert.equal(s.points[0],11);
 // Host input: unrestricted partners cross center and approach net, then
 // retreat behind back doubles service line without leaving own court.
 const partners=await p.evaluate(()=>qaHostPartners());check(partners.near,'host near',false);check(partners.far,'host far',false);
 for(const i of [2,3]){const a=partners.near.logical[i],b=partners.far.logical[i];assert.ok(a.x*a.side>.2&&a.z*a.side<1.98&&a.z*a.side>=.84,'both partners can cross and approach net');assert.ok(b.z*b.side>5.94&&b.z*b.side<=6.55,'both partners can retreat beyond service strip');}
 assert.equal(partners.serve.serviceReceiver,partners.far.receiver);assert.equal(partners.serve.flightReceiver,partners.far.receiver);const sightline=await p.evaluate(()=>qaServiceSightline());assert.deepEqual(sightline.before,[true,true]);assert.deepEqual(sightline.free,[true,true],'partners free before actual delivery');assert.deepEqual(sightline.clear,[false,false]);assert.ok(sightline.jumpedBefore&&sightline.calm&&sightline.blockedAction&&sightline.blockedIntoLine&&sightline.moved&&sightline.rallyJump,JSON.stringify(sightline));
 // Actual authority snapshots mirrored for every guest. Intentionally omit
 // the point phase: next ready packet must snap on score/assignment and
 // cannot interpolate a required athlete or held shuttle across center.
 const {AuthoritativeMatch}=await import('../server/authoritative-match.mjs');
 for(const mode of ['singles','doubles'])for(const slot of mode==='singles'?[1]:[1,2,3]){
  const boot=await p.evaluate(slot=>qaGuestBoot(slot),slot);check(boot,'guest provisional '+slot);assert.equal(boot.server,slot%2===1?1:0);
  const m=new AuthoritativeMatch({seed:41,mode,target:21});let a=m.snapshot();s=await p.evaluate(a=>qaGuestApply(a),a);check(s,'guest '+mode+' '+slot+' initial');m.finishPoint(0,'fixture');m.ready();a=m.snapshot();s=await p.evaluate(a=>qaGuestApply(a),a);check(s,'guest '+mode+' '+slot+' skipped point odd');m.finishPoint(1,'fixture');m.ready();a=m.snapshot();s=await p.evaluate(a=>qaGuestApply(a),a);check(s,'guest '+mode+' '+slot+' switched side');await p.evaluate(()=>Arena.disconnectNetwork());
 }
 assert.deepEqual(errors,[]);console.log('V94 STRICT SERVICE DIAGONAL PASS',JSON.stringify({native,partnerNear:partners.near.logical,partnerFar:partners.far.logical,sightline,errors}));
 }finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
