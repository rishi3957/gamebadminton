import {resolveGameStaticImports} from './game-imports.mjs';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
class E {
 constructor(id=''){this.listeners={};this.tagName='DIV';this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} emit(n,e){for(const fn of this.listeners[n]||[])fn(e)} setAttribute(){} setPointerCapture(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
const ids={};const get=id=>ids[id]??=new E(id);
const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;b.dataset.smartButton=({forehand:'attack',backhand:'defend',smash:'smash'})[x];return b});
const moveButtons=['up','down','left','right'].map(move=>{const b=new E();b.dataset.move=move;return b});
globalThis.document={...new E(),activeElement:new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s==='[data-move]'?moveButtons:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener,emit:E.prototype.emit};
globalThis.window={addEventListener(){},devicePixelRatio:1};globalThis.location={search:'?lite=1'};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.setInterval=()=>1;
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href)).replace("'./assets/athlete-head.js'",JSON.stringify(new URL('../assets/athlete-head.js',import.meta.url).href)).replace("'./assets/athlete-hand.js'",JSON.stringify(new URL('../assets/athlete-hand.js',import.meta.url).href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(new URL('../assets/athlete-limbs.js',import.meta.url).href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/action-camera.js',import.meta.url).href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/equipment-detail.js',import.meta.url).href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/court-presentation.js',import.meta.url).href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/shuttle-physics.js',import.meta.url).href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/match-rules.js',import.meta.url).href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/footwork-visual.js',import.meta.url).href));
src += '\nexport {begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}

modes[0].onclick();m.begin();
const touch=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
const ev=(changed,touches)=>({changedTouches:changed,touches,cancelable:true,preventDefault(){}});
const joy=get('joystick'),shot=shots.find(x=>x.dataset.mobileShot==='forehand');
let a=touch(11,100,58);joy.emit('touchstart',ev([a],[a]));assert(m.state().joyX>.5,'joystick touch moves');
let b=touch(12,300,600);shot.emit('touchstart',ev([b],[a,b]));document.emit('touchend',ev([b],[a]));assert(m.state().phase==='flight','second thumb serves immediately while joystick held');assert(m.state().joyX>.5,'shot release does not reset held joystick');
document.emit('touchend',ev([a],[]));assert(m.state().joyX===0&&m.state().joystickTouch===null,'release anywhere resets joystick');
joy.emit('touchstart',ev([a],[a]));document.emit('touchcancel',ev([a],[]));assert(m.state().joyX===0,'cancel resets joystick');
m.begin();m.shuttle.position.set(0,2.1,-3.8);m.launch(1,'clear',false,m.players[1],1,.58);let f=m.state().flight;
shot.emit('touchstart',ev([b],[b]));document.emit('touchend',ev([b],[]));assert(['clear','drop','drive','smash','net'].includes(m.state().queued),'early smart touch queues valid shot');
let n=0;for(;n<150&&m.state().flightFrom===1;n++)m.update(.02);
assert(m.state().flightFrom===0,'queued return executes after reaching ring');console.log('TOUCH REGRESSION PASS', {joystick:m.state().joyX,queued:m.state().queued,returnFrames:n,totalHits:m.state().totalHits});

const API=window.Arena;
assert(API&&API.version===1,'public integration API');
let updates=0;
const unsubscribe=API.on('drillUpdate',()=>updates++);
for(const kind of ['smash','net','defense','tutorial']){
 API.startMatch({mode:'practice',drill:kind,difficulty:0});
 m.launchDrillFeed();
 const f=m.state().flight;
 assert(f&&f.from===1,'drill feed starts');
 assert(API.getStats().drill===kind,'drill settings preserved');
 console.log('DRILL',kind,f.shot,f.duration.toFixed(2),API.getStats().practiceFeeds);
}
assert(updates>=4,'drill update from each feed');unsubscribe();

