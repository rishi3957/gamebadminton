import {resolveGameStaticImports} from './game-imports.mjs';
import {solveTrajectory,netCrossingPosition,tryTapeGraze,legalLandingPure,landingFaultReason,samplePosition} from '../server/shuttle-physics.js';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
class E {
 constructor(id=''){this.listeners={};this.tagName='DIV';this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';const classes=new Set();this.classList={add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},toggle(x,force){const on=force??!classes.has(x);on?classes.add(x):classes.delete(x);return on;},contains(x){return classes.has(x)}};this.attrs={};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} emit(n,e){for(const fn of this.listeners[n]||[])fn(e)} setAttribute(k,v){this.attrs[k]=v} setPointerCapture(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
const ids={};const get=id=>ids[id]??=new E(id);
const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;return b});
const moveButtons=['up','down','left','right'].map(move=>{const b=new E();b.dataset.move=move;return b});
globalThis.document={...new E(),activeElement:new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s==='[data-move]'?moveButtons:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener,emit:E.prototype.emit};
globalThis.window={addEventListener(){},devicePixelRatio:1};globalThis.location={search:'?lite=1'};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.setInterval=()=>1;
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href)).replace("'./assets/athlete-head.js'",JSON.stringify(new URL('../assets/athlete-head.js',import.meta.url).href)).replace("'./assets/athlete-hand.js'",JSON.stringify(new URL('../assets/athlete-hand.js',import.meta.url).href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(new URL('../assets/athlete-limbs.js',import.meta.url).href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/action-camera.js',import.meta.url).href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/equipment-detail.js',import.meta.url).href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/court-presentation.js',import.meta.url).href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/shuttle-physics.js',import.meta.url).href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/match-rules.js',import.meta.url).href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/footwork-visual.js',import.meta.url).href));
src += '\nexport {jump,lunge,dive,splitStep,togglePause,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina,changeLocalEnergy,energyOf,exhausted,drive,requestRecovery,activateRecovery,cinematicDelta,advanceSimulation,prepareDecisiveShot};export const liveFlight=()=>flight;export function state(){return {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
src += `\nexport function tapeFixture(f,seed){flight={...flight,...f,a:v(f.a.x,f.a.y,f.a.z),b:v(f.b.x,f.b.y,f.b.z),from:1,sender:cpu,receiver:human,serve:!!f.serve,serviceLegal:true,crossedNet:false,netCross:null,tapeGraze:null,missed:false};flight.plan=interceptPlan(human,flight);tapeRngState=seed;shuttle.position.copy(sample(flight,flight.t/flight.duration));refreshContactMarker(flight);return flight;}export function cinematicState(){return {slowRemaining,pointTimer,clock,phase,points:[...points],decisive:!!decisiveHighlight,tapeRngState};}export function seedReplayBoundary(){slowRemaining=.6;}export function seedDecisiveBoundary(){decisiveHighlight={elapsed:0,frames:[]};slowRemaining=.6;}export function cameraRallyFixture(shot,height){cameraMode='action';phase='flight';flight={...flight,from:0,shot};marker.visible=false;shuttle.position.set(0,height,-2);updateCamera(0,true);return {fov:camera.fov,position:camera.position.toArray(),look:cameraLook.toArray(),quat:camera.quaternion.toArray(),bird:shuttle.position.clone().project(camera).toArray()};}\n`;
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



const A=window.Arena,dt=1/60,events=[];A.on('breath',e=>events.push({kind:'breath',...e,tick:A.getSnapshot().tick}));A.on('fatigue',e=>events.push({kind:'state',...e,tick:A.getSnapshot().tick}));A.on('shot',e=>events.push({kind:'shot',...e,tick:A.getSnapshot().tick}));
const read=()=>A.getSnapshot(),tick=n=>{for(let i=0;i<n;i++)m.update(dt)};
const press=(key)=>document.emit('keydown',{key,repeat:false,preventDefault(){}}),release=(key)=>document.emit('keyup',{key,preventDefault(){}});
const start=(games=1,mode='singles',footwork='manual',seed=42)=>{events.length=0;A.startMatch({mode,games,target:21,difficulty:1,footwork,seed,camera:'behind'});};