API.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});
API.startMatch({mode:'singles',target:7,difficulty:0});
m.hit('clear');m.finishPoint(1,'test point');
for(let i=0;i<100;i++)m.update(.03);
assert(m.state().phase==='ready'&&m.state().server===1,'remote opponent is not AI auto-served');
assert(API.receiveInput(1,{seq:1,action:'shot',shot:'clear',power:.58}),'remote serving input accepted');m.update(.03);
assert(m.state().flightFrom===1,'remote serve is authoritative');
const snap=API.getSnapshot();assert(snap.actors.length===4&&snap.shuttle.position.length===3,'serializable host snapshot');
assert(API.receiveInput(3,{action:'shot',shot:'smash'})===false,'unassigned slot cannot act');
API.connectNetwork({role:'guest',localSlot:1,sendInput:()=>{}});
API.startMatch({mode:'singles',target:7});
assert(API.applySnapshot(snap),'guest receives host snapshot');
assert(m.players[0].x===-snap.actors[1].x&&m.players[0].z===-snap.actors[1].z,'guest viewpoint mirrors correct local player');
assert(API.applySnapshot(snap)===false,'stale snapshots ignored');
API.disconnectNetwork();
console.log('NETWORK CORE PASS: remote serve, slot restriction, snapshot, guest mapping');

// Regression for user-reported doubles issue: the AI partner must not steal a
// reachable incoming shot, and the human must be able to return at the ring.
API.startMatch({mode:'doubles',target:7,difficulty:0});
m.players[0].x=.30;m.players[0].z=3.3;m.players[2].x=-2.3;m.players[2].z=4.8;
m.shuttle.position.set(0,2.6,-3.8);
m.launch(1,'clear',false,m.players[1],1,.58,{x:.35,z:3.9,duration:1.84});
assert(m.state().receiver==='YOU','reachable doubles shuttle belongs to human');
m.hit('clear',.58);
let frame=0;for(;frame<150&&m.state().flightFrom===1;frame++)m.update(.02);
assert(m.state().flightFrom===0&&m.state().totalHits===1&&m.state().partnerHits===0,'human returns reachable doubles shuttle without partner stealing it');
console.log('DOUBLES REACH PASS',{frame,human:m.state().totalHits,partner:m.state().partnerHits});

// Sprint consumes stamina; split-step is a short bounded movement action.
API.startMatch({mode:'singles',target:7,difficulty:0});
const beforeSprint=m.state().stamina;
get('sprint').emit('pointerdown',{pointerType:'mouse',cancelable:true,preventDefault(){}});
assert(m.state().stamina<beforeSprint,'sprint has stamina cost');
const afterSprint=m.state().stamina;
get('sprint').emit('pointerdown',{pointerType:'mouse',cancelable:true,preventDefault(){}});
assert(m.state().stamina===afterSprint,'sprint cooldown prevents repeated drain');
get('split').emit('pointerdown',{pointerType:'mouse',cancelable:true,preventDefault(){}});
assert(m.state().stamina<afterSprint,'split-step uses stamina');
API.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});
API.startMatch({mode:'singles',target:7,difficulty:0});
m.hit('clear');API.setNetworkConnected(false);
let stopped=API.getSnapshot();m.update(.10);let still=API.getSnapshot();
assert(JSON.stringify(stopped.shuttle.position)===JSON.stringify(still.shuttle.position),'local transport failure pauses host flight');
API.setNetworkConnected(true);m.update(.10);let continued=API.getSnapshot();
assert(JSON.stringify(still.shuttle.position)!==JSON.stringify(continued.shuttle.position),'reconnection resumes host flight');
API.disconnectNetwork();
console.log('FOOTWORK AND NETWORK PAUSE PASS');

// Standard 21-point scoring. Synthetic points directly exercise score rules,
// not claims of full gameplay or official tournament timing.
API.startMatch({mode:'singles',target:21,games:3,difficulty:0});
let intervalCount=0;
function award(side){
 const st=API.getStats();if(['interval','nextgame','point'].includes(st.phase)){for(let i=0;i<110&&API.getStats().phase!=='ready';i++)m.update(.03);}
 const ready=m.state();assert(!['result','ending'].includes(ready.phase),'match unfinished before awarded point');
 m.shuttle.position.set(0,2.0,3.2);
 m.launch(0,'clear',false,m.players[0]);
 m.finishPoint(side,'scoring fixture');
 if(API.getStats().phase==='interval')intervalCount++;
}
for(let i=0;i<20;i++){award(0);award(1);}
assert(API.getStats().gamesWon[0]===0,'20-all continues');
award(0);assert(API.getStats().gamesWon[0]===0&&API.getStats().points[0]===21,'21–20 continues');
award(0);assert(API.getStats().gamesWon[0]===1,'22–20 takes game');
for(let i=0;i<29;i++){award(0);award(1);}
award(1);assert(API.getStats().gamesWon[1]===1,'30–29 cap wins game');
for(let i=0;i<21;i++)award(0);
const scoring=API.getStats();
assert(scoring.gamesWon[0]===2&&scoring.gamesWon[1]===1,'best of three');
assert(JSON.stringify(scoring.gameScores)===JSON.stringify([[22,20],[29,30],[21,0]]),'all completed game scores recorded');
assert(intervalCount===3,'first 11-point interval once per game');
for(let i=0;i<100;i++)m.update(.03);
assert(API.getStats().phase==='result','deciding game finishes match');
console.log('21-POINT SCORING PASS',API.getStats().gameScores, 'intervals',intervalCount);

// Guest visuals interpolate between authoritative snapshots without changing
// the actual local slot coordinate used for score/state verification.
API.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});API.startMatch({mode:'singles',target:7});
m.hit('clear');m.update(.1);
const oldView=API.getSnapshot(),nextView=JSON.parse(JSON.stringify(oldView));
nextView.seq++;nextView.actors[1].x+=.7;nextView.actors[1].swingAge=.25;nextView.actors[1].swingMode='dry';
API.connectNetwork({role:'guest',localSlot:1,sendInput:()=>{}});API.startMatch({mode:'singles',target:7});
assert(API.applySnapshot(oldView),'guest initial snap');
const beforeX=m.players[0].root.position.x;
assert(API.applySnapshot(nextView),'new guest target');const exactX=m.players[0].x;
assert(Math.abs(exactX+nextView.actors[1].x)<1e-8,'authoritative actor coordinate immediately applied');
assert(Math.abs(m.players[0].root.position.x-beforeX)<1e-8,'visual coordinate does not jump');
m.guestTick(.03);assert(Math.abs(m.players[0].root.position.x-exactX)<Math.abs(beforeX-exactX),'guest visual interpolates toward target');
API.disconnectNetwork();
console.log('GUEST VISUAL SMOOTHING PASS');

// Guided lesson gates movement and real return outcomes; no feeds before
// successful manual joystick movement. Physical/contact position fixture is
// separate from the real browser lesson play-through.
API.startMatch({mode:'practice',drill:'tutorial',guided:true,difficulty:0,seed:823});
for(let i=0;i<150;i++)m.update(1/60);
assert(API.getTutorial().step===0&&m.state().phase==='ready'&&API.getStats().practiceFeeds===0,'guided feed waits for movement');
joy.emit('touchstart',ev([a],[a]));for(let i=0;i<40;i++)m.update(1/60);document.emit('touchend',ev([a],[]));
assert(API.getTutorial().step===1&&API.getTutorial().distance>=.8,'actual joystick movement advances lesson');
for(let j=0;j<5000&&API.getTutorial()?.step!==3;j++){
 const f=m.state().flight;
 if(f&&f.from===1&&m.state().phase==='flight'){
  m.players[0].x=f.plan.zone.x;m.players[0].z=f.plan.zone.z;
  if(!m.state().queued&&f.t/f.duration>.56)m.hit('clear',.58);
 }
 m.update(1/60);
}
assert(API.getTutorial().step===3&&API.getStats().practiceReturns>=3,'three real legal returns finish guided lesson');
get('lessonFinish').onclick();assert(API.getTutorial()===null&&m.state().phase==='menu','lesson return to menu');
API.startMatch({mode:'practice',drill:'tutorial',guided:true,difficulty:0});get('lessonSkip').onclick();assert(API.getTutorial()===null,'skip dismisses guide without ending practice');
for(let i=0;i<60;i++)m.update(1/60);assert(API.getStats().practiceFeeds>0,'skipping resumes ordinary practice');
console.log('GUIDED LESSON PASS: movement gate, contact, three legal returns, menu and skip');