const cordEvents=[],pointEvents=[],landEvents=[];A.on('netCord',e=>cordEvents.push(e));A.on('point',e=>pointEvents.push(e));A.on('shuttleLand',e=>landEvents.push(e));
const near=(a,b,e=1e-7)=>assert(Math.abs(a-b)<e,`${a} != ${b}`),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function rng(seed){let state=seed>>>0;return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};}
function fixture(shot='drop',wanted=1.55,x=0,serve=false){
 const a={x,y:shot==='drive'?1.9:2.45,z:shot==='drive'?-2.4:-3.6},b={x:x+.2,y:.035,z:shot==='drive'?4.3:2.1};
 let lo=.42,hi=1.8;for(let i=0;i<22;i++){const mid=(lo+hi)/2,v=solveTrajectory(a,b,mid),c=netCrossingPosition({a,b:v.landing,...v,duration:mid});if(c.p.y<wanted)lo=mid;else hi=mid;}
 const duration=(lo+hi)/2,velocity=solveTrajectory(a,b,duration),f={a,b:velocity.landing,...velocity,duration,shot,serve,crossedNet:false};const cross=netCrossingPosition(f);f.t=cross.t*duration-.5*dt;return {f,cross};
}
function seedFor(f,cross,predicate){for(let seed=1;seed<20000;seed++){const changed=tryTapeGraze({...f,t:cross.t*f.duration},rng(seed),cross);if(predicate(changed))return {seed,changed};}throw Error('seed fixture unavailable');}
function beginFixture(f,seed){start(1,'singles','manual',42);cordEvents.length=pointEvents.length=landEvents.length=0;
 // Real flight lifecycle, receiver and actor state; only the test flight path
 // and independent tape seed are prepared to force a narrow collision case.
 m.shuttle.position.set(f.a.x,f.a.y,f.a.z);m.launch(1,f.shot,false,m.players[1],1,.58,{x:f.b.x,z:f.b.z,duration:f.duration});return m.tapeFixture(f,seed);}