// Exercise every authored shot clip through the actual animated rig, at a
// reachable contact position. Rendering is tested separately in Chromium.
const clips=['clear','forehand','backhand','drive','drop','net','smash','jumpSmash','backhandSmash','backhandDrop','shortServe','flickServe','lungeNet','diveNet'];
let worstContact=0;
for(const clip of clips){
 API.startMatch({mode:'singles',difficulty:1,footwork:'manual',seed:12});const p=m.players[0],v=m.shuttle.position.clone();p.root.updateMatrixWorld(true);const shoulder=p.arms[1].g.getWorldPosition(v.clone().set(0,0,0));const contact=shoulder.clone().add(v.set(.22,.21,-.62));
 m.beginStroke(p,clip,contact);p.root.updateMatrixWorld(true);const actual=p.racket.localToWorld(v.set(0,.63,0));const miss=actual.distanceTo(contact),posedShoulder=p.arms[1].g.getWorldPosition(v.clone()),limit=Math.max(0,posedShoulder.distanceTo(contact)-1.187);assert(miss<limit+.025,clip+' contact clamp error '+miss);const reachable=posedShoulder.clone().add(v.set(.22,.21,-.62));m.alignRacketAtContact(p,reachable);const reachableError=p.racket.localToWorld(v.set(0,.63,0)).distanceTo(reachable);worstContact=Math.max(worstContact,reachableError);assert(reachableError<.025,clip+' reachable contact error '+reachableError);
 let frames=0;for(;frames<80&&p.swing>0;frames++){m.update(1/60);for(const joint of [p.root,p.body,p.arms[1].g,p.arms[1].elbow,p.racket])assert(joint.quaternion.toArray().every(Number.isFinite),clip+' finite animation joints');}
 assert(p.swing===0&&frames>10,clip+' completes follow-through');
}
console.log('SHOT ANIMATION RIG PASS',{clips:clips.length,worstContact});

// Feedback is based on contact eligibility, not merely standing in a circle.
API.startMatch({mode:'singles',difficulty:1,footwork:'manual',seed:338});m.shuttle.position.set(0,2.5,-3.2);m.launch(1,'clear',false,m.players[1],1,.58,{x:.85,z:4.4,duration:1.88});
const markerFlight=m.state().flight;const h=m.players[0];h.x=-2.5;h.z=1.1;m.update(1/60);assert(API.getSnapshot().marker.state==='move','outside ring must be yellow');
h.x=markerFlight.plan.zone.x;h.z=markerFlight.plan.zone.z;m.update(1/60);assert(API.getSnapshot().marker.state==='wait','inside early must not be green');
let green=false,late=false;
for(let i=0;i<160&&m.state().phase==='flight';i++){m.update(1/60);const s=API.getSnapshot();if(s.marker.state==='hit'){assert(s.marker.color==='#78ff45','green only in actionable contact window');if(!green){h.swing=.4;h.swingAge=0;h.swingMode='dry';m.refreshContactMarker(m.liveFlight(),true);assert(API.getSnapshot().marker.state==='recover','racket cooldown must not show HIT NOW');h.swing=0;m.refreshContactMarker(m.liveFlight(),true);assert(API.getSnapshot().marker.state==='hit','green restored when racket is ready');}green=true;}if(s.marker.state==='late')late=true;}
assert(green&&late,'true contact window changes to green and missed window to red');console.log('MARKER TIMING PASS: yellow move, cyan wait, green contact, red late');
API.startMatch({mode:'singles',difficulty:1,footwork:'manual',seed:823});m.shuttle.position.set(0,2.5,-3.2);m.launch(1,'clear',false,m.players[1],1,.58,{x:.85,z:4.4,duration:1.88});m.hit('clear',.58);assert(m.state().queued===null&&m.players[0].swingMode==='dry','premature manual release cannot auto-hit later');
API.startMatch({mode:'singles',difficulty:1,footwork:'manual',seed:823});m.shuttle.position.set(0,2.5,-3.2);m.launch(1,'clear',false,m.players[1],1,.58,{x:.85,z:4.4,duration:1.88});const pendingEarly=m.state().flight;while(m.state().flightFrom===1&&pendingEarly.plan.t*pendingEarly.duration-m.state().flight.t>.24)m.update(1/60);m.hit('clear',.58);assert(m.players[0].swingMode==='windup'&&m.players[0].swing===0&&m.state().queued==='clear','near-window early input prepares without phantom swing');
const pending=m.state().flight;m.players[0].x=pending.plan.zone.x;m.players[0].z=pending.plan.zone.z;for(let i=0;i<140&&m.state().flightFrom===1;i++)m.update(1/60);
assert(m.state().flightFrom===0&&m.players[0].swingMode==='contact'&&m.state().totalHits===1,'queued input produces one actual contact');console.log('QUEUED STROKE PASS: prepare → single physical contact');

// Real key/pointer handlers must preserve a direction until the final source
// releases it, without doubling speed or keeping stale input after a blur.
API.startMatch({mode:'singles',target:21,difficulty:1,footwork:'manual',seed:12});
const key=(type,key,repeat=false)=>document.emit(type,{key,repeat,preventDefault(){}});
key('keydown','d');key('keydown','ArrowRight');key('keyup','d');
assert(m.state().moveKeys.includes('right'),'releasing D must not cancel held Right Arrow');
const xBefore=m.players[0].x;m.update(1/60);assert(m.players[0].x>xBefore,'held alias still drives player');
const rb=moveButtons.find(b=>b.dataset.move==='right'),pointer=id=>({pointerId:id,preventDefault(){}});
rb.emit('pointerdown',pointer(1));rb.emit('pointerdown',pointer(2));key('keyup','ArrowRight');
assert(m.state().moveKeys.includes('right'),'held pointer still controls after keyboard release');
rb.emit('pointerup',pointer(1));assert(m.state().moveKeys.includes('right'),'second pointer still held');
rb.emit('lostpointercapture',pointer(2));assert(!m.state().moveKeys.includes('right'),'last source releases movement');
// Exact W + ArrowUp overlap, verified in either release order.
for(const [first,second] of [['w','ArrowUp'],['ArrowUp','w']]){
 key('keydown','w');key('keydown','ArrowUp');key('keyup',first);
 assert(m.state().moveKeys.includes('up'),'releasing '+first+' must not cancel held '+second);
 key('keyup',second);assert(!m.state().moveKeys.includes('up'),'last up alias releases movement');
}
key('keydown','w');key('keydown','ArrowUp');m.clearMovement();assert(!m.state().moveKeys.length,'clear resets every input source');
key('keyup','w');key('keyup','ArrowUp');assert(!m.state().moveKeys.length,'late releases cannot resurrect movement');
console.log('MOVEMENT SOURCE REGRESSION PASS');

// A held charge is tied to the same flight, not whatever is playable when a
// finger/pointer releases. Simulate a deterministic outgoing->incoming change
// while the shot button is held, and retain the real event handlers.
function incomingAfterOutgoing(){
 m.shuttle.position.set(0,2.1,3.8);m.launch(0,'clear',false,m.players[0],1,.58);
}
function replaceWithIncoming(){
 m.shuttle.position.set(0,2.1,-3.8);m.launch(1,'clear',false,m.players[1],1,.58);
 // Fixture represents a completed outgoing flight and recovered hitter.
 m.players[0].swing=0;
}
const chargePointer=(id)=>({pointerId:id,pointerType:'mouse',cancelable:true,preventDefault(){}});
API.startMatch({mode:'singles',target:21,difficulty:0,footwork:'auto',seed:5});
const realNow=performance.now.bind(performance);let fakeNow=realNow();
performance.now=()=>fakeNow;
try{incomingAfterOutgoing();shot.emit('touchstart',ev([b],[b]));fakeNow+=800;replaceWithIncoming();
document.emit('touchend',ev([b],[]));}finally{performance.now=realNow;}
assert(m.state().queued===null,'touch hold must not commit against replacement flight');
incomingAfterOutgoing();shot.emit('pointerdown',chargePointer(44));replaceWithIncoming();
document.emit('pointerup',chargePointer(44));
assert(m.state().queued===null,'pointer hold must not commit against replacement flight');
incomingAfterOutgoing();key('keydown','k');replaceWithIncoming();key('keyup','k');
assert(m.state().queued===null,'keyboard charge also rejects replacement flight');
shot.emit('touchstart',ev([b],[b]));document.emit('touchcancel',ev([b],[]));document.emit('touchend',ev([b],[]));
assert(m.state().queued===null,'cancelled touch never commits');
const back=shots.find(x=>x.dataset.mobileShot==='backhand'),smash=shots.find(x=>x.dataset.mobileShot==='smash');
document.elementFromPoint=()=>({closest:()=>smash});
back.emit('touchstart',ev([b],[b]));document.emit('touchmove',ev([b],[b]));document.emit('touchend',ev([b],[]));
assert(m.state().queued&&m.state().queued!=='smash','Defend stays defensive when sliding over another smart control');
replaceWithIncoming();delete document.elementFromPoint;
console.log('SHOT CHARGE FLIGHT TOKEN PASS');