function finishAndCount(expectedWinner,reason){for(let i=0;i<240&&read().phase==='flight';i++)m.update(dt);const s=read();assert(s.phase==='point'&&s.points[expectedWinner]===1&&s.points[1-expectedWinner]===0,'correct point winner');assert(pointEvents.length===1&&pointEvents[0].winner===expectedWinner,'one actual point event');assert(s.message.includes(reason),'correct point reason '+reason+' got '+s.message);m.finishPoint(expectedWinner,reason);assert(pointEvents.length===1&&A.getStats().completedPoints===1,'no duplicate point from stale completion');return s;}
for(const [tag,shot,height,x,pred,expectedWinner,reason] of [
 ['ordinary-net','drop',1.48,0,r=>!r,0,'NET FAULT'],
 ['ordinary-no-graze','drop',1.54,0,r=>!r,0,'NET FAULT'],
 ['ordinary-clear','drop',1.62,0,r=>!r,1,'Shuttle lands in'],
 ['forward-dribble','drop',1.55,0,r=>r&&!r.tapeGraze.rebound&&r.b.z>0&&Math.abs(r.b.x)<=2.612&&Math.abs(r.b.z)<=6.722,1,'Shuttle lands in'],
 ['rebound','drive',1.55,0,r=>r&&r.tapeGraze.rebound,0,'NET FAULT'],
 ['side-out','drive',1.55,2.70,r=>r&&!r.tapeGraze.rebound&&Math.abs(r.b.x)>2.612,0,'OUT']
]){
 const {f,cross}=fixture(shot,height,x),{seed,changed}=seedFor(f,cross,pred),old=beginFixture(f,seed),oldB={...f.b},oldZone={...old.plan.zone};
 m.update(dt);const live=m.liveFlight();
 if(changed){assert(live?.tapeGraze&&cordEvents.length===1,'actual game applies selected tape');assert(distance(live.b,changed.b)<1e-8&&distance(live.b,oldB)>.1,'actual landing physically changes');assert(live.crossedNet,'never double-test net after real graze');near(live.tapeGraze.contactTime,changed.tapeGraze.contactTime);near(m.shuttle.position.z,samplePosition(live,live.t/live.duration).z);const marker=read().marker,legal=legalLandingPure(live,'singles');
  if(legal){assert(Math.hypot(marker.x-oldZone.x,marker.z-oldZone.z)>.05,'actual marker replanned');near(marker.x,live.plan.zone.x);near(marker.z,live.plan.zone.z);}else{assert(marker.state==='out','invalid same-side/out landing cannot be hit');near(marker.x,live.b.x);near(marker.z,live.b.z);}
  assert(distance(cordEvents[0].landing,live.b)<1e-8,'netCord event reports authoritative landing');
 }else{assert(cordEvents.length===0,'no artificial tape event');if(live)assert(!live.tapeGraze&&distance(live.b,oldB)<1e-8,'ordinary path intact');}
 const s=finishAndCount(expectedWinner,reason);assert(cordEvents.length===Number(!!changed),'exactly one tape event over entire rally');
 if(changed){assert(landEvents.length===1&&landEvents[0].reason===reason,'actual landing event outcome');}
 console.log('ACTUAL NET TAPE',JSON.stringify({tag,seed,selected:!!changed,old:oldB,landing:changed?.b??oldB,marker:changed?live.plan.zone:null,score:s.points,reason,cordEvents:cordEvents.length,landEvents:landEvents.length}));
}
// A serve near the tape is always governed by legacy collision, and RNG is
// untouched, even with a seed that would select a return graze.
const sv=fixture('drop',1.54,0,true),seed=1;beginFixture(sv.f,seed);const before=m.cinematicState().tapeRngState;m.update(dt);assert(cordEvents.length===0&&m.cinematicState().tapeRngState===before,'serve bypasses tape RNG');finishAndCount(0,'NET FAULT');
// V70: ordinary smashes never hold a render frame or the fixed simulation.
// Winning-point quarter speed remains the separate explicit presentation.
start(1,'singles','manual',42);m.shuttle.position.set(m.players[0].x+.25,2.40,5.75);m.launch(0,'smash',false,m.players[0],1,1);
const smash=events.find(e=>e.kind==='shot'&&/smash/i.test(e.stroke));assert(smash&&smash.speed>=220,'real solved high-power smash fixture');
const beforeSmash=read();for(let i=0;i<2;i++){const sim=m.cinematicDelta(1/60);near(sim,1/60);assert(m.advanceSimulation(sim)===1,'ordinary power smash advances on every fixed tick');}
assert(read().tick===beforeSmash.tick+2&&read().points.join()===beforeSmash.points.join(),'smash never freezes or mutates score');
const lowCam=m.cameraRallyFixture('clear',1.5),highCam=m.cameraRallyFixture('clear',5.8),smashCam=m.cameraRallyFixture('smash',2.2);
// The V158 broadcast safety frame may retreat for a genuinely high shuttle
// instead of leaving it outside the viewport. Ordinary smash remains stable;
// all views must keep the shuttle visible without changing the look target.
for(const cam of [highCam,smashCam]){near(cam.fov,lowCam.fov);for(const k of ['look','quat'])for(let i=0;i<cam[k].length;i++)near(cam[k][i],lowCam[k][i]);assert(Math.hypot(...cam.position.map((x,i)=>x-lowCam.position[i]))<5,'bounded camera retreat');assert(Math.abs(cam.bird[0])<=1&&Math.abs(cam.bird[1])<=1&&Math.abs(cam.bird[2])<=1,'shuttle in frame');}
console.log('V70 STABLE RALLY CAMERA PASS',{fov:lowCam.fov,smashSpeed:smash.speed});
start(1,'singles','manual',42);m.seedReplayBoundary();const q=read();
let wall=0,simulation=0;for(let i=0;i<7;i++){const t=.10;wall+=t;simulation+=m.cinematicDelta(t);}near(simulation,.25*.6+.1);near(m.cinematicState().slowRemaining,0);assert(read().tick===q.tick,'cinematic clock itself never advances game');
// Confirmed replay consumes .6 wall seconds without sim, then the following
// .6 slow-motion envelope consumes .15 simulation seconds, no extra rally freeze.
m.seedDecisiveBoundary();let total=0;for(let i=0;i<7;i++)total+=m.cinematicDelta(.1);near(total,.025);assert(!m.cinematicState().decisive,'replay boundary spill');for(let i=0;i<5;i++)total+=m.cinematicDelta(.1);near(total,.15);assert(read().points.join()===q.points.join()&&read().tick===q.tick,'presentation only, no point mutation');
console.log('V68 CINEMATIC CLOCK BOUNDARY PASS', {simulation,total});