// Independent local normal AI matches: the browser module, real key handlers,
// manual movement and contact timing only; no synthetic point awards, forced
// player placement or networking. DOM is mocked, so this is engine evidence.
for(const mode of ['singles','doubles']){
 API.startMatch({mode,target:21,games:1,difficulty:1,footwork:'manual',camera:'behind',seed:4821});
 const active=new Set();const applyKeys=keys=>{for(const k of active)if(!keys.includes(k)){key('keyup',k);active.delete(k);}for(const k of keys)if(!active.has(k)){key('keydown',k);active.add(k);}};
 let alerts=0,commands=0,servePoint=-1,shotToken='',frames=0,sawAI=false;
 for(;frames<80000;frames++){
  const snap=API.getSnapshot(),a=snap.actors[0],sum=snap.points[0]+snap.points[1];if(snap.phase==='result')break;
  if(snap.phase==='ready'&&snap.serverSlot===0&&servePoint!==sum){servePoint=sum;applyKeys([]);key('keydown',' ');key('keyup',' ');}
  let keys=[];
  if(snap.phase==='flight'&&snap.flightFrom===1){sawAI=true;if(snap.receiverSlot===0&&snap.marker.visible){
   const dx=snap.marker.x-a.x,dz=snap.marker.z-a.z;
   if(Math.abs(dx)>.20)keys.push(dx>0?'d':'a');if(Math.abs(dz)>.20)keys.push(dz>0?'s':'w');
   if(snap.marker.state==='hit'){alerts++;const token=sum+':'+snap.rally;if(token!==shotToken){shotToken=token;applyKeys([]);key('keydown','e');key('keyup','e');keys=[];commands++;}}
  }}
  applyKeys(keys);m.update(1/60);
 }
 applyKeys([]);const stats=API.getStats();
 assert(frames<80000&&stats.phase==='result',mode+' full manual 21-point match finishes');
 assert(sawAI&&alerts>0&&commands>0&&stats.totalHits>0,mode+' live AI returns and actual local shots');
 assert(Math.max(...stats.points)>=21&&stats.gamesWon.reduce((a,b)=>a+b,0)===1,mode+' real result reached 21+');
 if(mode==='doubles')assert(stats.partnerHits>0,'AI partner covers and returns during a real doubles rally');
 console.log('NORMAL AI 21-POINT ENGINE PASS', {mode,score:stats.points,hits:stats.totalHits,partner:stats.partnerHits,longest:stats.longestRally,commands,frames});
}


// CPU tactical selections must represent their shot names: a smash is a
// descending attack, not a rising trajectory simply labelled "smash".
function inspectTactic({mode,difficulty,seed,ball,foeDepth}){
 API.startMatch({mode,target:21,difficulty,seed});
 const [human,cpu,partner]=m.players;human.x=1.9;human.z=foeDepth;partner.x=-1.9;partner.z=foeDepth;
 cpu.x=ball[0];cpu.z=ball[2];
 const a=m.shuttle.position.set(...ball).clone(),choice=m.tacticalShot(cpu,1,a),b=a.clone().set(choice.x,.035,choice.z);
 const path=m.trajectory(a,b,choice.duration),f={a,b:path.landing,...path,duration:choice.duration};
 return {choice,f,cross:m.netCrossing(f)};
}
const repro=inspectTactic({mode:'singles',difficulty:0,seed:442,ball:[-2.4,2.15,-1],foeDepth:1.5});
assert(repro.choice.shot!=='smash'||repro.f.vy<=0&&repro.cross.p.y>1.55,'CPU must not choose an upward or net-blocked smash at low contact');
const tacticalShots=new Set();let samples=0,smashes=0,ordinaryFaults=0;
for(const mode of ['singles','doubles'])for(const difficulty of [0,1,2,3])for(const foeDepth of [1.5,5.5])for(const ball of [[-2.4,2.15,-1],[.5,1.1,-1.6],[1.2,1.7,-3.2],[0,2.35,-4.3]])for(const seed of [1,321,442,287341]){
 const {choice,f,cross}=inspectTactic({mode,difficulty,seed,ball,foeDepth});samples++;tacticalShots.add(choice.shot);
 if(choice.shot==='smash'){smashes++;assert(f.vy<=0&&cross&&cross.p.y>1.55,'all selected smashes in fixture must descend and clear net');}
 if(!m.legalLanding(f)||!cross||cross.p.y<=1.55)ordinaryFaults++;
}
assert(smashes>0,'preserve viable CPU smashes');
assert(['net','drop','clear','drive','smash'].every(x=>tacticalShots.has(x)),'CPU still uses all five tactical shot families across court states');
assert(ordinaryFaults>0,'do not remove ordinary CPU aim error');
console.log('CPU TACTICAL SHOT PASS',{samples,smashes,shotFamilies:[...tacticalShots].sort(),ordinaryFaults});

// A legal contact on an exhausted, undercharged net shot can land before
// crossing the net. It must award the OTHER side, not the hitter.
for(const mode of ['singles','doubles']){
 API.startMatch({mode,target:21,difficulty:0,footwork:'manual',seed:442});
 const human=m.players[0],cpu=m.players[1];m.shuttle.position.set(.35,1.85,-1.35);
 m.launch(1,'net',false,cpu,1,.58,{x:.4,z:1.1,duration:.93},'net');
 const f=m.state().flight;human.x=f.plan.zone.x;human.z=f.plan.zone.z;
 let frames=0;while(m.state().phase==='flight'&&m.state().flightFrom===1&&frames<180){
  m.update(1/60);frames++;
  if(API.getSnapshot().marker.state==='hit'){m.setStamina(0);m.hit('net',.06);break;}
 }
 const returned=m.state().flight;
 assert(returned?.from===0&&returned.b.z>0,'fixture must make an actual contact and land on own half: '+mode);
 while(m.state().phase==='flight'&&m.state().flightFrom===0&&frames<300){m.update(1/60);frames++;}
 assert(m.state().phase==='point'&&m.state().points[0]===0&&m.state().points[1]===1,'same-half return must award opponent: '+mode);
 assert(get('callout').textContent.includes('NET FAULT'),'same-half landing reports net fault: '+mode);
 console.log('OWN HALF NET FAULT PASS',{mode,landing:returned.b.toArray(),points:m.state().points});
}

// City selection is local visual metadata. With identical inputs and seed,
// all venue choices must produce an identical fixed-step match trajectory.
function cityTrace(venue,source='cup'){
 API.startMatch({mode:'singles',target:21,games:3,difficulty:0,footwork:'manual',seed:442,source,venue});
 const id=API.getVenue().id; m.hit('clear',.58);const trace=[];
 for(let i=0;i<480;i++){
  m.update(1/60);
  if(i%4===0){const s=API.getSnapshot();trace.push([s.tick,s.phase,s.points,s.gamesWon,s.elapsedGame,s.shuttle.position,s.marker,s.actors.map(a=>[a.x,a.z,a.vx,a.vz,a.stroke])]);}
 }
 return {id,trace};
}
const neutralTrace=cityTrace('centre','quick');
for(const venue of ['delhi','jakarta','seoul','tokyo']){
 const themed=cityTrace(venue);assert(themed.id===venue,'local cup city applied');
 assert(JSON.stringify(themed.trace)===JSON.stringify(neutralTrace.trace),'venue must not alter deterministic play: '+venue);
}
assert(cityTrace('tokyo','quick').id==='centre','quick ignores prior cup venue');
assert(cityTrace('invalid').id==='centre','unknown venue falls back to centre');
console.log('CITY VENUE PHYSICS INVARIANCE PASS: four city traces, Quick and unknown reset');