// Actual point ledger reaches a genuine game point before presentation.
// Only incoming flight fixtures select the collision cases; scores never
// injected. A lost net-cord at game point must not trigger a winner effect.
const winningEvents=[],matchEvents=[];A.on('winningSlowMotion',e=>winningEvents.push(e));A.on('matchEnd',e=>matchEvents.push(e));
A.startMatch({mode:'singles',games:1,target:7,difficulty:1,footwork:'manual',seed:42,camera:'behind'});pointEvents.length=0;
function incomingAtReady(f,seed){for(let i=0;i<300&&read().phase!=='ready';i++)m.update(dt);assert(read().phase==='ready','actual next serve boundary');m.shuttle.position.set(f.a.x,f.a.y,f.a.z);m.launch(1,f.shot,false,m.players[1],1,.58,{x:f.b.x,z:f.b.z,duration:f.duration});return m.tapeFixture(f,seed);}
const normal=fixture('drop',1.62,0).f;for(let i=0;i<6;i++){incomingAtReady(normal,1);for(let j=0;j<240&&read().phase==='flight';j++)m.update(dt);assert(read().points.join()===`0,${i+1}`,'normal points accumulated by real landing');}
assert(winningEvents.length===0,'no cinematic before game point');const rebound=fixture('drive',1.55,0).f;incomingAtReady(rebound,1);for(let j=0;j<240&&read().phase==='flight';j++)m.update(dt);assert(read().points.join()==='1,6'&&winningEvents.length===0,'game-point rebound faults and cannot trigger winner slow motion');
incomingAtReady(normal,1);for(let j=0;j<240&&read().phase==='flight';j++)m.update(dt);const winning=read(),w=winningEvents[0];assert(winning.phase==='ending'&&winning.points.join()==='1,7'&&winningEvents.length===1&&w.side===1&&w.rate===.25&&w.seconds===.6,'actual legal decisive landing starts one confirmed cinematic');
assert(pointEvents.length===8&&A.getStats().completedPoints===8,'exact score achieved from actual completed flights');const beginEnding=m.cinematicState().pointTimer;for(let j=0;j<6;j++)m.advanceSimulation(m.cinematicDelta(.1));near(m.cinematicState().pointTimer,beginEnding-.15);m.hit('clear');assert(read().phase==='ending'&&read().flightFrom===null&&read().points.join()==='1,7','cannot serve during confirmed slow landing');
for(let j=0;j<30&&read().phase!=='result';j++)m.advanceSimulation(m.cinematicDelta(.1));assert(read().phase==='result'&&matchEvents.length===1&&pointEvents.length===8&&winningEvents.length===1,'one result and no duplicate point after slow envelope');console.log('V68 ACTUAL DECISIVE LANDING PASS', {score:read().points,winningEvents:winningEvents.length,points:pointEvents.length,matchEnds:matchEvents.length});
